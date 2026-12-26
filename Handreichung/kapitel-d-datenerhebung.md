# Kapitel D · Datenerhebung und Kommunikation

[← Übersicht](README.md)

## Worum es geht

Hier entstehen die Rohdaten. Es gibt zwei Quellen: Der **Arduino UNO Q**
zerlegt den Klang der Anlage in ein Frequenzspektrum. Die **SPS-Stationen**
liefern Signale wie Motorlauf und Bandsensoren, die Node-RED per OPC-UA abfragt.
Der **digitale Zwilling** macht die SPS-Daten sichtbar, indem er aufgezeichnete
Produktionen auf dem Anlagenschema abspielt.

Zwei Protokolle, zwei Welten: **OPC-UA** ist der Industriestandard, mit dem die
SPS ihre Daten strukturiert als Baum von Knoten anbietet. **MQTT** ist ein
schlankes Publish/Subscribe-Protokoll aus der IoT-Welt. **Node-RED** übersetzt
zwischen beiden. Es fragt die SPS ab, filtert, verpackt die Werte als JSON und
veröffentlicht sie unter `plc/<station>/<tag>` beim MQTT-Broker Mosquitto.

## Lernziele

Die Schülerinnen und Schüler können …

- die beiden Datenquellen der Datenkrake und ihre Messgrößen beschreiben,
- aus dem Zwilling den Ablauf einer Station ablesen (Motor, Bandsensoren),
- die Akustik-Kennwerte `peak_freq`, `peak_db` und das Label erklären,
- begründen, warum die Qualität der Datenerhebung die Grenze für alle späteren Auswertungen setzt,
- OPC-UA und MQTT nach Zweck und Arbeitsweise unterscheiden (Client/Server mit Abfrage vs. Publish/Subscribe über einen Broker),
- einen OPC-UA-Knoten über Endpoint und NodeId adressieren,
- den Weg eines Werts durch einen Node-RED-Flow beschreiben (Abfrage, Änderungsfilter, JSON, MQTT),
- den Aufbau eines MQTT-Topics erklären und Wildcards (`#`) verwenden,
- begründen, warum bei zyklischer Abfrage kurze Impulse verloren gehen können.

## Voraussetzungen

**Teil 1, Daten erheben:** Ausbaustufe 0 für den Zwilling mit der Demo-Aufzeichnung. Eigene Akustikdaten ab
Stufe 2, eigene SPS-Daten ab Stufe 3.

**Teil 2, Daten übertragen:** Ausbaustufe 1: Node-RED, Mosquitto und der OPC-UA-Demo-Server genügen für die
Mechanik. Für echte Signale Ausbaustufe 3. UAExpert ist hilfreich, aber nicht
zwingend.

## Zeitbedarf und Ablauf

4–5 DS, gut in zwei Teile zu trennen.

**Teil 1: Daten erheben (2 DS)**

| Phase | Dauer | Inhalt |
| --- | --- | --- |
| Einstieg | 15 min | Zwilling gemeinsam abspielen: Was passiert an der Anlage? |
| SPS-Signale | 45 min | Aufgabe „Welche Signale gibt es?“ für die eigene Station |
| Akustik | 45 min | Arduino-Weboberfläche zeigen, Messung mit Label aufnehmen, Kennwerte erklären |
| Vertiefung | 30 min | „Reise eines Messwerts“, Halt 1–3 |
| Sicherung | 15 min | erste Hälfte der Quizfragen zu Kapitel D |

**Teil 2: Daten übertragen (2–3 DS)**

| Phase | Dauer | Inhalt |
| --- | --- | --- |
| Einstieg | 15 min | Kapitel D ab „Wie kommen die Werte vom Sensor in die Datenbank?“ lesen: Warum zwei Protokolle? |
| OPC-UA | 45 min | Signaldokumentation bzw. UAExpert: Endpoint und NodeId der eigenen Station finden |
| Node-RED | 45 min | Produktiven Flow gemeinsam lesen (nur ansehen!), danach im eigenen Stations-Tab arbeiten |
| MQTT | 30 min | Topics und Wildcards, Werte im Debug-Fenster oder mit einem MQTT-Client mitlesen |
| Vertiefung | 30 min | „Reise eines Messwerts“, Halt 3–5: verlorene Impulse |
| Sicherung | 15 min | restliche Quizfragen zu Kapitel D |

## Aufgaben und Musterlösungen

### Die Anlage in Bewegung sehen

> Öffnet den digitalen Zwilling und spielt eine Produktion ab. Beobachtet, in welcher Reihenfolge die Stationen arbeiten.

**Erwartung:** Die Schüler beschreiben den **Materialfluss** über die Stationen.
Laut Anlagenschema verläuft er vom Palettenlager bis zum Abfüllen, mit den
Transfersystemen dazwischen und dem Ast zum Hochregallager. Die genaue
Reihenfolge ergibt sich aus der Aufzeichnung. Am besten spielt man die
Produktion vorher einmal selbst ab und notiert sie als Lösung.

Gute Antworten bemerken außerdem, dass **mehrere Stationen gleichzeitig aktiv**
sein können und dass einzelne Signale scheinbar fehlen (siehe „Typische
Schwierigkeiten“).

### Welche Signale gibt es?

> Notiert für eure Station, welche Signale (Motor, Bandsensoren) wann aktiv werden.

**Musterlösung (Muster, je Station anzupassen):** Pro Transfersystem-Abschnitt
gibt es vier Signale:

| Signal | Tag (Beispiel) | Bedeutung |
| --- | --- | --- |
| Motor Rechtslauf | `AL_MA1_Rechtslauf` | Band fördert nach rechts |
| Motor Linkslauf | `AL_MA1_Linkslauf` | Band fördert nach links |
| Bandsensor links | `AL_BG1_…` bzw. `sBandSensorLinks` | Werkstückträger steht am linken Ende |
| Bandsensor rechts | `AL_BG2_Bandsensor_Rechts` bzw. `sBandSensorRechts` | Werkstückträger steht am rechten Ende |

Die Namen der Bandsensoren unterscheiden sich je nach Station. Ein schöner
Anlass für die Frage, warum einheitliche Benennung in der Automatisierung wichtig ist.

Typischer Ablauf: Der Motor läuft an, der Werkstückträger fährt los, der
Bandsensor an der Zielseite meldet ihn, und der Motor stoppt. Rechts- und
Linkslauf sind nie gleichzeitig aktiv.

Die genauen Tags der eigenen Station stehen in
[`UAExpertExport/stationen/`](../UAExpertExport/stationen) bzw. in der
OPC-UA-Signaldokumentation der Hauptseite.

### Was wird eigentlich gemessen?

> Was bedeuten peak_freq, peak_db und das Label gut/schlecht?

**Musterlösung:**

- **`peak_freq`** ist die Frequenz in Hz, die im aktuellen Klang am lautesten
  ist, also der „Hauptton“.
- **`peak_db`** ist der Pegel dieser Frequenz in dB. Die Werte sind negativ,
  weil sie relativ zum größtmöglichen Pegel angegeben werden: 0 dB wäre das
  Maximum, je negativer, desto leiser.
- Das **Label** `gut`/`schlecht` setzt **ein Mensch** in der Weboberfläche des
  Arduino, bevor er aufnimmt. Es ist die „richtige Antwort“, aus der ein Modell
  später lernt.

Zusätzlich wird das komplette **Spektrum** mit 641 Werten von 0 bis 5000 Hz
gespeichert.

**Stufe 4:** Die Schüler erkennen, dass das Label nur so gut ist wie die Person,
die es setzt. Falsch gelabelte Aufnahmen bringen dem Modell das Falsche bei.

### OPC-UA, die Adresse eines Werts

> Sucht für eure Station den Endpoint und die NodeId eines Bandsensors heraus.

**Musterlösung für Station Abfüllen:**

- Endpoint: `opc.tcp://192.168.36.4:4840`
- NodeId: `ns=3;s="+AL-BG2_Bandsensor_Rechts"`
- Datentyp: `Boolean`

Die Endpoints der Stationen:

| Station | Endpoint |
| --- | --- |
| Leitstand | 192.168.36.1:4840 |
| Palettenlager 1 | 192.168.36.2:4840 |
| Rohlager Dosen | 192.168.36.3:4840 |
| Abfüllen | 192.168.36.4:4840 |
| Qualität Kamera | 192.168.36.5:4840 |
| Handling Saugarm | 192.168.36.6:4840 |
| Presse | 192.168.36.7:4840 |
| Palettenlager 2 | 192.168.36.8:4840 |
| Transfersystem Roboter | 192.168.36.9:4840 |

Die NodeIds der übrigen Stationen stehen in
[`UAExpertExport/stationen/`](../UAExpertExport/stationen). Erklären sollten die
Schüler die Bestandteile: `ns=3` ist der Namensraum, `s=` heißt, dass der Knoten
über einen Text (String) adressiert wird.

### Wo gehen Impulse verloren?

> Erklärt, warum ein kurzer Sensorimpuls fehlen kann, und was ein Zähler in der SPS daran ändert.

**Musterlösung:**

- Node-RED **fragt** den Wert nur **einmal pro Sekunde** ab (Read). Bei vielen
  Knoten begrenzt eine Drossel auf 20 Anfragen pro Sekunde, dann wird jeder
  Knoten sogar seltener gelesen.
- Ein Bandsensor-Impuls dauert nur so lange, wie der Magnet unter dem Sensor
  ist. Fällt er **zwischen zwei Abfragen**, sieht Node-RED ihn nie.
- Ein **Flankenzähler in der SPS** zählt bei jeder steigenden Flanke hoch. Die SPS
  sieht jeden Impuls, weil sie im Millisekundentakt arbeitet. Node-RED liest dann
  den **Zählerstand**. Auch bei langsamer Abfrage fehlt nichts, man sieht nur
  später, dass der Zähler gestiegen ist.

**Stufe 4:** zusätzlich die Alternative „Subscribe statt Read“ nennen, bei der
der OPC-UA-Server Änderungen selbst meldet, und ihre Grenzen: Auch der Server
tastet nur in einem bestimmten Intervall ab.

### MQTT, senden ohne den Empfänger zu kennen

> Erklärt Publish/Subscribe mit eigenen Worten. Wie heißt das Topic, unter dem der Bandsensor eurer Station gesendet wird?

**Musterlösung:**

- Bei **Publish/Subscribe** schickt der Sender seine Nachricht unter einem
  Thema (Topic) an einen **Broker**. Wer sich für das Thema interessiert,
  **abonniert** es beim Broker. Sender und Empfänger kennen sich nicht, und es
  kann beliebig viele Empfänger geben. Ein Vergleich: Radiosender und Radiohörer.
- Topic des Bandsensors bei Abfüllen:
  - Produktion: `plc/abf_llen/AL_BG2_Bandsensor_Rechts`
  - Stationsteam: `team/abf_llen/AL_BG2_Bandsensor_Rechts`
- Aufbau: `plc/<Station>/<Tag>`. Der Stationsname wird kleingeschrieben, und
  alles außer a–z und 0–9 wird durch `_` ersetzt. Aus „Abfüllen“ wird so
  `abf_llen`. Der Tag entsteht aus der NodeId.

**Stufe 4:** die Wildcard erklären. Der Subscriber abonniert `plc/#` und
bekommt damit alle Stationen.

## Typische Schwierigkeiten

- **Im Zwilling fehlen Impulse.** Ein Bandsensor-Impuls ist sehr kurz. Node-RED
  fragt nur einmal pro Sekunde ab und bei vielen Knoten wegen der Drossel sogar
  seltener. Kürzere Impulse werden dann nie gesehen. Das ist kein Fehler im
  Zwilling, sondern eine echte Grenze der Datenerhebung und ein gutes Thema für
  ein Issue. Die robuste Lösung ist ein Flankenzähler in der SPS.
- **Falsche Zeitstempel.** Einige SPS haben eine falsch gestellte Uhr. Deshalb
  setzt Node-RED den Zeitstempel selbst.
- **Die Akustik nimmt nichts auf.** Bei der Dockingstation auf die Reihenfolge
  achten: erst Strom, dann Webcam, zuletzt Arduino. Und die Aufnahme muss in der
  Weboberfläche gestartet sein, sonst sendet der Arduino nichts.
- **Störgeräusche.** Gespräche oder Türen neben dem Mikrofon landen ebenfalls
  in den Daten. Darüber lohnt es sich vor dem Aufnehmen zu sprechen.
- **„Es kommt nichts an.“** Der Änderungsfilter lässt nur **Änderungen** durch.
  Steht ein Sensor still, kommt minutenlang keine Nachricht. Das ist kein Fehler.
- **Umlaute im Topic.** `abf_llen` sieht wie ein Tippfehler aus, ist aber das
  Ergebnis der Ersetzungsregel.
- **Im produktiven Tab arbeiten.** Schüler arbeiten nur in ihrem Stations-Tab.
  Der produktive Tab liefert die Daten für Zwilling und Datenbank.
- **Deploy-Konflikte.** Arbeiten mehrere Teams gleichzeitig, meldet Node-RED
  beim Deploy geänderte Flows. Dann zusammenführen, nicht überschreiben.
- **Abfrageintervall verkürzen.** Das klingt nach einer einfachen Lösung für
  verlorene Impulse, erhöht aber die Last auf allen SPS. Nur nach Absprache.
- **OPC-UA und MQTT gleichsetzen.** Beides „überträgt Daten“, aber OPC-UA
  beschreibt auch, *was* ein Wert ist (Datentyp, Struktur). MQTT transportiert
  nur Nachrichten.

## Bewertung

Woran man Verständnis erkennt:

- Stufe 2: Signale und Kennwerte werden richtig benannt.
- Stufe 3: Der Ablauf einer Station wird aus dem Zwilling korrekt beschrieben.
- Stufe 4: Lücken in den Daten werden bemerkt und auf die Abfragerate zurückgeführt.
- Stufe 2: Endpoint, NodeId und Topic der eigenen Station werden gefunden.
- Stufe 3: Der Weg durch den Flow wird in der richtigen Reihenfolge erklärt, einschließlich Änderungsfilter.
- Stufe 4: Verlorene Impulse werden auf die Abfragerate zurückgeführt, und es wird eine Lösung mit ihren Grenzen vorgeschlagen.

Gute Anknüpfung für Kapitel A: Die Startbacklog-Issues 1–3 in der
[Forgejo-README](../Raspberry/forgejo/README.md#startbacklog-opc-ua-daten-verlässlich-abfragen)
greifen genau dieses Problem auf.

## Material im Repo

- [`ArduinoUnoQ/`](../ArduinoUnoQ): Audio-Erfassung, FFT, Weboberfläche
- [`UAExpertExport/`](../UAExpertExport): OPC-UA-Knoten aller Stationen
- [`Raspberry/web/anlage-zwilling.html`](../Raspberry/web/anlage-zwilling.html): digitaler Zwilling
- [`Raspberry/nodered/`](../Raspberry/nodered): Flows, Stations-Tabs, Flow-Verlauf
- [`Raspberry/opcua_demo_server/`](../Raspberry/opcua_demo_server): Unterricht ohne Anlagenverbindung: die zehn SPSen mit echten Node-IDs auf den Ports 4841 bis 4850, Werte aus echten Aufzeichnungen
- [`Raspberry/mosquitto/`](../Raspberry/mosquitto): Broker-Konfiguration
- „Reise eines Messwerts“, Halte 2–5
- Quiz Kapitel D auf der Hauptseite
