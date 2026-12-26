# Architektur-Komponenten & Kommunikationsprotokolle

Übersicht aller Bausteine aus dem [Architekturdiagramm](Images/architektur.svg) (Webseite: Infomaterial, Kapitel C), gegliedert nach den drei Zonen **Datenerhebung**, **Verarbeiten + Bereitstellen** (Datenkrake, Raspberry Pi 5) und **Analyse**.

---

## 1. Datenerhebung

| Komponente | Beschreibung | Kommuniziert mit | Protokoll | Richtung |
|---|---|---|---|---|
| **Akustik-KI** (Arduino UNO Q) | Edge-Gerät, erkennt Anomalien auf dem Board; die [App](ArduinoUnoQ/README.md) sendet noch nicht per MQTT | Mosquitto | MQTT (vorgesehen) | Akustik-KI → Mosquitto |
| **Objekterkennung** (zweiter Arduino UNO Q) | Paletten im Kamerabild, Durchlaufzeiten, *geplant* | Mosquitto | MQTT (geplant) | Objekterkennung → Mosquitto |
| **Modellanlage** | Physische Anlage, SPS-Prozesswerte, ausschließlich lesender Zugriff (keine Steuerung) | Node-RED | OPC-UA | Modellanlage → Node-RED |

---

## 2. Verarbeiten + Bereitstellen (Datenkrake · Raspberry Pi 5, Docker-Stack)

| Komponente | Beschreibung | Kommuniziert mit | Protokoll | Richtung |
|---|---|---|---|---|
| **Mosquitto** | MQTT-Broker | Akustik-KI, Objekterkennung | MQTT | eingehend |
| | | Node-RED | MQTT | eingehend (Bridge publiziert Werte) |
| | | Subscriber, Historian-Bridge | MQTT | ausgehend |
| **Subscriber** | Schreibt MQTT-Nachrichten in die Datenbank (`audio/spectrum`, `plc/#`, `team/#`) | MariaDB | SQL | Subscriber → MariaDB |
| **Historian-Bridge** | Schreibt skalare Messwerte zusätzlich in den Historian (`audio/spectrum`, `plc/#`) | InfluxDB | HTTP | Historian-Bridge → InfluxDB |
| **Node-RED** | Bridge zwischen SPS-Welt (OPC-UA) und IoT-Welt (MQTT) | Modellanlage | OPC-UA | eingehend (liest SPS-Tags) |
| | | Mosquitto | MQTT | ausgehend (publiziert gelesene Tags) |
| | | Forgejo | Git | ausgehend (jeder Deploy als Commit) |
| **OPC-UA-Demo-Server** | Bildet die zehn SPSen mit echten Aufzeichnungen nach | Node-RED | OPC-UA | ausgehend, nach dem Umschalten auf Demo-Betrieb |
| **InfluxDB** | Operational Historian, nur skalare Werte (kein FFT-Array) | Historian-Bridge | HTTP | eingehend |
| | | Grafana | Flux-Query (HTTP API) | ausgehend |
| | | Anomalie-Poller | Flux-Query (HTTP API) | ausgehend (liefert Zeitreihenanalysen) |
| **MariaDB** | Zentrale Datenquelle, vollständige Telemetrie + Trainingsdaten | Subscriber | SQL | eingehend |
| | | Anomalie-Poller | SQL | bidirektional |
| | | DB-Agent, Orchestrator-Agent, Wartungs-Agent | SQL | bidirektional |
| | | ML-Training (n8n) | SQL | bidirektional (Trainingsdaten lesen, Modelle in `ml_modelle` speichern) |
| | | Data-Lake-Server | Batch Import | ausgehend (periodisch) |
| | | MCP-Server | SQL (Netzwerk) | ausgehend |
| **n8n** | Führt alle Agenten als Workflows aus (Port 5678), Webhooks unter `/webhook/dk/…` | alle Agenten unten | – | jeder Agent ist ein Workflow |
| **Anomalie-Poller** (n8n-Workflow 1) | Prüft alle 15 s die neuesten Messungen (Faustregel oder Isolation Forest) | MariaDB | SQL | bidirektional |
| | | InfluxDB | Flux-Query (HTTP API) | eingehend (ruft Zeitreihenanalysen ab) |
| | | Orchestrator-Agent | Tabelle `audio_anomalien` | Anomalie-Poller → Orchestrator-Agent |
| **ML-Training** (n8n-Workflows 7, 8) | Trainiert Isolation Forest (Akustik) und LSTM (Durchlaufzeit) | MariaDB | SQL | bidirektional |
| **Orchestrator-Agent** (n8n-Workflow 5) | A2A-Server + -Client, arbeitet offene Anomalien ab | Wartungs-Agent | LAP (HTTP) | Orchestrator → Wartungs-Agent |
| | | Report-Agent | A2A (JSON-RPC `message/send`) | Orchestrator → Report-Agent |
| | | LM Studio | HTTP (OpenAI-kompatibel) | optional, formuliert Statusmeldungen |
| **DB-Agent** (n8n-Workflow 4) | A2A-Server, KI-Agent mit drei SQL-Werkzeugen oder Stichwort-Weg | MariaDB | SQL | bidirektional |
| **Wartungs-Agent** (n8n-Workflow 2) | LAP-Instrument mit Reservierung und Token-Bestätigung | Zusatzgerät (Diagnose) | LAP | Wartungs-Agent → Zusatzgerät *(nie Produktionssteuerung/Modellanlage!)* |
| **Report-Agent** (n8n-Workflow 3) | A2A-Server, formuliert Meldungen | LM Studio | HTTP | optional |
| | | Browser (Analyse-Zone) | A2A | eingehend (Agenten-Konsole, Agent Cards) |
| **Zusatzgerät (Diagnose)** | Physisches Diagnosegerät, kein Produktionssystem | Wartungs-Agent | LAP | eingehend, nur nach expliziter Sicherheitsbestätigung |
| **Grafana** | Live-Dashboards (Port 3000) | Browser (Analyse-Zone) | HTTP | eingehend |
| **Forgejo** | Backlog, Kanban-Board, Deploy-Verlauf (Port 3001) | Browser (Analyse-Zone) | HTTP | eingehend |
| **Webserver** | Liefert die Webseite und die Datenübersichten aus | Browser (Analyse-Zone) | HTTP | eingehend |
| | | MariaDB | SQL | eingehend (Zwilling, Audio- und PLC-Übersicht) |

---

## 3. Analyse

| Komponente | Beschreibung | Kommuniziert mit | Protokoll | Richtung |
|---|---|---|---|---|
| **Server/PC · Data-Lake** (MinIO, Nessie, Spark + Jupyter) | Separater, stärkerer Rechner (nicht der Pi) | MariaDB | Batch Import | eingehend, periodisch |
| **MCP-Server** (`mcpserver.py`) | Läuft lokal auf dem PC, stdio-Anbindung | MariaDB | SQL (Netzwerk) | eingehend |
| | | Claude Desktop | MCP | ausgehend |
| **Claude Desktop** | Fertige Chat-App mit MCP-Unterstützung, ein MCP-Client unter mehreren | MCP-Server | MCP | eingehend |
| **Browser** | HTTP-Client | Webserver | HTTP | ausgehend |
| | | DB-, Report-, Orchestrator-Agent | A2A | ausgehend (Agenten-Konsole, Agent Cards) |

---

## Protokoll-Legende

| Protokoll | Verwendungszweck | Beispiel-Verbindung |
|---|---|---|
| **MQTT** | Publish/Subscribe, IoT-Telemetrie | Akustik-KI → Mosquitto |
| **OPC-UA** | Klassischer Industriestandard für Maschinenkommunikation (SPS) | Modellanlage → Node-RED |
| **SQL** | Datenbankzugriff (lesend/schreibend) | DB-Agent ↔ MariaDB |
| **A2A** | Agent-zu-Agent-Kommunikation (horizontale Kante) | Orchestrator-Agent → Report-Agent |
| **MCP** | Sprachmodell-zu-Werkzeug-Kommunikation (vertikale Kante) | MCP-Server → Claude Desktop |
| **LAP** | Agent-zu-physischem-Gerät (nach Sicherheitsbestätigung) | Wartungs-Agent → Zusatzgerät |
| **HTTP** | Web-Zugriff auf Webseite und Dienste | Browser → Webserver |
| **Flux-Query (HTTP API)** | Zeitreihen-Abfrage gegen InfluxDB | Anomalie-Poller → InfluxDB |
| **Batch Import** | Periodische Massenübertragung in den Data-Lake | MariaDB → Data-Lake-Server |

## Begriffsklärung: Harness ist keine eigene Komponente

"Harness" taucht bewusst in keiner der Tabellen oben als eigenständiger
Baustein auf. Ein Harness ist die Tool-Aufruf-Schleife (LLM aufrufen →
bei Tool-Aufruf das Tool ausführen → Ergebnis zurückgeben → wiederholen,
bis das Modell fertig ist) plus ein Gedächtnis für den bisherigen
Verlauf – also eine Eigenschaft, die jeder Agent hier (Orchestrator-,
DB-, Wartungs-, Report-Agent) selbst mitbringt, kein zusätzlicher
Knoten im Diagramm. Ein Agent = Harness (Loop) + LLM + Tools + Memory.
In n8n wird der Harness sichtbar: Der Knoten *KI-Agent* im DB-Agent
enthält genau diese Schleife, die Werkzeuge hängen als eigene Knoten
daran.
