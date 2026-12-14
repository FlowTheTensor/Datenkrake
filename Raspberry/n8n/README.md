<img align="right" src="../../Images/krake_klein.jpg" alt="Datenkrake Logo" width="120">

# n8n: Die Agenten als sichtbare Abläufe

n8n ist ein Werkzeug, in dem man Abläufe als Kästchen und Pfeile baut. Hier
bildet es die Agenten aus [`Agentensystem/`](../../Agentensystem/README.md)
nach, damit man im Unterricht **sehen** kann, was ein Agent Schritt für Schritt
tut: Welche Daten liest er, wo entscheidet er, wann fragt er ein Sprachmodell,
wann einen Menschen. Jede Ausführung lässt sich hinterher anklicken, jeder
Knoten zeigt seine Ein- und Ausgabe.

n8n läuft als Container auf dem Raspberry, nur im Schulnetz:
**<http://datenkrake.local:5678>**. Es gibt ein Konto für die Lehrkraft, die
Abläufe werden am Beamer vorgeführt. Die Python-Agenten in `Agentensystem/`
bleiben unverändert und können weiter parallel genutzt werden.

![Überblick: Agentenkette der Datenkrake](bilder/ueberblick.png)

## Die Workflows

| Workflow | Python-Vorbild | Was man sieht |
|---|---|---|
| **0 Überblick** | – | Lageplan: wie Messwert, Poller, Orchestrator, Wartungs-, Report- und DB-Agent zusammenhängen |
| **1 Anomalie-Poller** | `anomalie_poller/poller.py` | alle 15 s: letzte 20 Messungen lesen, Abweichung rechnen (2,5 Standardabweichungen), neue Fälle in `audio_anomalien` eintragen |
| **2 Wartungs-Agent (LAP)** | `wartungs_agent/`, `lap_common/base.py` | fünf Adressen: Instrument-Card, reservieren, Aktion anfragen, mit Token bestätigen (Safety-Fence), freigeben |
| **3 Report-Agent (A2A)** | `report_agent/graph.py` | Ereignis → Meldung per LLM, bei Fehler oder ohne LLM feste Vorlage |
| **4 DB-Agent (A2A)** | `db_agent/graph.py` | Chat im Editor: KI-Agent wählt eines von drei SQL-Werkzeugen, ohne LLM entscheiden Stichwörter |
| **5 Orchestrator-Agent** | `orchestrator_agent/graph.py` | alle 20 s: offene Anomalien einzeln abarbeiten, Wartungsgerät reservieren, Freigabe, abschließen, melden |
| **6 Testsignal** | – | schickt simulierte Mikrofon-Messungen per MQTT, damit die Kette ohne Arduino läuft |

Die Agenten sprechen untereinander wie im Python-Original über HTTP: Was dort
A2A- und LAP-Server sind, sind hier Webhooks unter
`http://datenkrake.local:5678/webhook/dk/…`. Jeder Workflow erklärt sich mit
farbigen Notizzetteln selbst.

![Orchestrator-Agent](bilder/orchestrator.png)

### Was gegenüber Python dazukommt

- **Freigabe durch einen Menschen.** Im Python-Original bestätigt der
  Orchestrator den Schmierzyklus automatisch (siehe „Bekannte
  Vereinfachungen“ im Agentensystem-README). Im Workflow 5 steht im Knoten
  *Einstellungen* `freigabe: automatisch`. Auf `mensch` gestellt, hält der
  Ablauf an und wartet bis zu 10 Minuten auf ein Formular. Den Link dazu
  meldet der Report-Agent, er steht in dessen Ausführung. Lehnt die Aufsicht
  ab oder reagiert nicht, wird nicht geschmiert und das auch so gemeldet.
- **Werkzeug `stationsstatus` im DB-Agent.** Liefert die letzten Werte der
  Modellanlage aus `plc_telemetry`. Ohne echte Anlage kommen diese Werte vom
  [OPC-UA-Demo-Server](../opcua_demo_server/README.md) über Node-RED.
- **Testsignal.** Ohne Arduino gibt es keine Schallmessungen, also auch keine
  Anomalie. Workflow 6 schickt Messungen mit dem Label `test` auf
  `audio/spectrum`, der Subscriber speichert sie wie echte.

### Bewusst vereinfacht

- Der Poller liest wie `ANOMALIE_QUELLE=mariadb` direkt aus `audio_spectrum`,
  nicht aus InfluxDB, und nutzt die feste Rechenregel statt des Isolation
  Forest.
- Der Wartungs-Agent kommentiert sein Messergebnis nicht per LLM
  (`WARTUNGS_AGENT_USE_LLM`). Ein gutes Erweiterungsbeispiel für den
  Unterricht.
- Die A2A-Nachrichten sind einfaches JSON (`{"text": "…"}`), nicht das
  vollständige A2A-Protokoll mit Task-Lebenszyklus.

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
schreiben, LM Studio, MQTT) sowie die Workflows 0 bis 6. Die Agenten 2, 3
und 4 werden gleich veröffentlicht, sie warten nur auf Anfragen. Poller und
Orchestrator bleiben aus, bis man sie startet.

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

Report- und DB-Agent können wie die Python-Agenten ein lokales LM Studio
nutzen. In LM Studio unter *Developer* den Server starten und **Serve on Local
Network** einschalten, ein Modell mit Tool-Calling laden (für den DB-Agent).
Dann im jeweiligen Workflow im Knoten *Einstellungen* `llm_nutzen` auf `true`
stellen. Ändert sich die Adresse des Rechners, in n8n unter *Credentials* den
Zugang „LM Studio (lokales LLM)“ anpassen (Base URL mit `/v1` am Ende).

Ohne LM Studio laufen beide Agenten über ihre Rückfallwege weiter (rote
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
7. Zum Schluss Poller und Orchestrator mit *Unpublish* wieder anhalten.

![Chat mit dem DB-Agent](bilder/db_agent_chat.png)

Die Agenten lassen sich auch von außen ansprechen, z. B. aus einem Terminal:

```bash
curl http://datenkrake.local:5678/webhook/dk/wartung/instrument-card
curl -X POST http://datenkrake.local:5678/webhook/dk/db-agent \
     -H 'Content-Type: application/json' -d '{"text": "statistik"}'
curl http://datenkrake.local:5678/webhook/dk/orchestrator/status   # nur bei gestartetem Orchestrator
```

## Hinweise

- **Python-Agenten und n8n nicht gleichzeitig abarbeiten lassen.** Beide
  Orchestratoren lesen dieselbe Tabelle `audio_anomalien`; wer zuerst kommt,
  schließt den Fall. Für die Vorführung den Python-Orchestrator anhalten.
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
| `vorlagen/*.json` | die Workflows 0 bis 6 im n8n-Format, auch einzeln über *Import from File* ladbar |
| `bilder/` | Bildschirmfotos für diese Anleitung |
| `data/` | Laufzeitdaten von n8n, nur auf dem Raspberry, nicht im Repo |

Wer einen Workflow in n8n verbessert und die Änderung ins Repo übernehmen
möchte: im Workflow oben *⋯ → Download* wählen und die Datei unter
`vorlagen/` ersetzen.
