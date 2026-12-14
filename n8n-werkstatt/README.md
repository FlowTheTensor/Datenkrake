# n8n-Werkstatt

In dieser Werkstatt baut ihr selbst Agentenabläufe in **n8n**, demselben
Werkzeug, in dem auf dem Raspberry die echten Agenten der Datenkrake laufen.
Jeder arbeitet in einem **eigenen n8n auf dem eigenen Laptop**. Das n8n auf
dem Raspberry bleibt der Lehrkraft vorbehalten und wird nur am Beamer gezeigt.

Die Werkstatt spricht nicht mit der Modellanlage, der Datenbank oder den
Agenten auf dem Raspberry. Alle Werte sind Beispiele. Nichts kann kaputtgehen.

| Datei | Inhalt |
| --- | --- |
| `werkstatt_1_freigabe.json` | Anomalie → Freigabe → Diagnose → Report, mit Szenarien zum Durchspielen |
| `werkstatt_2_mensch_entscheidet.json` | derselbe Ablauf, aber ein Mensch entscheidet im Browser (Human in the loop) |

## n8n auf dem Laptop starten

Es gibt zwei Wege. Beide laden beim ersten Mal Dateien aus dem Internet.

### Variante A: Docker Desktop (empfohlen)

```powershell
docker run -it --rm --name n8n-werkstatt -p 5678:5678 -v n8n_werkstatt:/home/node/.n8n n8nio/n8n:3.5.8
```

### Variante B: Node.js (ab Version 24)

```powershell
npx n8n@3.5.8
```

Dann im Browser **<http://localhost:5678>** öffnen. Beim ersten Start fragt
n8n nach Name, E-Mail und Passwort. Das Konto gibt es nur auf deinem Laptop,
eine echte E-Mail-Adresse ist nicht nötig. Beenden mit `Strg+C` im Terminal,
deine Workflows bleiben erhalten.

### Workflows laden

Die beiden `.json`-Dateien herunterladen, entweder einzeln oder nur diesen
Ordner per Git:

```powershell
git clone --filter=blob:none --sparse https://github.com/FlowTheTensor/Datenkrake.git
cd Datenkrake
git sparse-checkout set n8n-werkstatt
```

In n8n oben rechts **Create workflow**, dann im Menü **…** → **Import from
File…** und die Datei wählen. Für die zweite Datei einen weiteren leeren
Workflow anlegen.

## So liest man einen Workflow

| Im Editor | Bedeutung |
| --- | --- |
| Kästchen (Knoten) | ein Schritt des Agenten |
| Pfeil | was danach passiert. Die Zahl am Pfeil sagt, wie viele **Items** dort entlang gelaufen sind |
| IF-Knoten | Verzweigung mit zwei Ausgängen: oben `true`, unten `false` |
| Doppelklick auf einen Knoten | links die Eingabe, rechts die Ausgabe dieses Schritts |
| Reiter **Executions** | jede frühere Ausführung, Schritt für Schritt nachvollziehbar |
| Notizzettel | Erklärungen, gehören nicht zum Ablauf |

Ein **Item** ist ein Datensatz, der durch den Ablauf wandert, hier ein
Szenario. Jeder Knoten kann Felder hinzufügen oder ändern. Das Feld `weg`
sammelt die Namen der Knoten, durch die ein Szenario gelaufen ist.

## Aufgaben (Werkstatt 1)

**Ausgangslage:** Eine Anomalie wurde erkannt. Vor einer Diagnose muss ein
Mensch entscheiden, ob das Diagnosegerät genutzt werden darf. Anschließend
entsteht ein Report.

1. Führe den Workflow aus (*Execute workflow*). Ordne jedem Szenario aus dem
   Knoten **Szenarien** seinen Weg zu. Woran erkennst du an den Pfeilen,
   welches Szenario wo entlang gelaufen ist?
2. Erkläre die beiden Ausgänge von **Freigabe erteilt?**. Wo genau steht die
   Bedingung?
3. Füge zwischen **Diagnose** und **Report** einen Knoten **Bewertung** ein
   (Knoten *Edit Fields (Set)*). Er soll ein Feld `bewertung` eintragen und
   `weg` um `bewertung` verlängern. Prüfe in der Ausgabe von **Report**, ob
   deine Bewertung ankommt, und baue sie in den Report-Text ein.
4. Ergänze einen weiteren Entscheidungspfad: Bei einer **kritischen**
   Anomalie (`schwere` = `kritisch`) ist eine **zweite Freigabe** nötig. Zeichne
   den erwarteten Ablauf zuerst auf Papier. Setze ihn dann mit einem weiteren
   IF- oder Switch-Knoten um. Ergänze im Knoten **Szenarien** passende
   Durchläufe, z. B. „kritisch, beide Freigaben erteilt“ (`freigabe2:
   'freigeben'`) und „kritisch, zweite Freigabe abgelehnt“.
5. Vergleiche die Ausführungen. Welche Knoten werden in allen Fällen
   erreicht, welche nur in einzelnen?

**Häufige Stolperfalle:** Ein Feldname mit Tippfehler (`Freigabe` statt
`freigabe`) ist für n8n einfach ein anderes Feld. Die Bedingung bekommt dann
`undefined` und das Szenario landet im `false`-Zweig, ohne Fehlermeldung.

## Zusatzaufgaben (Werkstatt 2): Der Ablauf fragt wirklich nach

In Werkstatt 1 steht die menschliche Entscheidung schon im Szenario fest.
Echte Agentensysteme halten an und warten auf einen Menschen („Human in the
loop“). In n8n geht das mit **Form**-Knoten oder dem Knoten **Wait**.

Workflow 2 ausführen: Es öffnet sich ein Formular. Erst die Anomalie melden,
dann auf der zweiten Seite entscheiden.

6. Schau während der zweiten Formularseite in den Reiter **Executions**.
   Welchen Status hat die Ausführung? Was muss n8n dafür speichern, und was
   passiert mit dem Ablauf, wenn du n8n jetzt neu startest?
7. Was passiert, wenn niemand antwortet? Im Knoten **Sicherheitsfreigabe**
   unter *Limit Wait Time* eine Wartezeit einstellen und ausprobieren.
8. Baue die zweite Freigabe aus Aufgabe 4 als weitere Formularseite ein.
9. Warum sollte gerade die Sicherheitsfreigabe nie von einem Sprachmodell
   entschieden werden? Vergleiche mit dem Orchestrator auf dem Raspberry
   (Workflow 5, `freigabe: mensch`), den die Lehrkraft zeigen kann.

### Für Schnelle: ein Sprachmodell einbauen

Wer LM Studio auf dem Laptop hat (Server starten, Modell laden): einen Knoten
**Basic LLM Chain** zwischen **Diagnose** und **Report** einfügen, als Modell
**OpenAI Chat Model** mit einem neuen Zugang (*Credential*), API-Key
`lm-studio`, Base URL `http://localhost:1234/v1`. Lass das Modell den Report
formulieren. Was ändert sich, wenn du die Diagnose absichtlich falsch
einträgst?

## Abgabe

Workflow im Menü **…** → **Download** als JSON speichern und abgeben. Die
Datei enthält alle Knoten (`nodes`) und Pfeile (`connections`) und lässt sich
bei jeder anderen Person wieder importieren.

## Lehrkraft-Hinweise

- **Gleiche Version wie auf dem Raspberry:** Die Befehle oben sind auf
  n8n 3.5.8 festgelegt. So sehen Editor und Knoten genauso aus wie am Beamer.
- **Ohne Internet:** Das Docker-Image einmal vorab laden
  (`docker pull n8nio/n8n:3.5.8`) oder per `docker save`/`docker load`
  verteilen.
- **Verwaltete Geräte:** Docker Desktop bzw. Node.js müssen von der Schule
  installiert oder freigegeben sein.
- **Unterschied zum echten Orchestrator:** Workflow 5 auf dem Raspberry
  arbeitet eine Warteschlange offener Anomalien in einer Schleife ab, und die
  eigentliche Sicherheitsfreigabe liegt im Wartungs-Agent (Workflow 2, Token
  und Bestätigung). Die Werkstatt zeigt die Freigabe als eigenen Knoten,
  damit Verzweigungen sichtbar werden. Guter Gesprächsanlass: Wo gehört eine
  Sicherheitsentscheidung hin?
- Lösungsideen: Aufgabe 3 ist ein Set-Knoten mit zwei Feldern, Aufgabe 4 ein
  zusätzlicher IF-Knoten auf `schwere` vor dem zweiten Freigabe-IF.
