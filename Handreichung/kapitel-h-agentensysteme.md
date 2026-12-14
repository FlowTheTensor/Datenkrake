# Kapitel H · Agentensysteme & KI-Integration

[← Übersicht](README.md)

## Worum es geht

Drei Protokolle verbinden unterschiedliche Dinge, und diese Unterscheidung ist
der Kern des Kapitels:

- **MCP** verbindet ein Sprachmodell mit Werkzeugen und Daten. So bekommt Claude
  Desktop lesenden Zugriff auf die MariaDB.
- **A2A** verbindet eigenständige Agenten miteinander. Der Orchestrator meldet
  Ergebnisse an den Report-Agent, DB- und Report-Agent beantworten Anfragen
  anderer Agenten und der Agenten-Konsole.
- **LAP** verbindet einen Agenten mit einem physischen Gerät. Der Wartungs-Agent
  steuert sein Diagnosegerät erst nach einer ausdrücklichen Bestätigung.

Gebaut sind alle Agenten als **Workflows in n8n** auf dem Raspberry. Jeder
Schritt ist ein Knoten, jede Entscheidung eine sichtbare Verzweigung, und jede
Ausführung lässt sich am Beamer Knoten für Knoten aufklappen. So wird der
**Harness** greifbar: die Schleife aus LLM-Aufruf, Werkzeug-Ausführung und
Gedächtnis steckt im Knoten *KI-Agent* des DB-Agents, die Werkzeuge hängen als
eigene Knoten daran.

## Lernziele

Die Schülerinnen und Schüler können …

- MCP, A2A und LAP nach dem unterscheiden, was sie verbinden,
- erklären, was einen Agenten von einem einfachen Chatbot unterscheidet (Harness: Werkzeuge, Schleife, Gedächtnis),
- die Kette von der Anomalie bis zum Bericht beschreiben,
- begründen, warum physische Aktionen eine menschliche Bestätigung brauchen,
- einen einfachen Agentenablauf in n8n bauen und verändern (n8n-Werkstatt).

## Voraussetzungen

Ausbaustufe 0 für Theorie und n8n-Werkstatt (Docker Desktop oder Node.js auf
den Schülerrechnern). Die echten Agenten ab Ausbaustufe 4 (n8n auf dem Pi
eingerichtet), sinnvoll zusammen mit Stufe 2, damit es Anomalien gibt. Ohne
Arduino erzeugt Workflow 6 Testsignale.

## Zeitbedarf und Ablauf

2–3 DS.

| Phase | Dauer | Inhalt |
| --- | --- | --- |
| Einstieg | 20 min | Architektur: Wer redet mit wem? (siehe [Kapitel C](kapitel-c-infrastruktur.md)) |
| Protokolle | 40 min | MCP-Werkzeuge, A2A und LAP am Beispiel der Datenkrake |
| Werkstatt | 60–90 min | n8n-Werkstatt: Freigabe-Ablauf verändern, Wege der Szenarien erklären, Mensch entscheiden lassen |
| Live | 30 min | Stufe 4: Kette am Beamer in n8n vorführen (Testsignal → Poller → Orchestrator), Agenten-Konsole befragen |
| Diskussion | 20 min | Sicherheit und Verantwortung bei KI mit Zugriff auf Geräte |
| Sicherung | 15 min | Quiz Kapitel H |

## Aufgaben und Musterlösungen

### Lernpfad „Erster Überblick“, Schritt 5: Wo kommt die KI ins Spiel?

> Was ist der Unterschied zwischen MCP, A2A und LAP? Je ein Satz.

**Musterlösung:**

- **MCP:** Ein Sprachmodell bekommt Werkzeuge und Daten, etwa Datenbankabfragen.
- **A2A:** Zwei eigenständige Agenten sprechen miteinander und geben sich Aufgaben weiter.
- **LAP:** Ein Agent steuert ein echtes Gerät, aber nur nach Reservierung und Sicherheitsbestätigung.

### Lernpfad „KI-Agenten-Bauer“, Schritt 2: Der Auslöser

> Was muss passieren, damit die Agenten überhaupt aktiv werden?

**Musterlösung:** eine Kette aus fünf Schritten.

1. Der Arduino nimmt auf (Aufnahme gestartet) und sendet einmal pro Sekunde eine Messung.
2. Die Messung landet in der Datenbank.
3. Der **Anomalie-Poller** (n8n-Workflow 1) prüft alle 15 Sekunden und findet eine auffällige Messung.
4. Er schreibt einen Eintrag in die Tabelle `audio_anomalien`.
5. Der **Orchestrator** (n8n-Workflow 5) schaut alle 20 Sekunden nach offenen Anomalien und beginnt mit der Bearbeitung.

**Stufe 4:** Die Agenten reagieren nicht auf das Geräusch selbst, sondern auf
einen **Datenbankeintrag**. Der Poller ist eine Übergangslösung und könnte
später durch Ereignisse ersetzt werden, die der Arduino direkt per MQTT sendet.

### Lernpfad „KI-Agenten-Bauer“, Schritt 3: MCP, Werkzeuge für ein Sprachmodell

> Welche Frage könnte ein Sprachmodell mit welchem Werkzeug beantworten? Drei Beispiele.

**Mögliche Lösungen:**

| Frage an das Sprachmodell | Werkzeug |
| --- | --- |
| „Wie sahen die letzten zehn Messungen aus?“ | `get_recent(10)` |
| „Gibt es mehr gute oder mehr schlechte Messungen, und wie unterscheiden sie sich?“ | `get_stats()` |
| „Ist gerade etwas auffällig?“ | `pruefe_akustik_anomalie(fenster)` |
| „Zeig mir das komplette Spektrum von Messung 4711.“ | `get_spectrum(4711)` |
| „Welche Spalten hat die Tabelle?“ | `get_table_info()` |
| „Wie viele Messungen gab es gestern?“ | `query(sql)` mit einer selbst formulierten SELECT-Abfrage |

Außerdem gibt es die **Resources** `schema://overview` und `anomalien://offen`
sowie den **Prompt** `anomalie_analysieren()`. **Stufe 4:** Das Modell
entscheidet selbst, welches Werkzeug es aufruft. Die Werkzeugbeschreibung ist
deshalb genauso wichtig wie das Werkzeug.

### Lernpfad „KI-Agenten-Bauer“, Schritt 4: Sicherheit zuerst

> Warum verlangt der Wartungs-Agent vor jeder Aktion eine Bestätigung, und warum darf er nie an die Produktionssteuerung?

**Musterlösung:**

- **Physische Aktionen lassen sich nicht rückgängig machen.** Eine falsche
  Antwort im Chat ist ärgerlich, ein falsch ausgelöster Schmierzyklus oder eine
  bewegte Achse kann Schaden anrichten.
- **Sprachmodelle können sich irren.** Sie können eine Lage falsch einschätzen
  oder durch manipulierte Eingaben getäuscht werden. Ein Mensch prüft deshalb
  vor jeder Aktion (Human in the loop).
- **Verantwortung bleibt beim Menschen.** Wer bestätigt, übernimmt die Verantwortung.
- **Trennung von der Produktion.** Der Wartungs-Agent hat nur ein eigenes
  Diagnosegerät. Die Produktionssteuerung ist für ihn gar nicht erreichbar.
  Selbst bei einem Fehler kann er die Anlage nicht beeinflussen. Auch der
  Datenzugriff über MCP ist nur lesend.

Diese Sicherheitsentscheidung ist **bewusst regelbasiert** und nicht dem LLM
überlassen. Im Orchestrator (Workflow 5) lässt sie sich mit `freigabe: mensch`
sogar an ein Formular für die Aufsicht übergeben. Der Wartungs-Agent kann sein
Messergebnis per LLM kommentieren lassen, aber erst **nach** der Aktion.

### Lernpfad „KI-Agenten-Bauer“, Schritt 5: Selbst einen Ablauf bauen

> Startet n8n auf eurem Laptop, ladet die n8n-Werkstatt und verändert den Freigabe-Ablauf. Erklärt eurem Nachbarteam, welchen Weg jedes Szenario nimmt.

**Erwartung:** Es gibt keine feste Lösung. Gute Ergebnisse:

- verändern den Ablauf sinnvoll, etwa mit einem zusätzlichen Knoten
  **Bewertung**, einer zweiten Freigabe für kritische Anomalien oder einer
  echten menschlichen Freigabe per Formular (Werkstatt 2),
- erklären jeden Knoten und jede Bedingung, auch die zwei Ausgänge des
  IF-Knotens,
- sagen vorher, welchen Weg ein Szenario nimmt (Feld `weg`), und prüfen das in
  der Ausführung.

Musterlösung zur zweiten Freigabe: hinter **Freigabe erteilt?** (Ausgang
`true`) ein IF-Knoten „Kritisch?“ auf `schwere = kritisch`. Bei `true` folgt ein
zweiter IF-Knoten auf `freigabe2 = freigeben`, dessen `false`-Ausgang zum
Abbruch führt. Bei `false` geht es direkt zur Diagnose.

### Lernpfad „KI-Agenten-Bauer“, Schritt 6: Die echten Agenten fragen

> Fragt in der Agenten-Konsole den DB-Agent und den Orchestrator. Schaut euch die A2A-Nachricht an und vergleicht den Ablauf des Orchestrators mit eurem aus der Werkstatt.

**Der Ablauf des Orchestrators (Workflow 5):**

```text
alle 20 s → Einstellungen → offene Anomalien lesen → jede einzeln (Schleife):
   LAP reservieren → belegt? → später nochmal
                   → frei    → Schmierzyklus anfragen → Freigabe nötig?
                                 → automatisch oder Mensch (Formular) → bestätigen
                   → Gerät freigeben → Anomalie abschließen
                   → Report-Agent per A2A benachrichtigen → nächste Anomalie
```

Erwartete Beobachtungen: eine **Schleife** über alle offenen Anomalien,
**Verzweigungen** bei Reservierung und Freigabe, ein **Wartepunkt** für den
Menschen wie in Werkstatt 2. In der A2A-Nachricht sehen die Schüler das
JSON-RPC-Format: `method: "message/send"` mit einer Nachricht aus `parts`,
die Antwort kommt mit `role: "agent"` zurück.

## Typische Schwierigkeiten

- **MCP und A2A verwechseln.** Merkhilfe: MCP ist „Modell ↔ Werkzeug“, A2A ist
  „Agent ↔ Agent“.
- **„Die KI macht das selbst.“** Vieles ist feste Logik: der Poller, die
  Sicherheitsabfrage, der Workflow. Das Sprachmodell formuliert und wählt
  Werkzeuge, wenn es eingeschaltet ist. Ohne LLM laufen die Agenten mit
  festen Regeln weiter.
- **Agenten-Konsole zeigt „demo“ oder einen Fehler.** Die Workflows sind in
  n8n nicht veröffentlicht (*Publish*), oder der Laptop ist nicht im Schulnetz.
  Der Orchestrator ist erst erreichbar, wenn Workflow 5 läuft. Das betrifft nur
  die Live-Phase.
- **Docker oder Node.js auf Schülergeräten.** Für die Werkstatt vorher klären,
  ob eines davon installiert oder freigegeben ist.

## Bewertung

Woran man Verständnis erkennt:

- Stufe 2: Die drei Protokolle werden richtig zugeordnet.
- Stufe 3: Die Kette von der Anomalie bis zum Bericht wird vollständig beschrieben.
- Stufe 4: Sicherheitsentscheidungen werden begründet (warum regelbasiert, warum getrennt), und der eigene Workflow wird mit dem echten verglichen.

## Material im Repo

- [`Raspberry/n8n/`](../Raspberry/n8n): alle Agenten als n8n-Workflows, Einrichtung und Vorführung am Beamer
- [`n8n-werkstatt/`](../n8n-werkstatt): Werkstatt für Schülerlaptops
- Seite *Werkzeuge*: Agenten-Konsole (A2A) und jeder Workflow als Diagramm
- [`MCPLokalClaudeDesktop/`](../MCPLokalClaudeDesktop): MCP-Server für Claude Desktop
- „Reise einer Akustikmessung“, Halte 5 und 6
- Quiz Kapitel H auf der Hauptseite
