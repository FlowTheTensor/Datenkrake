# Objekterkennung · ein CNN findet Dinge im Kamerabild

Auf einem Band stehen Krake, Palette und Dose. Ein kleines neuronales Netz soll sagen, was wo steht. Die Lernsituation zeigt den Weg vom einzelnen Kernel über ein komplettes CNN bis zu FOMO und YOLO und endet mit der Frage, wie gut und wie schnell das Ganze ist.

Das Netz ist echt: Es wurde mit 7600 gezeichneten Szenen trainiert und rechnet live im Browser, sobald man etwas verschiebt. Eine Bibliothek braucht es dafür nicht.

Erstellt für den Unterricht an der Jakob-Preh-Schule ([bsnes.de](https://www.bsnes.de)) im Fach Konzepte der KI (KoKI). Vorher passt der Video-Teil der [Datenvorverarbeitung](https://flowthetensor.github.io/LS-Datenvorverarbeitung/#video).

**Live-Version:** [Hier direkt anschauen](https://flowthetensor.github.io/LS-Objekterkennung/)

---

## Die elf Themen

| Thema | Link | Was man macht | Kernaussage |
|---|---|---|---|
| **1 · Was und wo?** | `#aufgabe` | Band bestücken, vier Arten von Antworten vergleichen | je genauer die Antwort, desto mehr Arbeit beim Beschriften und Rechnen |
| **2 · Überblick** | `#ueberblick` | den ganzen Weg vom Kamerabild zur Antwort Station für Station gehen, immer mit Bild davor und danach | Faltung sucht Muster, ReLU lässt nur Treffer durch, Pooling macht klein |
| **3 · Faltung** | `#faltung` | Mittelwertfilter am Bild der Datenkrake Summand für Summand nachrechnen, andere Filterkerne wählen oder selbst eintragen | neun Pixel mal neun Zahlen, addieren, weiterrücken. Das Ergebnisbild eines Filters heißt Karte |
| **4 · Max-Pooling** | `#maxpooling` | die ganze Krake vorher und nachher vergleichen, Größe des Quadrats, Schrittweite und Maximum, Durchschnitt oder Minimum einstellen | von jedem Quadrat bleibt ein Pixel, starke Treffer überleben |
| **5 · ReLU** | `#relu` | Kantenfilter mit Minuszahlen, ReLU und Pooling verfolgen, Krake verschieben | nach dem Pooling stört ein kleines Verschieben weniger |
| **6 · CNN** | `#schichten` | in die Karten aller fünf Schichten schauen, auch vor dem Training | vorn Kanten und Farben, hinten ganze Dinge |
| **7 · Training** | `#lernen` | einem Mini-CNN live beim Lernen zusehen, Schritt für Schritt oder schnell, und daneben neue Bilder erkennen lassen | Training: mit Etikett, vorwärts und zurück, Gewichte ändern sich. Inferenz: ohne Etikett, nur vorwärts, Gewichte bleiben fest |
| **8 · Bekannte Netze** | `#netze` | LeNet, AlexNet, VGG, ResNet, MobileNet, EfficientNet vergleichen, nachsehen, was eine Karte ist | mehr Rechenarbeit heißt nicht automatisch besser |
| **9 · FOMO** | `#fomo` | Raster beobachten, Dinge eng zusammenstellen | Ort und Anzahl, aber keine Größe. Dicht beieinander wird verschmolzen |
| **10 · YOLO** | `#yolo` | doppelte Rahmen aussortieren, zwei Regler einstellen | jedes Feld schlägt einen Rahmen vor, NMS räumt auf |
| **11 · Wie gut?** | `#treffer` | Rahmen vergleichen, Kamerabild verschlechtern, Schwelle und Bandtempo ändern | Genauigkeit gegen Trefferquote, und jedes Bild pro Sekunde zählt |

In der Datenkrake gehören die Themen 1 bis 10 zur CRISP-DM-Phase Modeling, Thema 11 zur Evaluation.

## Zum Weiterschauen

Der [CNN Explainer](https://poloclub.github.io/cnn-explainer/) ist eine sehr gute Ergänzung. Dort sieht man Faltung, ReLU und Max-Pooling an einem Netz, das Fotos in zehn Arten einteilt (englisch, braucht Internet). Er ist in den Themen 3 und 6 verlinkt. Entwickelt wurde er an der Georgia Tech und der Oregon State University, siehe [Repo](https://github.com/poloclub/cnn-explainer) und [Veröffentlichung](https://arxiv.org/abs/2004.15004).

## Welches Modell für den Arduino UNO Q?

Edge Impulse bietet beides an: **FOMO** liefert nur Mittelpunkte, **YOLO-Pro** liefert Rahmen. Beides läuft auf dem UNO Q. Gemessen hat das Marcelo Rovai mit einer USB-Kamera im [Tutorial zur Objekterkennung auf dem UNO Q](https://github.com/Mjrovai/ARDUINO-UNO-Q):

| Modell | Eingabe | Bilder pro Sekunde |
|---|---|---|
| FOMO | 160 × 160 | etwa 10 (hier bremst die Kamera) |
| YOLO-Pro Nano | 320 × 320 | etwa 7,6 |
| YOLO-Pro Small | 320 × 320 | etwa 3,3 |
| YOLOX-Nano (vorinstalliert) | 416 × 416 | etwa 1,7 |

Mit der eigenen Kamera und dem eigenen Modell können andere Werte herauskommen, also am besten selbst messen.

## Bedienung

| Eingabe | Wirkung |
|---|---|
| Leertaste oder „Abspielen“ | Ablauf starten und anhalten |
| → | ein Schritt weiter |
| R oder „Von vorne“ | Thema zurücksetzen |
| Maus | Dinge auf dem Band verschieben, Karten, Felder und Netze anklicken |

## Ideen für den Unterricht

- **Thema 1:** Welche Antwort braucht man, um Paletten zu zählen? Welche, um sie mit einem Roboterarm zu greifen?
- **Thema 2:** Zum Einstieg durchspielen und nach Thema 6 noch einmal: Wer kann jetzt jede Station in einem Satz erklären?
- **Thema 3:** Eine Stelle erst selbst ausrechnen, dann mit „Diese Stelle vorrechnen“ prüfen. Danach einen eigenen Filterkern erfinden: Wer findet einen für schräge Kanten?
- **Thema 4:** Wie groß darf das Quadrat werden, bis man die Krake nicht mehr erkennt? Mit „Ergebnis in wahrer Größe zeigen“ sieht man, wie wenig dann übrig ist.
- **Thema 6:** Einen Filter suchen, der nur bei der Dose aufleuchtet. Was passiert, wenn man die Dose verdeckt?
- **Thema 7:** Vor dem Training zehn neue Bilder zeigen und mitzählen, wie oft das Netz richtig liegt. Nach 100 gelernten Bildern wiederholen. Danach klären: Was davon passiert bei Edge Impulse, was auf dem Arduino?
- **Thema 9 und 10:** Dieselbe enge Szene mit FOMO und mit YOLO auswerten. Wer zählt richtig?
- **Thema 11:** Ein übersehenes Teil kostet 100 Euro, ein Fehlalarm 5 Euro. Wo gehört die Schwelle hin?
- **Palettendetektor:** Wie schnell darf das Band laufen, damit die gestoppte Durchlaufzeit höchstens 0,2 s daneben liegt?

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css` | Seite und Gestaltung im Corporate Design der Schule |
| `basis.js`, `bausteine.js` | gemeinsame Grundlage der KI-Lernsituationen, Texte, Achsen |
| `themen.js` | die elf Themen |
| `krake.js`, `bild.js` | Bild der Datenkrake als Text, Rechnen mit Bildern |
| `szene.js` | zeichnet das Band mit Krake, Palette und Dose |
| `netz.js` | Faltung, Pooling, FOMO, YOLO, Doppelte aussortieren |
| `netz-daten.js` | die trainierten Gewichte mit 8 Bit je Zahl |
| `feld.js` | Szene zeigen, Dinge schieben, Netz rechnen lassen |
| `aufgabe.js`, `ueberblick.js`, `faltung.js`, `maxpooling.js`, `relu.js`, `schichten.js`, `lernen.js`, `netze.js`, `fomo.js`, `yolo.js`, `treffer.js` | je ein Thema |
| `ui.js`, `sketch.js` | Bedienelemente, Ablauf, Maus und Tastatur |

## Lokal starten

Ordner in VS Code öffnen und `index.html` mit Live Server starten. p5.js liegt bei; ohne Internet werden Systemschriften verwendet.

## Technische Hinweise

- Aufbau des Netzes: fünf Faltungen mit 3 × 3-Filtern (8, 16, 24, 32, 32 Karten), Max-Pooling nach den ersten drei. Ein FOMO-Kopf und ein YOLO-Kopf teilen sich dieses Netz.
- Der YOLO-Kopf ist vereinfacht: ein Raster und ein Rahmen je Feld. Echte YOLO-Netze sind viel größer und nutzen meist drei Raster.
- Das Mini-CNN in Thema 7 ist ein eigenes, viel kleineres Netz: 24 × 24 Pixel, 6 Filter, 189 Gewichte. Es lernt wirklich im Browser, Bild für Bild mit Lernrate 0,03. Üblich sind sonst kleine Stapel von Bildern.
- Beim Training des großen Netzes kamen auch graue Klötze vor, die das Netz ignorieren soll.
- Die Testbilder in Thema 11 kamen im Training nicht vor. Sie sind aber genauso gezeichnet, deshalb sind die Ergebnisse besser als mit echten Kamerabildern.
- Die Zahlen in Thema 8 (Gewichte, Rechenschritte, richtig erkannte Bilder auf ImageNet) stammen aus [torchvision](https://github.com/pytorch/vision), ausgewertet mit den Gewichten der ersten Veröffentlichung. LeNet-5 löste eine andere Aufgabe und steht deshalb nicht im Diagramm.

## Lizenz

[![CC BY 4.0](https://img.shields.io/badge/Lizenz-CC%20BY%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/deed.de)

**Objekterkennung** von **Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt**, steht unter der Lizenz [Creative Commons Namensnennung 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.de). Der vollständige Lizenztext steht in der Datei [`LICENSE`](LICENSE).

Du darfst das Material (Quellcode, Texte, Aufgaben und Grafiken) kopieren, weitergeben und verändern, auch kommerziell. Dafür musst du

- den Urheber nennen: *Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt*,
- auf die Lizenz verlinken: <https://creativecommons.org/licenses/by/4.0/deed.de>,
- angeben, ob du etwas verändert hast.

Vorschlag für die Namensnennung: *„Objekterkennung“ von Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt, CC BY 4.0, https://github.com/FlowTheTensor/LS-Objekterkennung*

**Ausgenommen** von dieser Lizenz sind:

| Bestandteil | Rechte |
|---|---|
| `libraries/p5.min.js` | [p5.js](https://p5js.org), GNU LGPL 2.1 |
| `assets/logo-jps.png`, `assets/logo-jps-hell.png` | Logo der Jakob-Preh-Schule – alle Rechte bei der Schule |
| Schriften Quicksand, Inter, JetBrains Mono | über Google Fonts eingebunden, SIL Open Font License 1.1 |
