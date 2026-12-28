<img align="right" src="../Images/krake_klein.png" alt="Datenkrake Logo" width="120">

# Arduino UNO Q: Audio-Anomalieerkenner

Der Ordner `AudioAnomalie/` enthält die App „KI-Datensammler Audio“ für den Arduino UNO Q. Sie nimmt
Geräusche auf, trainiert **direkt auf dem Board** Anomalieerkenner und hört danach live mit. Bedient wird
sie im Browser.

| Reiter | Was man dort macht |
| --- | --- |
| **1. Aufnahme** | Geräusche aufnehmen und beschriften, einzeln oder als Serie; Aufnahmen als ZIP sichern und importieren |
| **2. Training** | Vorverarbeitung und Verfahren wählen, trainieren und alle Modelle vergleichen (auch alle 35 Kombinationen) |
| **3. Anwenden** | ein Modell live laufen lassen, Schwelle einstellen, Verlauf und letzte Auffälligkeiten ansehen, Dateien prüfen |
| **Einstellungen** | Mikrofon auswählen |

Die LED-Matrix zeigt beim Anwenden einen Haken (normal) oder ein Kreuz (auffällig).

- **Vorverarbeitungen:** MFE, MFCC, Spectral, FFT, Zeitmerkmale
- **Verfahren:** GMM, K-Means, k-NN, Isolation Forest, One-Class-SVM, Autoencoder, PCA

Was dahintersteckt, erklären die Lernsimulationen zu
[Datenvorverarbeitung](../Raspberry/web/Lernsimulationen/datenvorverarbeitung/README.md) und
[Anomalieerkennung](../Raspberry/web/Lernsimulationen/anomalieerkennung/README.md).

## Das Board vorab kennenlernen

Der [digitale Zwilling des UNO Q](https://flowthetensor.github.io/ArduinoDigZwilling/#unoq) zeigt das Board in 3D: Pins und Bauteile
zum Anklicken, Bussysteme und ein Labor, in dem man Schaltungen steckt und programmiert. Er läuft im
Browser, braucht aber Internet. Eine Hardware ist dafür nicht nötig.

## Anschließen

Mikrofon oder Webcam hängen an einer USB-C-Dockingstation mit Power Delivery. Die Reihenfolge ist wichtig:
**zuerst** die Dockingstation an den Strom, **dann** das Mikrofon an die Dockingstation, **zuletzt** der
Arduino UNO Q.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `python/main.py` | Aufnahme, Live-Erkennung und Schnittstelle für die Weboberfläche |
| `python/merkmale.py` | die fünf Vorverarbeitungen |
| `python/verfahren.py` | die sieben Verfahren |
| `python/modell.py` | setzt Vorverarbeitung und Verfahren zu einem Modell zusammen |
| `python/requirements.txt` | scikit-learn, wird beim ersten Start installiert |
| `assets/` | Weboberfläche |
| `sketch/` | Programm für die LED-Matrix |

Aufnahmen und Modelle liegen auf dem Board in `data/`, Einstellungen in `config.json`. Beides kommt nicht
ins Git-Repo.

## Bilder aufnehmen für das Videoprojekt

Für die Objekterkennung gibt es eine eigene App: [Webcam Capture](https://github.com/FlowTheTensor/webcamcapture).
Sie zeigt das Bild der Webcam im Browser und nimmt einzelne Bilder oder Serien auf. In der App wählt man, ob die Bilder
als nummerierte JPG-Dateien auf dem Rechner landen oder mit dem API-Key direkt in das Projekt bei Edge Impulse gehen.
Zum Installieren liegt dort die Datei `WebcamCapture.ard`. Den Speicherordner kann man nur in Chrome oder Edge wählen, sonst landen die Bilder im Download-Ordner.

## Verbindung zur Datenkrake

Die App arbeitet zurzeit eigenständig und sendet **noch keine Daten per MQTT** an den Raspberry. Der Stack
auf dem Pi erwartet Messungen auf dem Topic `audio/spectrum`. Bis dahin liefert der n8n-Workflow 6
([Testsignal](../Raspberry/n8n/README.md)) simulierte Messungen.
