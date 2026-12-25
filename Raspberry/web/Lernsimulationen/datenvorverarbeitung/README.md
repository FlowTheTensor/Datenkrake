# Datenvorverarbeitung · vom Schall zu Zahlen, mit denen eine KI lernen kann

Eine Sekunde Motorgeräusch sind 16.000 Messwerte. Damit kann kein Verfahren direkt etwas anfangen. Erst die Vorverarbeitung macht daraus wenige aussagekräftige Zahlen, die **Merkmale**. Diese Lernsituation geht den Weg Schritt für Schritt und zum Anhören. Es sind dieselben fünf Wege wie im Audio-Anomalieerkenner auf dem Arduino UNO Q ([Datenkrake](https://github.com/FlowTheTensor/Datenkrake/tree/main/ArduinoUnoQ/AudioAnomalie)).

Erstellt für den Unterricht an der Jakob-Preh-Schule ([bsnes.de](https://www.bsnes.de)) im Fach Konzepte der KI (KoKI).

**Live-Version:** [Hier direkt anschauen](https://flowthetensor.github.io/LS-Datenvorverarbeitung/)

---

## Die sieben Themen

| Thema | Was man macht | Kernaussage |
|---|---|---|
| **1 · Abtasten** | Ton und Abtastrate einstellen, beide Töne anhören | Abtastrate mehr als doppelt so hoch wie der höchste Ton, sonst entsteht ein falscher Ton (Alias) |
| **2 · Fenster** | Fenster ziehen, Länge und Schritt ändern | kurze Fenster zeigen das Wann, lange die Tonhöhe |
| **3 · FFT** | Gemisch mit Testtönen malnehmen und Flächen zusammenzählen | ein Testton liefert nur dann etwas, wenn er im Gemisch steckt |
| **4 · Mel-Bänder** | Filter für Filter durchgehen, Anzahl ändern | tiefe Töne fein, hohe grob zusammenfassen |
| **5 · MFCC** | die Mel-Kurve aus Wellenmustern nachbauen | 13 Zahlen beschreiben die grobe Form |
| **6 · Zeitmerkmale** | Unwucht, Klopfen und Pfeifen zumischen | jeder Fehler verändert andere Kennzahlen |
| **7 · Vergleichbar machen** | in drei Schritten standardisieren, fünf Wege vergleichen | erst auf gemeinsamer Skala zählt jedes Merkmal gleich viel |

## Die fünf Wege

| Weg | Merkmale | Inhalt |
|---|---|---|
| MFE | 80 | 40 Mel-Bänder in dB, je Mittelwert und Schwankung über 99 Fenster |
| MFCC | 26 | 13 Muster der Mel-Kurve, je Mittelwert und Schwankung |
| Spectral | 41 | Lautstärke, Schiefe, Wölbung, 32 Bänder, die 3 stärksten Töne |
| FFT-Spektrum | 64 | 64 gleich breite Bänder in dB |
| Zeitmerkmale | 6 | Lautstärke, Spitzenwert, Crest-Faktor, Nulldurchgänge, Schiefe, Wölbung |

Wichtige Formeln:

- Mel = 2595 · log10(1 + f / 700)
- Crest-Faktor = Spitzenwert / Effektivwert
- z = (Messwert − Mittelwert) / Streuung, Mittelwert und Streuung stammen nur aus dem Normalbetrieb

## Bedienung

| Aktion | Wirkung |
|---|---|
| **Leertaste** | abspielen / anhalten |
| **R** | von vorne |
| **→** | ein Schritt weiter |
| Ziehen oder Klicken | Fenster, Testton, Filter, Zeitpunkt oder Merkmal wählen |
| ♪ Anhören | drei Sekunden des gewählten Geräuschs |
| Mond / Sonne | dunkles oder helles Farbschema, gilt für alle Lernsituationen |

Die Unwucht brummt mit 50 Hz. Kleine Laptop-Lautsprecher geben das kaum wieder, mit Kopfhörern ist es gut zu hören.

## Ideen für den Unterricht

- **Falscher Ton:** Mit welcher Abtastrate wird aus 1.500 Hz ein Ton von 500 Hz? Erst rechnen, dann anhören.
- **Kompromiss:** Eine Fensterlänge suchen, bei der man das Klopfen und den 3.000-Hz-Ton gut erkennt.
- **FFT von Hand:** Zwei Wellen auf Karopapier zeichnen, punktweise malnehmen, Kästchen über und unter der Nulllinie zählen.
- **Detektiv:** Eine Gruppe mischt in Thema 6 einen Fehler, die andere sieht nur die sechs Zahlen und nennt den Fehler.
- **Welcher Weg für welchen Fehler?** Mit der Tabelle in Thema 7 begründen, wann sechs Zahlen reichen.
- **An der echten Anlage:** Eigene Aufnahmen im Audio-Anomalieerkenner mit verschiedenen Vorverarbeitungen trainieren und vergleichen.
- **Weiter geht es** mit der [Anomalieerkennung](https://flowthetensor.github.io/LS-Anomalieerkennung/): Dort werden aus Merkmalen Entscheidungen.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css` | Seite und Gestaltung im Corporate Design der Schule |
| `basis.js`, `bausteine.js` | gemeinsame Grundlage der KI-Lernsituationen, Texte, Achsen |
| `themen.js` | die sieben Themen |
| `mathe.js` | Geräusche und alle fünf Wege, ohne p5 |
| `klang.js` | Anhören, Wellenform und Klangbild |
| `abtasten.js`, `fenster.js`, `fourier.js`, `mel.js`, `mfcc.js`, `zeitwerte.js`, `vergleich.js` | je ein Thema |
| `ui.js`, `sketch.js` | Bedienelemente, Ablauf, Maus und Tastatur |

Eigene Geräusche: Eintrag in `GERAEUSCHE` und die passenden Töne in `erzeugeGeraeusch` in `mathe.js` ergänzen.

## Lokal starten

Ordner in VS Code öffnen und `index.html` mit Live Server starten. p5.js liegt bei; ohne Internet werden Systemschriften verwendet.

## Technische Hinweise

- Alle Geräusche sind künstlich erzeugt und bei jedem Start gleich.
- Die Merkmale aller fünf Wege stimmen mit `merkmale.py` der App überein (bei 16.000 Hz und 40 Filtern).
- In Thema 3 passen alle Testtöne mit ganzen Schwingungen ins Fenster und starten mit dem Gemisch gleichzeitig. Bei echten Aufnahmen ist das nicht so, deshalb prüft die FFT auch verschobene Testtöne und arbeitet mit weichen Fensterrändern.
- In Thema 6 ist die Höhe der Balken logarithmisch, sonst wären seltene große Ausschläge unsichtbar.

## Lizenz

[![CC BY 4.0](https://img.shields.io/badge/Lizenz-CC%20BY%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/deed.de)

**Datenvorverarbeitung** von **Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt**, steht unter der Lizenz [Creative Commons Namensnennung 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.de). Der vollständige Lizenztext steht in der Datei [`LICENSE`](LICENSE).

Du darfst das Material (Quellcode, Texte, Aufgaben und Grafiken) kopieren, weitergeben und verändern, auch kommerziell. Dafür musst du

- den Urheber nennen: *Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt*,
- auf die Lizenz verlinken: <https://creativecommons.org/licenses/by/4.0/deed.de>,
- angeben, ob du etwas verändert hast.

Vorschlag für die Namensnennung: *„Datenvorverarbeitung“ von Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt, CC BY 4.0, https://github.com/FlowTheTensor/LS-Datenvorverarbeitung*

**Ausgenommen** von dieser Lizenz sind:

| Bestandteil | Rechte |
|---|---|
| `libraries/p5.min.js` | [p5.js](https://p5js.org), GNU LGPL 2.1 |
| `assets/logo-jps.png`, `assets/logo-jps-hell.png` | Logo der Jakob-Preh-Schule – alle Rechte bei der Schule |
| Schriften Quicksand, Inter, JetBrains Mono | über Google Fonts eingebunden, SIL Open Font License 1.1 |
