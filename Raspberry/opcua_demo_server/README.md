<img align="right" src="../../Images/krake_klein.jpg" alt="Datenkrake Logo" width="120">

# OPC-UA-Demo-Server

Ein OPC-UA-Server für den Unterricht, der ohne echte SPS läuft. Er startet
mit einem Befehl und bietet zwei Dinge an:

| Port | Was | Für wen |
| --- | --- | --- |
| `4840` | **Lernserver**: wenige, gut benannte Variablen (Tank, Förderband, Umgebung) und die Steuerung der Simulation | Einstieg: erste Verbindung, Lesen, Schreiben, Abonnieren |
| `4841` bis `4850` | **Nachbildung der Modellanlage**: je Station eine eigene SPS mit denselben Node-IDs wie die echte Anlage, Werte ändern sich wie im echten Betrieb | Projektarbeit: Node-RED-Flows, MQTT, Datenbank, digitaler Zwilling |

Alles, was gegen den Demo-Server gebaut wird, läuft später unverändert an
der echten Anlage. Es ändert sich nur der Endpoint.

## Starten

### Auf dem Raspberry (Docker)

Der Demo-Server gehört zum Stack und startet mit `setup_iot_stack.sh`
automatisch mit. Einzeln neu bauen und starten:

```bash
cd Raspberry/compose
sudo docker compose up -d --build opcua_demo_server
sudo docker logs opcua-demo-server
```

Die Stationen werden beim Start aus den UAExpert-Exporten in
[`UAExpertExport/`](../../UAExpertExport) gebaut, die docker-compose
schreibgeschützt in den Container einhängt.

### Auf einem Schüler- oder Lehrerrechner (ohne Docker)

Python 3.10 oder neuer genügt, das ganze Repository muss heruntergeladen sein
(der Server liest `UAExpertExport/`).

- **Windows:** `start.bat` doppelklicken
- **Linux/macOS:** `./start.sh`

Beide Skripte legen beim ersten Start eine virtuelle Umgebung `.venv` an und
installieren `asyncua`. Von Hand geht es so:

```bash
pip install -r requirements.txt
python server.py
```

Der Server ist dann unter `opc.tcp://localhost:4840/freeopcua/server/`
erreichbar. Nützliche Optionen (`python server.py --help`):

| Option | Bedeutung |
| --- | --- |
| `--tempo 3` | Modellanlage läuft dreimal so schnell |
| `--stoerungen 0` | keine zufälligen Störungen (Standard `0.01` je Station und Werkstück) |
| `--nur-lernserver` | nur Port 4840, ohne Modellanlage |
| `--port 5840` | anderer Grundport, die Stationen liegen dann auf 5841 bis 5850 |

Im Docker-Container stellen die Umgebungsvariablen `SIM_TEMPO` und
`SIM_STOERUNGEN` in `docker-compose.yml` dasselbe ein.

### Läuft er?

```bash
python pruefen.py                          # Demo-Server auf diesem Rechner
python pruefen.py --rechner datenkrake.local
```

`pruefen.py` verbindet sich mit allen Ports, abonniert die Knoten aus
`UAExpertExport/NodesAuswahl.txt` und gibt jede Wertänderung aus. Dabei sieht
man gut, wie ein Werkstück von Station zu Station wandert.

## Lernserver (Port 4840)

Endpoint: `opc.tcp://<rechner>:4840/freeopcua/server/`, alle Node-IDs in
Namespace 2. `<rechner>` ist `localhost`, `datenkrake.local` oder im
Docker-Netz `opcua-demo-server`.

| Node-ID | Typ | Schreibbar | Bedeutung |
| --- | --- | :---: | --- |
| `ns=2;s=Station1.Zykluszeit` | Double | | um 8 s, gelegentlich Ausreißer nach oben (wie der bisherige Demo-Server) |
| `ns=2;s=Tank.Fuellstand` | Double | | Füllstand in % |
| `ns=2;s=Tank.Temperatur` | Double | | Wassertemperatur in °C |
| `ns=2;s=Tank.Pumpe` | Boolean | ✓ | Zulaufpumpe |
| `ns=2;s=Tank.Heizung` | Boolean | ✓ | Heizung |
| `ns=2;s=Tank.Automatik` | Boolean | ✓ | `true`: Tank regelt sich selbst. `false`: Pumpe und Heizung selbst schalten |
| `ns=2;s=Tank.SollTemperatur` | Double | ✓ | Solltemperatur für die Automatik (Standard 45 °C) |
| `ns=2;s=Foerderband.Laeuft` | Boolean | | Band läuft |
| `ns=2;s=Foerderband.Geschwindigkeit` | Double | | Istgeschwindigkeit in m/s |
| `ns=2;s=Foerderband.SollGeschwindigkeit` | Double | ✓ | Sollgeschwindigkeit 0 bis 1 m/s |
| `ns=2;s=Foerderband.Teilezaehler` | UInt32 | | Teile seit Start |
| `ns=2;s=Foerderband.Teilegewicht` | Double | | Gewicht des letzten Teils in g, um 250 g mit seltenen Ausreißern |
| `ns=2;s=Umgebung.Raumtemperatur` | Double | | °C |
| `ns=2;s=Umgebung.Luftfeuchte` | Double | | % |
| `ns=2;s=Simulation.Pause` | Boolean | ✓ | hält Modellanlage, Tank und Band an |
| `ns=2;s=Simulation.Tempo` | Double | ✓ | Zeitraffer der Modellanlage, 0.1 bis 10 |
| `ns=2;s=Simulation.StoerungAusloesen` | UInt16 | ✓ | Stationsnummer 2 bis 9 eintragen: dort gibt es beim nächsten Werkstück eine Störung. Springt danach auf 0 zurück |
| `ns=2;s=Simulation.AktuellerAuftrag` | UInt32 | | Auftragsnummer der Modellanlage |
| `ns=2;s=Simulation.Status` | String | | was die Modellanlage gerade tut, z. B. `Auftrag 12: Presse` |

Jede Variable hat eine Beschreibung, die in UAExpert oder im Browse-Modus von
Node-RED angezeigt wird.

## Nachbildung der Modellanlage (Ports 4841 bis 4850)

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

Faustregel: **Port = 4840 + letzte Stelle der IP-Adresse.**

Jede Station hat alle Knoten aus ihrem UAExpert-Export (150 bis 900
Variablen) mit denselben Node-IDs in Namespace 3, also z. B.
`ns=3;s="sBandSensorLinks"`, `ns=3;s="+AL-MA1.Rechtslauf"` oder
`ns=3;s="dbMESStation"."Fehler"."Code"`. Die Signaldokumentation in
[`UAExpertExport/README.md`](../../UAExpertExport/README.md) gilt deshalb
auch für die Demo.

### Was simuliert wird

Ein Auftrag nach dem anderen läuft durch den Hauptkreis, so wie ihn der
digitale Zwilling zeigt:

Palettenlager1 → Rohlager Dosen → Abfüllen → Transfersystem Roboter →
Qualität Kamera → Handling Saugarm → Presse → Palettenlager2

| Was | Wo | Knoten |
| --- | --- | --- |
| Auftrag startet und endet | Leitstand | `"dbHMI"."uiSeriennummer"` > 0 während der Produktion, danach 0; `"dbMESLeitstand"."Auftragsnummer"`, `."Farbe"`, `."MengeInhalt1"` bis `3` |
| Werkstück fährt ein | jede Station | `"+AL-MA1.Rechtslauf"` = true, dann `"sBandSensorLinks"` und `"+AL-BG1_Bandsensor_Links"` = true |
| Werkstück fährt aus | jede Station | `"sBandSensorRechts"` und `"+AL-BG2_Bandsensor_Rechts"` kurz true |
| Zustand und Zähler | jede Station | `"dbMESStation"."Zustand"` (2 = wartet, 3 = arbeitet, 4 = Störung), `."Arbeitsgang"`, `."MengeProduziert"`, `."MengeAusschuss"`, `."GeschwindigkeitReal"` |
| Störung | zufällig oder per `Simulation.StoerungAusloesen` | `"sStillstand"` = true, `"dbMESStation"."Fehler"."Code"` und `."Bezeichnung"`, Station steht 10 bis 20 s |
| Ausschuss | Qualität Kamera, ca. 8 % | Leitstand `"dbTransferV2"."xHMIProduktFehlerhaft"` bzw. `."xHMIProduktOK"` |
| Lagerbestände | Paletten- und Rohlager, Abfüllen | `"dbMESStation"."Füllstand1"`, Analogwerte `"+AM-BL1_Füllstand"`, Kugelvorrat `"dbHMI"."uiHMIKugelnBlau"` usw. |
| Induktivsensor | Presse | `"+AN-BL1_AnalogInduktiv"`: 32767 ohne Werkstück, um 9000 mit Werkstück |
| Verschleiß | Presse | der Pressvorgang dauert von Auftrag zu Auftrag etwas länger, bis eine Störung „Wartung Presse“ (Code 110) ihn zurücksetzt |

Ein Auftrag dauert bei Tempo 1 knapp eine Minute.

### Node-RED auf die Demo umschalten

Die mitgelieferten Flows lesen die Knoten aus `NodesAuswahl.txt` von den
echten SPS-Adressen. Ein Befehl stellt alle zehn Endpoints auf den
Demo-Server um, und wieder zurück:

```bash
sudo python3 Raspberry/nodered/demo_modus.py an --neustart    # Demo
sudo python3 Raspberry/nodered/demo_modus.py aus --neustart   # echte Anlage
python3 Raspberry/nodered/demo_modus.py status
```

Node-IDs, Stationsnamen und MQTT-Topics bleiben gleich. Deshalb landen die
Demo-Werte wie echte Messwerte in MariaDB (`plc_telemetry`), InfluxDB und
Grafana, und der digitale Zwilling unter
`http://datenkrake.local/anlage-zwilling.html` spielt die simulierten
Aufträge ab. Vor jeder Umstellung legt das Skript eine Sicherung
`flows.json.vor-demo-modus-<Zeit>` an.

Achtung: Im Demo-Modus sind die Messwerte in der Datenbank simuliert. Wer die
Daten später für Auswertungen oder ML-Training nutzt, sollte wissen, welcher
Zeitraum Demo war.

## Ideen für den Unterricht

- **Erste Verbindung:** Mit UAExpert oder Node-RED den Lernserver browsen und
  die Tabelle oben selbst herausfinden: Welche Variablen gibt es, welchen
  Typ haben sie, welche sind schreibbar?
- **Lesen, Abonnieren, Schreiben:** `Foerderband.SollGeschwindigkeit` ändern
  und beobachten, wie `Geschwindigkeit` und `Teilezaehler` reagieren.
- **Regler bauen:** `Tank.Automatik` auf `false` setzen und in Node-RED einen
  Zweipunktregler für Füllstand und Temperatur bauen.
- **Ausreißer erkennen:** `Teilegewicht` oder `Station1.Zykluszeit` per MQTT in
  die Datenbank schreiben und Ausreißer finden.
- **Stationsflow:** Jedes Team baut für seine Station einen Flow gegen den
  Demo-Port und schaltet später auf die echte SPS um.
- **Störung suchen:** Die Lehrkraft löst über `Simulation.StoerungAusloesen`
  eine Störung aus, die Teams finden in den Daten, wo und welche.
- **Predictive Maintenance:** Die Durchlaufzeit an der Presse über viele
  Aufträge auswerten und die nächste Wartung vorhersagen.

## Grenzen

- Strukturen der S7 (z. B. `MES_Zylinder`) sind hier Ordner. Ihre
  Einzelwerte darunter lassen sich normal lesen, die Struktur als Ganzes
  nicht.
- Symbole (`ns=3;i=...`) fehlen, Unterordner von Instanz-DBs sind
  zusammengefasst.
- Simuliert wird nur ein Teil der Signale (siehe Tabelle). Die übrigen
  Knoten behalten den Wert aus dem Export.
- Die Stationen sind schreibgeschützt. Schreiben üben die Schüler am
  Lernserver.
- Keine Verschlüsselung und keine Anmeldung (Security Policy `None`,
  anonym). Der Demo-Server gehört deshalb nur ins Schulnetz.
