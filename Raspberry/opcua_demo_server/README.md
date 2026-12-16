<img align="right" src="../../Images/krake_klein.jpg" alt="Datenkrake Logo" width="120">

# OPC-UA-Demo-Server

Mit dem Demo-Server kann man ohne Verbindung zur Modellanlage unterrichten. Er
bildet die zehn SPSen der Anlage nach und gibt deren **echte, aufgezeichnete
Werte** wieder aus. Jede Station läuft als eigener OPC-UA-Server mit
denselben Node-IDs, Datentypen und Startwerten wie die echte S7-1500.

Was gegen den Demo-Server gebaut wird (Node-RED-Flows, Abfragen in UAExpert,
eigene Skripte), läuft deshalb unverändert an der echten Anlage. Es ändert
sich nur die Adresse.

| Port | Station | Echte Anlage |
| --- | --- | --- |
| 4841 | Leitstand | `192.168.36.1:4840` |
| 4842 | Palettenlager1 | `192.168.36.2:4840` |
| 4843 | Rohlager Dosen | `192.168.36.3:4840` |
| 4844 | Abfüllen | `192.168.36.4:4840` |
| 4845 | Qualität Kamera | `192.168.36.5:4840` |
| 4846 | Handling Saugarm | `192.168.36.6:4840` |
| 4847 | Presse | `192.168.36.7:4840` |
| 4848 | Palettenlager2 | `192.168.36.8:4840` |
| 4849 | Transfersystem Roboter | `192.168.36.9:4840` |
| 4850 | Transfersystem Hochregallager | `192.168.36.10:4840` |

Faustregel: **Port = 4840 + letzte Stelle der IP-Adresse.** Die Adresse ist
`opc.tcp://<rechner>:<port>`. `<rechner>` ist `datenkrake.local`, `localhost`
oder im Docker-Netz `opcua-demo-server`.

## Was der Server ausgibt

### Adressraum: wie an der echten Anlage

Jede Station hat alle Knoten aus ihrem UAExpert-Export in
[`UAExpertExport/`](../../UAExpertExport), 150 bis 900 Variablen je Station,
in Namespace 3 und in der Ordnerstruktur der S7 (Inputs, Outputs,
DataBlocksGlobal, ...). Beispiele: `ns=3;s="sBandSensorLinks"`,
`ns=3;s="+AL-MA1.Rechtslauf"`, `ns=3;s="dbHMI"."uiSeriennummer"`. Die
Signaldokumentation in
[`UAExpertExport/README.md`](../../UAExpertExport/README.md) gilt deshalb
auch für die Demo. Die Knoten sind wie an der Anlage nur lesbar.

### Werte: echte Aufzeichnungen (Standard)

Die Werte kommen aus Aufzeichnungen der echten Anlage im Ordner
[`aufzeichnungen/`](aufzeichnungen). Eine Aufzeichnung ist der CSV-Export der
Tabelle `plc_telemetry` aus dem Leitstand: jede Zeile eine Wertänderung, die
Node-RED an der Anlage gesehen hat. Der Demo-Server schreibt jede Änderung mit
denselben zeitlichen Abständen auf denselben Knoten derselben Station und
beginnt am Ende von vorn.

Mitgeliefert ist eine Produktion vom 26.10.2026 (gut 2 Minuten, 102
Wertänderungen): Der Leitstand setzt `"dbHMI"."uiSeriennummer"` auf 14246,
dann laufen die Bänder von Palettenlager1 über Rohlager, Abfüllen,
Transfersystem, Kamera, Handling und Presse bis Palettenlager2, mit Rechtslauf
und kurzem Zurückfahren (Linkslauf) zum Positionieren. Am Ende springt die
Seriennummer auf 0. Der digitale Zwilling erkennt daran eine Produktion.

Knoten, die in der Aufzeichnung nicht vorkommen, behalten ihren Wert aus dem
UAExpert-Export.

**Weitere Produktionen aufnehmen:** An der echten Anlage im Leitstand unter
„Export“ die Tabelle `plc_telemetry` als CSV herunterladen und in
`aufzeichnungen/` ablegen. Der Server spielt alle CSV-Dateien des Ordners
nacheinander ab und nutzt nur Zeilen mit `quelle = produktion`. Lange
Wartezeiten am Anfang einer Aufzeichnung kürzt er auf 5 Sekunden.

### Simulationsmodus (optional)

Mit `--modus simulation` (oder `DEMO_MODUS: simulation` in docker-compose)
erzeugt der Server stattdessen laufend neue Aufträge mit demselben Ablauf.
Zeiten und Bandbewegungen sind an der Aufzeichnung ausgerichtet, dazu kommen
Dinge, die in der kurzen Aufzeichnung fehlen:

- MES-Werte je Station: `"dbMESStation"."Zustand"` (2 = wartet, 3 = arbeitet,
  4 = Störung), `."MengeProduziert"`, `."MengeAusschuss"`,
  `."GeschwindigkeitReal"`, Lagerbestände in `."Füllstand1"`
- Analogwerte: Füllstände der Lager, Induktivsensor der Presse
- seltene Störungen mit `"sStillstand"`, `"dbMESStation"."Fehler"."Code"` und
  `."Bezeichnung"`, etwa 8 % Ausschuss an der Kamera
- Verschleiß an der Presse: der Pressvorgang wird langsam länger, bis eine
  Störung „Wartung Presse“ (Code 110) ihn zurücksetzt

Diese Werte sind nachgebildet, nicht gemessen. Für Auswertungen, die echte
Daten brauchen, den Standardmodus nehmen.

### Steuerung (Port 4840)

Port 4840 gehört nicht zur Anlage. Dort kann die Lehrkraft die Wiedergabe
steuern (Namespace 2):

| Node-ID | Typ | Schreibbar | Bedeutung |
| --- | --- | :---: | --- |
| `ns=2;s=Demo.Modus` | String | | `aufzeichnung` oder `simulation` |
| `ns=2;s=Demo.Pause` | Boolean | ✓ | `true` hält die Anlage an |
| `ns=2;s=Demo.Tempo` | Double | ✓ | Zeitraffer 0.1 bis 10 |
| `ns=2;s=Demo.StoerungAusloesen` | UInt16 | ✓ | nur Simulation: Stationsnummer 2 bis 9, dort gibt es beim nächsten Werkstück eine Störung |
| `ns=2;s=Demo.Status` | String | | z. B. `Aufzeichnung 2026-10-26_produktion, Durchlauf 3: 01:12 von 02:14` |

## Starten

### Auf dem Raspberry (Docker)

Der Demo-Server gehört zum Stack und startet mit `setup_iot_stack.sh`
automatisch mit. Einzeln neu bauen und starten:

```bash
cd Raspberry/compose
sudo docker compose up -d --build opcua_demo_server
sudo docker logs opcua-demo-server
```

Modus und Tempo stehen in `docker-compose.yml` (`DEMO_MODUS`, `DEMO_TEMPO`).

### Node-RED auf die Demo umschalten

Die mitgelieferten Flows lesen die Knoten aus `NodesAuswahl.txt` von den
echten SPS-Adressen. Ein Befehl stellt alle zehn Endpoints auf den
Demo-Server um und wieder zurück:

```bash
sudo python3 Raspberry/nodered/demo_modus.py an --neustart    # Demo
sudo python3 Raspberry/nodered/demo_modus.py aus --neustart   # echte Anlage
python3 Raspberry/nodered/demo_modus.py status
```

Der Demo-Server kennt keine Benutzer. Das Skript schaltet deshalb im Demo-Modus
den Login (Benutzer `MES`) der Endpoints ab und beim Zurückschalten wieder ein.

Node-IDs, Stationsnamen und MQTT-Topics bleiben gleich. Die Demo-Werte
landen deshalb wie echte Messwerte in MariaDB (`plc_telemetry`), InfluxDB und
Grafana, und der digitale Zwilling spielt sie ab. Vor jeder Umstellung legt
das Skript eine Sicherung `flows.json.vor-demo-modus-<Zeit>` an.

Der 3D-Zwilling (`anlage-zwilling-3d.html`) zeigt den Lauf live: dort unter
„Datenquelle“ **OPC-UA-Demo-Server (live)** wählen.

Achtung: Die Datenbank enthält dann die abgespielte Aufzeichnung immer
wieder. Wer die Daten später auswertet, sollte wissen, welcher Zeitraum Demo
war.

### Auf einem Schüler- oder Lehrerrechner (ohne Docker)

Python 3.10 oder neuer genügt, das ganze Repository muss heruntergeladen sein
(der Server liest `UAExpertExport/`).

- **Windows:** `start.bat` doppelklicken
- **Linux/macOS:** `./start.sh`

Beide Skripte legen beim ersten Start eine virtuelle Umgebung `.venv` an und
installieren `asyncua`. Von Hand:

```bash
pip install -r requirements.txt
python server.py                     # echte Aufzeichnung
python server.py --modus simulation  # nachgebildeter Ablauf
python server.py --tempo 3           # dreimal so schnell
```

Weitere Optionen: `python server.py --help`.

### Läuft er?

```bash
python pruefen.py                          # Demo-Server auf diesem Rechner
python pruefen.py --rechner datenkrake.local
```

`pruefen.py` abonniert die Knoten aus `UAExpertExport/NodesAuswahl.txt` an
allen Stationen und gibt jede Wertänderung aus. Man sieht, wie das Werkstück
von Station zu Station wandert.

## Grenzen

- Strukturen der S7 (z. B. `MES_Zylinder`) sind hier Ordner. Ihre
  Einzelwerte darunter lassen sich lesen, die Struktur als Ganzes nicht.
- Symbole (`ns=3;i=...`) fehlen, Unterordner von Instanz-DBs sind
  zusammengefasst.
- Eine Aufzeichnung enthält nur die Knoten, die Node-RED damals gelesen hat,
  und nur Änderungen, die bei der zyklischen Abfrage (1 s) aufgefallen sind.
  Kurze Sensorimpulse fehlen deshalb auch in der Demo.
- Keine Verschlüsselung und keine Anmeldung (Security Policy `None`,
  anonym), wie an der Anlage im Unterricht. Der Demo-Server gehört nur ins
  Schulnetz.
