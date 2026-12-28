<img align="right" src="Images/krake_klein.png" alt="Datenkrake Logo" width="120">

# Datenkrake: Industrie 4.0 mit KI-Agenten

Die Datenkrake sammelt Geräusche, Bilder und Messwerte einer Modellanlage. Modelle erkennen darin
Auffälligkeiten, und KI-Agenten helfen beim Auswerten. Das Projekt ist für den Unterricht an der
Jakob-Preh-Schule Bad Neustadt entstanden und lässt sich auch ohne eigene Anlage nutzen.

![Übersicht der Datenkrake: Modellanlage mit zehn SPS, zwei Arduino UNO Q für Geräusche und Kamerabilder, Raspberry Pi 5 mit den Diensten und ein Laptop mit KI-Assistent](Images/uebersicht.jpg)

## Direkt ausprobieren

| Seite | Inhalt |
| --- | --- |
| [**Startseite für den Unterricht**](https://flowthetensor.github.io/Datenkrake/) | CRISP-DM im Überblick, Auswahl Audio, Video oder Prozessdaten, Zuordnungsaufgabe |
| [Projektweg](https://flowthetensor.github.io/Datenkrake/projektweg.html) | führt Teams selbstständig in sechs Phasen durch das Projekt |
| [Infomaterial](https://flowthetensor.github.io/Datenkrake/kapitel.html) | sieben Kapitel A–G zum Nachschlagen, dazu [Quiz](https://flowthetensor.github.io/Datenkrake/quiz.html) und [Glossar](https://flowthetensor.github.io/Datenkrake/glossar.html) |
| [Arduino UNO Q in 3D](https://flowthetensor.github.io/ArduinoDigZwilling/#unoq) | Simulation des Boards mit Pins, Bauteilen und einem Labor zum Stecken und Programmieren (eigenes Projekt, braucht Internet) |
| [Digitaler Zwilling 2D](https://flowthetensor.github.io/Datenkrake/anlage-zwilling.html) | spielt eine aufgezeichnete Produktion ab |
| [Digitaler Zwilling 3D](https://flowthetensor.github.io/Datenkrake/anlage-zwilling-3d.html) | alle zehn Module als Ring mit simuliertem Durchlauf, Zeitachse und RFID-Protokoll |

Dieselben Seiten liefert auch der Raspberry unter `http://datenkrake.local` aus, sobald dort alles läuft.
Der 2D-Zwilling spielt dann die echten Daten aus der Datenbank ab, wahlweise die der Produktion oder die
der Stationsteams.

## Für Lehrkräfte

- [**Ausbaustufen**](AUSBAUSTUFEN.md): Was brauche ich mindestens? Vom reinen Browser bis zum vollen
  Agentensystem, mit den Kapiteln, die jeweils möglich sind.
- [**Handreichung**](Handreichung/README.md): zu jedem Kapitel Lernziele, Zeitbedarf, Ablaufvorschlag,
  Aufgaben mit Musterlösungen und Bewertungshinweise.

## Überblick

Zum Grundstack der Datenkrake gehören MQTT, MariaDB, eine Weboberfläche, die industrielle SPS-Anbindung
(OPC-UA und Node-RED) und ein Operational Historian (InfluxDB mit Grafana). Dazu kommen ein Data-Lake-Stack
auf einem eigenen Rechner und ein **Agentensystem**, gebaut als Workflows in n8n.

Weiterentwickelt wird die Anlage im Unterricht **agil**: Stationsteams
arbeiten mit Scrum light und einem Kanban-Board in Forgejo, das ebenfalls
auf dem Raspberry läuft (siehe [Agiles Arbeiten](#agiles-arbeiten-scrum-light-und-kanban)).

## Zugrunde liegendes Vorgehensmodell: CRISP-DM

Dem gesamten Projekt liegt das **CRISP-DM**-Modell (Cross-Industry
Standard Process for Data Mining) zugrunde. Die Datenkrake ist damit
nicht nur ein IoT-Stack, sondern ein durchgehendes Beispiel für den
klassischen Data-Mining-Kreislauf, angewendet auf echte Akustik- und
SPS-Daten:

1. **Business Understanding** — Warum überwachen wir Akustik- und
   SPS-Daten? Ziel: frühzeitige Anomalieerkennung an der Modellanlage.
2. **Data Understanding** — Audio-Spektren (`audio_spectrum`) und
   PLC-Tags (`plc_telemetry`) über MQTT/OPC-UA sichten.
3. **Data Preparation** — Werte bereinigen, normalisieren und in
   MariaDB bzw. dem Operational Historian ablegen.
4. **Modeling** — ML-Verfahren vergleichen (Arduino UNO Q, Data-Lake-Stack).
5. **Evaluation** — den Anomalie-Detektor gegen reale Messwerte prüfen.
6. **Deployment** — Ergebnis geht ins Agentensystem: der
   Orchestrator-Agent delegiert per LAP an den Wartungs-Agent.

![CRISP-DM-Zyklus der Datenkrake: sechs Phasen von Business Understanding bis Deployment im Kreis um die zentralen Datenquellen audio_spectrum und plc_telemetry](Images/crisp-dm.svg)

*Die sechs CRISP-DM-Phasen sind ein Kreislauf statt einer Einbahnstraße:
Evaluation und Deployment liefern neue Erkenntnisse, die wieder ins
Business bzw. Data Understanding zurückfließen.*

## Systemvoraussetzungen (Hardware)

| Komponente | Mindestanforderung | Wofür |
| --- | --- | --- |
| **Raspberry Pi** | Modell 4/5, 4 GB RAM oder mehr, Raspberry Pi OS **64-Bit** | zentraler Edge-Server: Docker-Stack mit MQTT, MariaDB, InfluxDB, Node-RED, Forgejo, n8n, Webseite |
| **SD-Karte** | mind. 16 GB (mehr für längeres Logging) | Systemlaufwerk des Pi |
| **SSD (M.2, passend zum Pi)** | empfohlen, z. B. per M.2-HAT/USB3 | InfluxDB schreibt sehr häufig kleine Datenpunkte; auf einer SD-Karte nutzt das die Flash-Zellen spürbar stärker ab und ist langsamer als auf einer SSD. Für Dauerbetrieb daher ratsam, zumindest für `Raspberry/historian/` und die Docker-Volumes |
| **USB-Stick** | ab 16 GB, exFAT, Bezeichnung `DATENKRAKE`; am besten zwei im Wechsel | Datensicherung aller Arbeitsstände, siehe [Datensicherung](#datensicherung) |
| **Internetverbindung** | für den Pi während der Installation | Docker-Installation, Image-Pull |
| **Arduino UNO Q** | mit USB-Mikrofon/Webcam | Geräusche aufnehmen, Anomalieerkenner auf dem Board trainieren und live anwenden (Edge AI); Anschluss nur über PD-fähige Dockingstation, siehe Reihenfolge unten |
| **SPS-Modellanlage** (optional) | z. B. S7-1500/ET200SP mit OPC-UA-Freigabe, 10 Stationen im Anlagen-Netz `192.168.36.0/24` | reale Prozesswerte via OPC-UA → Node-RED. Ohne echte Anlage bildet der mitgelieferte `opcua_demo_server` alle zehn Stationen nach und spielt echte Aufzeichnungen ab |
| **Windows-/Linux-PC oder Laptop** | mit Claude Desktop | MCP-Client, Anzeige der Webseite, Bedienung der Agenten-Konsole |
| **Optionaler zweiter Rechner** (Schulserver/Lehrer-PC) | mehrere GB freier RAM | eigenständiger Data-Lake-Stack (MinIO, Nessie, Spark/Jupyter) — bewusst **nicht** auf dem Pi, da deutlich ressourcenhungriger |
| **LM Studio** (optional) | beliebiger Rechner mit genug RAM/VRAM für ein lokales LLM | lokales Sprachmodell für die Agenten (statt Cloud-API) |
| **Netzwerk** | Ethernet zum Anlagen-Netz + optional WLAN als Client in ein bestehendes DMZ-Netz | Pi verbindet Anlagen-Netz und DMZ, ist dabei aber **kein eigener Access Point** |

Beim Anschluss von USB-Mikrofon/Webcam über eine Dockingstation auf
Reihenfolge achten: **zuerst** Dockingstation an Strom, **dann** Webcam an
die Dockingstation, **zuletzt** Arduino UNO Q an die Dockingstation — erst
dann meldet sich die Dockingstation korrekt als USB-Hub/Host an.

## Schnellstart: Klonen, Installieren, Updaten

1. **Raspberry Pi OS (64-Bit) aufspielen** — im Raspberry Pi Imager gleich
   den Rechnernamen **`datenkrake`** eintragen. Webseite, Forgejo und
   Zwilling verlinken auf `datenkrake.local`.

2. **Repository auf den Raspberry Pi klonen:**

   ```bash
   git clone --branch main https://github.com/FlowTheTensor/Datenkrake.git
   cd Datenkrake
   ```

3. **Erstinstallation** — Setup-Skript im Ordner `Raspberry/` mit Root-Rechten ausführen:

   ```bash
   cd Raspberry
   sudo ./setup_iot_stack.sh
   ```

   Das Skript installiert Docker und Docker Compose (falls nicht
   vorhanden), legt die benötigten Verzeichnisse/Volumes an, baut die
   Container-Images und startet den kompletten Stack. Außerdem richtet es
   den automatischen Start, den Flow-Verlauf von Node-RED und die tägliche
   Datensicherung um 17:00 ein. Beim ersten Mal dauert das einige Minuten.
   Danach die [ersten Schritte nach der Installation](#erste-schritte-nach-der-installation)
   erledigen.

4. **Bestehende Installation aktualisieren** — nach einem `git pull` auf
   dem Pi im selben Ordner:

   ```bash
   sudo ./update_iot_stack.sh
   ```

   Aktualisiert Container-Images, spielt neue (wiederholbare)
   MariaDB-Schema-Änderungen ein und aktualisiert die Node-RED-Eingabeliste,
   ohne bestehende Daten oder aktive Node-RED-Flows zu überschreiben.
   Mit `--sync-nodered-flow` wird zusätzlich die im Repo mitgelieferte
   Flow-Vorlage aktiviert, z. B. um die Stations-Tabs zu bekommen. Der
   bisherige Stand wird vorher gesichert (Backup-Ordner und Flow-Verlauf).

5. **Web-Oberflächen öffnen:**

   | Adresse | Inhalt |
   | --- | --- |
   | `http://datenkrake.local` | Startseite mit CRISP-DM, von dort Projektweg, Infomaterial, Quiz, Glossar und Werkzeuge |
   | `http://datenkrake.local/anlage-zwilling.html` | Digitaler Zwilling (2D) |
   | `http://datenkrake.local/anlage-zwilling-3d.html` | Digitaler Zwilling (3D, simulierter Durchlauf) |
   | `http://datenkrake.local/reise-eines-messwerts.html` | Vertiefung: ein Messwert Schritt für Schritt vom Sensor bis zum Agenten |
   | `http://datenkrake.local/audiodaten.php` | Audio-Live-Dashboard |
   | `http://datenkrake.local/plcdaten.php` | PLC-Telemetrie-Übersicht |
   | `http://datenkrake.local:1880` | Node-RED-Editor |
   | `http://datenkrake.local:3000` | Grafana |
   | `http://datenkrake.local:3001` | Forgejo (Backlog, Kanban-Board) |
   | `http://datenkrake.local:5678` | n8n (Agenten als Workflows, Konto der Lehrkraft) |
   | `http://datenkrake.local:8086` | InfluxDB (Operational Historian) |

   Container-Status lässt sich jederzeit mit `docker compose ps` im Ordner
   `Raspberry/compose` prüfen. Alle Container und Ports:
   [`Raspberry/README.md`](Raspberry/README.md#container-und-ports).

6. **Agenten einrichten** (optional, siehe
   [`Raspberry/n8n/README.md`](Raspberry/n8n/README.md) für Details):
   - Die Agenten laufen als Workflows im Container `n8n`. Einmalig auf dem
     Pi `Raspberry/n8n/n8n_einrichten.py lehrkraft` ausführen: legt das
     Lehrkraft-Konto, die Zugänge und alle Workflows an.
   - MCP-Server für Claude Desktop wie in
     [`MCPLokalClaudeDesktop/`](MCPLokalClaudeDesktop) beschrieben konfigurieren.

## Erste Schritte nach der Installation

Einiges erledigt das Setup-Skript bewusst nicht selbst, weil dabei
Entscheidungen oder Passwörter der Lehrkraft gefragt sind:

1. **Ab- und wieder anmelden**, damit der Benutzer Docker ohne `sudo`
   verwenden kann. Hieß der Pi beim Setup nicht `datenkrake`, weist das
   Skript darauf hin; umbenennen mit `sudo hostnamectl set-hostname datenkrake`
   (und den alten Namen in `/etc/hosts` ersetzen).
2. **Prüfen, ob alles läuft:** `docker compose ps` in `Raspberry/compose`
   zeigt alle Dienste als *running*; die Webseite ist unter
   `http://datenkrake.local` erreichbar. Grafana braucht beim allerersten
   Start etwa eine Minute länger.
3. **SPS-Anbindung prüfen:** Im Node-RED-Editor laufen der produktive Tab
   und je ein Tab pro Station. Ohne echte Anlage antworten die SPSen nicht;
   zum Ausprobieren gibt es den `opcua_demo_server`, auf den
   `sudo python3 Raspberry/nodered/demo_modus.py an --neustart` alle Flows
   umstellt (siehe [`Raspberry/opcua_demo_server/README.md`](Raspberry/opcua_demo_server/README.md)).
4. **Forgejo einrichten:** Lehrkraft-Konto, Projekt-Repo mit Labels und
   Issue-Vorlagen sowie die Schülerkonten anlegen:

   ```bash
   cd Raspberry/forgejo
   ./forgejo_einrichten.sh lehrkraft lehrkraft          # eigenes Admin-Konto, Passwort wird abgefragt
   ./forgejo_einrichten.sh projekt lehrkraft            # Repo datenkrake-projekt + Deploy-Verlauf
   cp schueler.beispiel.txt schueler-efs02.txt          # Namen eintragen
   ./forgejo_einrichten.sh schueler schueler-efs02.txt lehrkraft
   ```

   Danach in der Weboberfläche das Kanban-Board und den ersten Sprint
   (Meilenstein) anlegen, siehe [`Raspberry/forgejo/README.md`](Raspberry/forgejo/README.md).
   Die Startpasswörter stehen in `konten-<datum>.csv`: ausdrucken bzw.
   verteilen, dann löschen.
5. **n8n einrichten:** Lehrkraft-Konto und die Agenten als sichtbare
   Workflows anlegen (für die Vorführung am Beamer):

   ```bash
   cd Raspberry/n8n
   LLM_BASE_URL=http://<ip-des-lehrerrechners>:1234/v1 ./n8n_einrichten.py lehrkraft
   ```

   Danach unter `http://datenkrake.local:5678` anmelden, siehe
   [`Raspberry/n8n/README.md`](Raspberry/n8n/README.md).
6. **Datensicherung vorbereiten:** USB-Stick als exFAT mit der Bezeichnung
   `DATENKRAKE` formatieren, einstecken und die erste Sicherung von Hand
   anstoßen:

   ```bash
   sudo ./Raspberry/backup/datensicherung.sh
   ```

## Agiles Arbeiten: Scrum light und Kanban

Die Anlage wird im Unterricht von **Stationsteams** weiterentwickelt, der
größte offene Punkt ist dabei die verlässliche Abfrage der OPC-UA-Daten.
Organisiert wird das mit einer schlanken Scrum-Variante für
Unterrichtsblöcke und einem Kanban-Board. Alles läuft auf dem Raspberry im
Schulnetz; das GitHub-Repo wird von den Schülern nicht verändert.

| Baustein | Umsetzung |
| --- | --- |
| **Backlog und Kanban-Board** | Issues und Projekt-Board in **Forgejo** (`http://datenkrake.local:3001`). Spalten Backlog → Bereit → In Arbeit → Test → Erledigt, Labels pro Thema und pro Station, Issue-Vorlagen für User Stories und Fehler. Schüler stellen eigene Issues ein. |
| **Stationsteams** | Je ein Team pro SPS-Station. In Node-RED hat jede Station einen eigenen Tab mit eigener Node-Auswahl (Startpunkt: Bandsensoren und Motor Rechts-/Linkslauf), der nur die eigene SPS abfragt. Die Daten gehen auf `team/<station>/<tag>` und landen getrennt von den Produktionsdaten in der Datenbank. |
| **Arbeitsnachweis** | Jeder Deploy im Node-RED-Editor wird automatisch als Commit gesichert, pro Tab eine eigene Datei mit dem Stationsteam als Autor. Der Verlauf erscheint in Forgejo und lässt sich in Issues verlinken; einzelne Tabs können auf frühere Stände zurückgesetzt werden. |
| **Sprint Review** | Im digitalen Zwilling lassen sich die Daten eines Teams abspielen und mit der Produktion vergleichen, z. B. wie viele Bandsensor-Impulse ein Team gegenüber dem produktiven Abgriff erfasst. |
| **Rollen und Rhythmus** | Product Owner ist die Lehrkraft, Scrum Master wechselt pro Sprint. Sprint von 3–4 Unterrichtsblöcken mit Planning, Stand-up zu Beginn jedes Blocks, Review an der Anlage und Retrospektive. |

Bewährte Lösungen eines Teams übernimmt der Product Owner in den
produktiven Node-RED-Tab. Anleitung, Spielregeln, Definition of Done und
ein Startbacklog stehen in [`Raspberry/forgejo/README.md`](Raspberry/forgejo/README.md);
Stations-Tabs und Flow-Verlauf in [`Raspberry/nodered/README.md`](Raspberry/nodered/README.md).
Im Infomaterial ist das Kapitel A „Agiles Arbeiten“, mit eigenen Quizfragen.

## Datensicherung

Alle Arbeitsstände (Messdaten, Forgejo mit Issues und Board, Grafana,
Node-RED-Flows, Flow-Verlauf) werden auf einen USB-Stick mit der
Bezeichnung `DATENKRAKE` gesichert, damit beim Ausfall von SD-Karte oder
Pi nichts verloren geht:

- **nach der Unterrichtsstunde von Hand:**
  `sudo ./Raspberry/backup/datensicherung.sh --auswerfen` (danach kann der Stick abgezogen werden),
- **automatisch täglich um 17:00**, wenn der Stick steckt.

Zurückspielen geht ganz oder für einzelne Teile, auch auf einem neu
aufgesetzten Pi. Anleitung: [`Raspberry/backup/README.md`](Raspberry/backup/README.md).

## Architekturübersicht

![Systemarchitektur: Datenerhebung, Verarbeitung/Bereitstellung auf der Datenkrake (Raspberry Pi 5) und Analyse](Images/architektur.svg)

Links entstehen die Rohdaten: Akustik-KI und (geplant) Objekterkennung auf je einem
Arduino UNO Q sowie die Modellanlage per OPC-UA über Node-RED. In der Mitte bündelt
die Datenkrake auf dem Raspberry Pi 5 als Docker-Stack Mosquitto,
Node-RED, InfluxDB, MariaDB und n8n, in dem der Anomalie-Poller und die
Agenten als Workflows laufen (Orchestrator-, DB-, Wartungs- und
Report-Agent, verbunden per A2A); der
Wartungs-Agent greift per LAP ausschließlich auf sein eigenes
Diagnosegerät zu, nie auf die Produktionssteuerung. Rechts liest ein
separater, stärkerer Rechner per Batch-Import den Data-Lake-Stack aus der
MariaDB, während ein MCP-Server auf einem PC dieselbe MariaDB abfragt und
die Daten per MCP an Claude Desktop weiterreicht. Dieselbe Grafik steht mit allen
Einzelheiten im Infomaterial, Kapitel C.

Für die Projektarbeit im Unterricht läuft zusätzlich **Forgejo** auf dem
Pi (Backlog, Kanban-Board, Deploy-Verlauf der Node-RED-Flows); es ist
nicht Teil der Datenkette.

## Was das Projekt zeigt

Die Startseite (`index.html`) erklärt **CRISP-DM** und übt die sechs Phasen mit
einer Zuordnungsaufgabe zu Audio, Video oder Prozessdaten. Danach führt der
**Projektweg** (`projektweg.html`) in diesen Phasen durch das Projekt. Jede
Phase nennt Kapitel zum Nachlesen, wo es passt eine
[Lernsimulation](Raspberry/web/Lernsimulationen/README.md), und Aufgaben zum
Abhaken ([`content/projektweg.json`](Raspberry/web/content/projektweg.json)).
Bei Prozessdaten wählen die Teams Station, Frage, Signale und Verfahren selbst.

Zum Nachschlagen gliedert das **Infomaterial** (`kapitel.html`) die Technik in sieben Kapitel A–G,
die jeweils Erklärung und laufendes System verbinden:

| Kapitel | Inhalt | Zugehörige Ordner |
| --- | --- | --- |
| **A Agiles Arbeiten** | Scrum light und Kanban im Unterricht, Stationsteams, Forgejo als Backlog und Board, Deploy-Verlauf der Flows | `Raspberry/forgejo/`, `Raspberry/nodered/verlauf/` |
| **B CRISP-DM** | Vorgehensmodell des Projekts | — |
| **C Infrastruktur & Hardware** | Docker-Container, Raspberry Pi als Edge-Server, Arduino UNO Q für Edge-AI, Netzwerktopologie (Anlagen-Netz + WLAN-DMZ) | `Raspberry/compose/`, `ArduinoUnoQ/` |
| **D Datenerhebung und Kommunikation** | Akustikdaten (Arduino UNO Q), SPS-Tags der Modellanlage (OPC-UA), MQTT als Publish/Subscribe-Protokoll, Node-RED als Übersetzer dazwischen, digitaler Zwilling | `ArduinoUnoQ/`, `Raspberry/nodered/`, `Raspberry/mosquitto/`, `UAExpertExport/` |
| **E Datenhaltung und -analyse** | MariaDB als vollständige Quelle, InfluxDB als Operational Historian, Grafana und der Data-Lake-Stack (MinIO/Nessie/Spark) für Auswertung | `Raspberry/mariadb/`, `Raspberry/historian/`, `DataLake/` |
| **F Machine Learning** | Vergleich von ML-Verfahren, Anomalie-Detektor aus Akustikdaten, Anomalie-Poller als Brücke zur Agentenkette, vorausschauende Instandhaltung (Isolation Forest, LSTM) als n8n-Workflows zum Selbertrainieren | `ArduinoUnoQ/`, `Raspberry/n8n/` |
| **G Agentensysteme & KI-Integration** | MCP, A2A und LAP im Zusammenspiel, Agenten als n8n-Workflows, live testbar über die Agenten-Konsole auf der Seite „Werkzeuge“, eigene Abläufe in der n8n-Werkstatt | `Raspberry/n8n/`, `n8n-werkstatt/`, `MCPLokalClaudeDesktop/` |

Zu jedem Kapitel gibt es mindestens zehn Quizfragen.

Für die vollständige Architekturübersicht (alle Komponenten,
Kommunikationsprotokolle und Richtungen) siehe
[`architektur-komponenten.md`](architektur-komponenten.md).

## Projektstruktur

```text
Raspberry/             IoT-Grundstack (Docker Compose): MQTT, MariaDB, Subscriber,
                       Web-Dashboard, Historian, Grafana, Node-RED, OPC-UA-Demo-Server, Forgejo, n8n
Raspberry/web/         Webseite (Start, Projektweg, Infomaterial, Quiz, Glossar, Werkzeuge), digitaler Zwilling, Audio- und PLC-Datenübersichten
Raspberry/web/Lernsimulationen/  Lernsituationen zu CRISP-DM (Datenvorverarbeitung, Anomalieerkennung, Objekterkennung), ohne Internet lauffähig
Raspberry/nodered/     OPC-UA → MQTT, produktiver Flow und Stations-Tabs; verlauf/ = Deploy-Verlauf
Raspberry/forgejo/     Einrichtung von Forgejo (Konten, Projekt-Repo, Labels, Issue-Vorlagen)
Raspberry/n8n/         alle Agenten als n8n-Workflows (Poller, Orchestrator, DB, Report, Wartung, ML), Einrichtungsskript
Raspberry/backup/      Datensicherung auf USB-Stick und Wiederherstellung
ArduinoUnoQ/           App für den Arduino UNO Q: Geräusche aufnehmen, Anomalieerkenner trainieren und live anwenden
UAExpertExport/        OPC-UA-Exporte und Dokumentation der 10 Stationen; stationen/ = Node-Auswahl pro Station
n8n-werkstatt/         Übungs-Workflows für das eigene n8n auf Schülerlaptops
MCPLokalClaudeDesktop/  MCP-Server für Claude Desktop (lesender Zugriff auf die MariaDB)
Handreichung/          für Lehrkräfte: Lernziele, Ablauf, Aufgaben mit Musterlösungen je Kapitel
Images/                Bilder für READMEs und Webseite
DataLake/              eigenständiger Data-Lake-Stack (MinIO, Nessie, Spark/Jupyter) für einen separaten Rechner
```

## Weiterführende Dokumentation

- [`AUSBAUSTUFEN.md`](AUSBAUSTUFEN.md) — für Lehrkräfte: Einstieg in Stufen, vom Browser bis zum Data Lake
- [`Handreichung/`](Handreichung/README.md) — für Lehrkräfte: pro Kapitel Lernziele, Ablauf, Musterlösungen, Bewertung
- [`Raspberry/README.md`](Raspberry/README.md) — Installation, Update, Container und Ports des IoT-Stacks
- [`Raspberry/forgejo/README.md`](Raspberry/forgejo/README.md) — Agiles Arbeiten: Forgejo, Scrum light, Kanban, Startbacklog
- [`Raspberry/n8n/README.md`](Raspberry/n8n/README.md) — die Agenten als n8n-Workflows: einrichten, vorführen, Modelle trainieren
- [`n8n-werkstatt/README.md`](n8n-werkstatt/README.md) — Schüler bauen eigene Agentenabläufe im lokalen n8n
- [`Raspberry/backup/README.md`](Raspberry/backup/README.md) — Datensicherung auf USB-Stick und Wiederherstellung
- [`Raspberry/nodered/README.md`](Raspberry/nodered/README.md) — OPC-UA → Node-RED → MQTT, Stations-Tabs, Flow-Verlauf
- [`Raspberry/opcua_demo_server/README.md`](Raspberry/opcua_demo_server/README.md) — Unterricht ohne Anlagenverbindung: nachgebildete SPSen mit echten Aufzeichnungen
- [`Raspberry/historian/README.md`](Raspberry/historian/README.md) — Operational Historian (InfluxDB)
- [`Raspberry/web/README.md`](Raspberry/web/README.md) — Webseite anpassen: Projektweg, Glossar, Farben, Zwilling
- [`ArduinoUnoQ/README.md`](ArduinoUnoQ/README.md) — Audio-Anomalieerkenner auf dem Arduino UNO Q
- [Webcam Capture](https://github.com/FlowTheTensor/webcamcapture) — App für den Arduino UNO Q, nimmt Bilder für das Videoprojekt auf (eigenes Repo)
- [`UAExpertExport/README.md`](UAExpertExport/README.md) — OPC-UA-Signale der Modellanlage
- [`DataLake/README.md`](DataLake/README.md) — Lakehouse-Stack (MinIO/Nessie/Spark)
- [`architektur-komponenten.md`](architektur-komponenten.md) — vollständige Komponenten- und Protokollübersicht

## Hinweis zur Entstehung: Einsatz von KI

Dieses Projekt wurde **mit Unterstützung von KI-Werkzeugen** umgesetzt, unter
anderem mit Claude von Anthropic. Mit KI-Hilfe entstanden große Teile des
Programmcodes, der Webseiten (Projektweg, Infomaterial, Glossar, „Die Reise eines
Messwerts“), der Dokumentation und der [Handreichung](Handreichung/README.md).

Konzeption, Aufbau der Anlage, didaktische Entscheidungen sowie die fachliche
Prüfung und Verantwortung für alle Inhalte liegen bei der Lehrkraft. Inhalte,
die mit KI-Hilfe erstellt wurden, sind durchgesehen, können aber trotzdem Fehler
enthalten. Hinweise bitte als [Issue](https://github.com/FlowTheTensor/Datenkrake/issues).
Commits, an denen ein KI-Assistent beteiligt war, sind in der Git-Historie mit
einer `Co-Authored-By`-Zeile gekennzeichnet.

Der Hinweis dient der Transparenz im Sinne des EU AI Act (Verordnung (EU)
2024/1689). Unabhängig davon ist KI hier auch Unterrichtsgegenstand: Das
Agentensystem in Kapitel G zeigt, wie KI-Agenten arbeiten und wo ihre Grenzen liegen.

## Lizenz

Die Inhalte stehen unter [CC BY 4.0](LICENSE-CC-BY): verwenden, anpassen und weitergeben erlaubt, mit
Quellenangabe.
