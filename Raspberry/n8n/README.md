<img align="right" src="../../Images/krake_klein.png" alt="Datenkrake Logo" width="120">

# n8n: Die Agenten als sichtbare Abläufe

n8n ist ein Werkzeug, in dem man Abläufe als Kästchen und Pfeile baut. **Alle
Agenten der Datenkrake sind hier gebaut**: Anomalie-Poller, Orchestrator,
Wartungs-, Report- und DB-Agent sowie das Training der ML-Modelle. Im
Unterricht kann man so **sehen**, was ein Agent Schritt für Schritt tut: Welche
Daten liest er, wo entscheidet er, wann fragt er ein Sprachmodell, wann einen
Menschen. Jede Ausführung lässt sich hinterher anklicken, jeder Knoten zeigt
seine Ein- und Ausgabe.

n8n läuft als Container auf dem Raspberry, nur im Schulnetz:
**<http://datenkrake.local:5678>**. Es gibt ein Konto für die Lehrkraft, die
Abläufe werden am Beamer vorgeführt. Schülerinnen und Schüler bauen eigene
Abläufe in der [n8n-Werkstatt](../../n8n-werkstatt/README.md) auf dem eigenen
Laptop.

![Überblick: Agentenkette der Datenkrake](bilder/ueberblick.png)

## Die Workflows

| Workflow | Was man sieht |
|---|---|
| **0 Überblick** | Lageplan: wie Messwert, Poller, Orchestrator, Wartungs-, Report- und DB-Agent und das ML-Training zusammenhängen |
| **1 Anomalie-Poller** | alle 15 s die neuesten Messungen prüfen und neue Fälle in `audio_anomalien` eintragen. Quelle `mariadb` oder `influx`, Methode `zscore` (2,5 Standardabweichungen) oder `isolation_forest` (Modell aus Workflow 7) |
| **2 Wartungs-Agent (LAP)** | fünf Adressen: Instrument-Card, reservieren, Aktion anfragen, mit Token bestätigen (Safety-Fence), freigeben. Optional kommentiert ein LLM das Messergebnis |
| **3 Report-Agent (A2A)** | Ereignis → Meldung per LLM, bei Fehler oder ohne LLM feste Vorlage |
| **4 DB-Agent (A2A)** | Chat im Editor: KI-Agent wählt eines von drei SQL-Werkzeugen, ohne LLM entscheiden Stichwörter |
| **5 Orchestrator-Agent** | alle 20 s: offene Anomalien einzeln abarbeiten, Wartungsgerät reservieren, Freigabe (automatisch oder Mensch per Formular), abschließen, per A2A melden. Dazu ein A2A-Server für den Wartungsstatus |
| **6 Testsignal** | schickt simulierte Mikrofon-Messungen per MQTT, damit die Kette ohne Arduino läuft |
| **7 ML: Isolation Forest trainieren** | lernt aus den `gut`-Messungen, wie normaler Betrieb klingt, prüft an den `schlecht`-Messungen und speichert das Modell in `ml_modelle` |
| **8 ML: LSTM Durchlaufzeit** | berechnet aus `plc_telemetry` die Durchlaufzeiten einer Station, ein kleines neuronales Netz sagt die nächste voraus (trainieren, neuesten Durchlauf oder eigene Folge prüfen). Unter 60 echten Durchläufen mit Demo-Daten |

Die Verfahren in 7 und 8 stehen vollständig im jeweiligen Code-Knoten, ohne
Zusatzbibliothek: 200 Zufallsbäume wie `n_estimators=200` in scikit-learn
bzw. ein LSTM mit Fenster 10, 16 Zellen, 60 Epochen und Adam (Lernrate 0,01).
Das Training dauert Sekunden.

Jeder Workflow erklärt sich mit farbigen Notizzetteln selbst. Auf der Website
zeigt die Seite *Werkzeuge* (Tab „Agenten-Graphen“) jeden Workflow als
Diagramm, auch ohne Zugang zu n8n.

![Orchestrator-Agent](bilder/orchestrator.png)

### A2A und LAP

Die Agenten sprechen über Webhooks unter `http://datenkrake.local:5678/webhook/dk/…`
miteinander:

| Agent | A2A-Nachrichten (`POST`) | Agent Card (`GET`) |
|---|---|---|
| Report-Agent | `/dk/report` | `/dk/report/agent-card` und `/dk/report/.well-known/agent-card.json` |
| DB-Agent | `/dk/db-agent` | `/dk/db-agent/agent-card` und `…/.well-known/agent-card.json` |
| Orchestrator | `/dk/orchestrator` (nur bei gestartetem Workflow 5) | `/dk/orchestrator/agent-card` und `…/.well-known/agent-card.json` |

A2A heißt hier: JSON-RPC 2.0 mit der Methode `message/send`, die Antwort ist
eine Nachricht mit `role: "agent"`. Die Agent Cards folgen dem A2A-Format
(Version 0.3), deshalb finden auch fertige A2A-Clients die Agenten, z. B. das
offizielle Python-Paket `a2a-sdk` mit der Adresse `…/webhook/dk/report`. Wer es
einfacher möchte, schickt `{"text": "…"}` und bekommt einfaches JSON zurück.

Der Wartungs-Agent ist ein **LAP-Instrument**: `/dk/wartung/instrument-card`,
`/reserve`, `/request-action`, `/confirm-action`, `/release`. Gefährliche
Aktionen (`schmierzyklus`) liefern erst ein Token, das in einem zweiten Schritt
bestätigt werden muss.

### Abgrenzung fürs Tafelbild

| | MCP | A2A | LAP |
| --- | --- | --- | --- |
| Verbindet | Agent ↔ Daten | Agent ↔ Agent | Agent ↔ physisches Zusatzgerät |
| Hier konkret | `MCPLokalClaudeDesktop/mcpserver.py` für Claude Desktop | Orchestrator → Report-Agent, Konsole → DB-/Report-/Orchestrator-Agent | Orchestrator → Wartungs-Agent |
| Einheit | Tool-Aufruf / Resource-Read / Prompt-Auswahl | Nachricht (`message/send`) | Reservierung → (Safety-Fence) → Messergebnis |

**Ehrlicher Hinweis zu LAP:** Für LAP gibt es (Stand 2026) kein verbreitetes
SDK, das Protokoll stammt aus einer jungen Forschungsarbeit (Zhu et al., Juni
2026, arXiv:2606.03755). Workflow 2 bildet die vier Kernbausteine nach
(Instrument-Card, Reservierung, Safety-Fence, Messergebnis), er ist keine
zertifizierte Umsetzung des Protokolls. A2A folgt dagegen dem offiziellen
Format, siehe oben.

### Bewusst vereinfacht

- Die A2A-Agenten antworten sofort mit einer Nachricht. Den längeren
  Task-Lebenszyklus von A2A (Aufgaben, die erst später fertig werden) und
  Streaming gibt es nicht.
- Das Wartungsgerät ist simuliert: Die „Messung“ ist ein Zufallswert.
- Das LSTM rechnet mit Durchlaufzeiten aus `plc_telemetry`: vom ersten Anlaufen
  bis zum letzten Anhalten des Bands einer Station, während am Leitstand eine
  Seriennummer steht. Node-RED fragt einmal pro Sekunde ab, die Zeiten sind also
  auf etwa eine Sekunde genau.
- Unter 60 echten Durchläufen trainiert es auf Demo-Daten mit langsamer
  Verschleiß-Drift und sagt das in der Ausgabe auch.
- Spielt der OPC-UA-Demo-Server immer dieselbe Aufzeichnung ab, sind alle
  Durchlaufzeiten fast gleich und es gibt nichts zu lernen. Für eine sinnvolle
  Datenreihe `DEMO_MODUS: simulation` einstellen: Dort wird die Presse langsam
  langsamer. 60 Durchläufe dauern dann gut zwei Stunden.
- Der Orchestrator liest offene Anomalien direkt aus der Datenbank statt über
  den DB-Agent. Das spart einen Umweg in der Vorführung, der DB-Agent bleibt
  trotzdem für andere Agenten und Menschen erreichbar.
- **Nur ein überwachtes Objekt:** `audio_spectrum` kennt keine Station. Mit
  mehreren Arduinos an verschiedenen Stationen braucht die Tabelle eine Spalte
  `station`, die Poller, Orchestrator und Wartungs-Agent dann mitführen.

## Einrichtung (Lehrkraft, einmalig)

n8n wird von `setup_iot_stack.sh` bzw. `update_iot_stack.sh` als Container
mitgestartet (Dienst `n8n` in `compose/docker-compose.yml`, Daten in
`Raspberry/n8n/data/`). Danach auf dem Raspberry im Repo-Ordner:

```bash
cd Raspberry/n8n
LLM_BASE_URL=http://<ip-des-lehrerrechners>:1234/v1 ./n8n_einrichten.py lehrkraft
```

Das Skript fragt Name und Passwort, legt das Lehrkraft-Konto
`lehrkraft@datenkrake.local` an und lädt die Zugänge (MariaDB lesen und
schreiben, LM Studio, MQTT, InfluxDB) sowie die Workflows 0 bis 8. Die Agenten
2, 3 und 4 werden gleich veröffentlicht, sie warten nur auf Anfragen. Poller
und Orchestrator bleiben aus, bis man sie startet.

**Bestehende Installation:** Die Modelle aus Workflow 7 und 8 landen in der
Tabelle `ml_modelle`. `update_iot_stack.sh` legt sie bei einem Update mit an.
Von Hand geht es mit

```bash
cd Raspberry
docker compose -f compose/docker-compose.yml exec -T db sh -c 'mariadb -u root -p"$MARIADB_ROOT_PASSWORD" telemetry' < mariadb/init/03-ml-modelle.sql
```

Fehlt später ein Workflow, z. B. nach einem Update des Repos:

```bash
./n8n_einrichten.py vorlagen
```

lädt nur, was fehlt. Wer eine Vorlage frisch haben möchte, benennt seinen
Workflow vorher um oder löscht ihn.

Die Datenbankpasswörter sind die Standardwerte aus dem Repo. Wurden sie
geändert, vor dem Aufruf `DK_READ_PASSWORD` und `DK_WRITE_PASSWORD` setzen oder
die Zugänge in n8n unter *Credentials* anpassen.

### Sprachmodell (LM Studio)

Report-, DB- und Wartungs-Agent sowie die Statusmeldung des Orchestrators
können ein lokales LM Studio nutzen. In LM Studio unter *Developer* den Server starten und **Serve on Local
Network** einschalten, ein Modell mit Tool-Calling laden (für den DB-Agent).
Dann im jeweiligen Workflow im Knoten *Einstellungen* `llm_nutzen` auf `true`
stellen. Ändert sich die Adresse des Rechners, in n8n unter *Credentials* den
Zugang „LM Studio (lokales LLM)“ anpassen (Base URL mit `/v1` am Ende).

Ohne LM Studio laufen alle Agenten über ihre Rückfallwege weiter (rote
Fehlerausgänge im Workflow). Die Sicherheitsfreigabe hängt nie am
Sprachmodell.

## Vorführen

1. **0 Überblick** zeigen: wer mit wem spricht.
2. **1 Anomalie-Poller** und **5 Orchestrator-Agent** öffnen und oben rechts
   mit *Publish* starten.
3. **6 Testsignal** öffnen, *Execute* zweimal mit `art: normal` (je 10 ruhige
   Messungen), dann im Knoten *Einstellungen* `art: ausreisser` und einmal
   ausführen.
4. Nach spätestens 15 s erkennt der Poller den Ausreißer, danach arbeitet der
   Orchestrator den Fall ab. Im Reiter **Executions** der Workflows 1, 2, 3
   und 5 jeden Schritt aufklappen und zeigen.
5. Für die menschliche Freigabe in Workflow 5 `freigabe: mensch` einstellen,
   veröffentlichen und Schritt 3 wiederholen. Den Formular-Link aus der
   Ausführung des Report-Agents öffnen und entscheiden.
6. **4 DB-Agent** öffnen, unten *Open chat* und z. B. „Gibt es offene
   Anomalien?“ oder „Wie ist der Stationsstatus?“ fragen. Der grüne Pfad
   zeigt, welchen Weg die Frage genommen hat.
7. **Machine Learning (Kapitel F):** **7 ML: Isolation Forest** ausführen.
   Der letzte Knoten zeigt, wie viele `schlecht`-Messungen das Modell erkennt.
   Dann im Poller `methode: isolation_forest` einstellen und Schritt 3
   wiederholen. **8 ML: LSTM** mit `modus: trainieren` ausführen und den
   Lernverlauf zeigen, danach mit `modus: pruefen` den neuesten Durchlauf oder eine eigene Zahlenfolge
   bewerten lassen.
8. Zum Schluss Poller und Orchestrator mit *Unpublish* wieder anhalten.

![Chat mit dem DB-Agent](bilder/db_agent_chat.png)

Die Agenten lassen sich auch von außen ansprechen, z. B. aus einem Terminal:

```bash
curl http://datenkrake.local:5678/webhook/dk/wartung/instrument-card
curl -X POST http://datenkrake.local:5678/webhook/dk/db-agent \
     -H 'Content-Type: application/json' -d '{"text": "statistik"}'
# dasselbe als echte A2A-Nachricht (JSON-RPC)
curl -X POST http://datenkrake.local:5678/webhook/dk/db-agent \
     -H 'Content-Type: application/json' \
     -d '{"jsonrpc":"2.0","id":1,"method":"message/send","params":{"message":{"role":"user","messageId":"m1","parts":[{"kind":"text","text":"statistik"}]}}}'
curl http://datenkrake.local:5678/webhook/dk/report/agent-card
curl http://datenkrake.local:5678/webhook/dk/orchestrator/status   # nur bei gestartetem Orchestrator
```

## Hinweise

- **Frühere Python-Agenten:** Bis Dezember 2026 gab es die Agenten zusätzlich
  als Python-Programme im Ordner `Agentensystem/`. Sie sind durch diese
  Workflows ersetzt. Läuft irgendwo noch einer davon (z. B. auf dem PC der Lehrkraft), ihn
  anhalten: Zwei Orchestratoren würden sich dieselben Fälle wegnehmen.
- **Ausführungen** werden nach 48 Stunden gelöscht, damit Poller und
  Orchestrator den Speicher nicht füllen.
- **Datensicherung:** `Raspberry/n8n/data` (Workflows, Zugänge, Konto) wird
  von der [Datensicherung](../backup/README.md) mitgesichert.
- **Keine Telemetrie:** n8n meldet keine Nutzungsdaten und sucht nicht nach
  Updates. Die Version ist in `docker-compose.yml` fest eingetragen
  (`n8nio/n8n:3.5.8`), Updates also bewusst dort ändern.
- Die n8n-Oberfläche ist englisch.

## Dateien

| Datei | Inhalt |
|---|---|
| `n8n_einrichten.py` | Lehrkraft-Konto, Zugänge und Workflows anlegen (nur Python 3) |
| `vorlagen/*.json` | die Workflows 0 bis 8 im n8n-Format, auch einzeln über *Import from File* ladbar |
| `bilder/` | Bildschirmfotos für diese Anleitung |
| `data/` | Laufzeitdaten von n8n, nur auf dem Raspberry, nicht im Repo |

Wer einen Workflow in n8n verbessert und die Änderung ins Repo übernehmen
möchte: im Workflow oben *⋯ → Download* wählen und die Datei unter
`vorlagen/` ersetzen.
