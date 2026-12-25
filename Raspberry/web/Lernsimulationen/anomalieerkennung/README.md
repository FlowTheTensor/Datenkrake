# Anomalieerkennung · lernen, was normal ist, und den Rest melden

Eine Anlage läuft fast immer fehlerfrei. Aufnahmen von echten Schäden sind selten, und niemand kennt alle Fehler im Voraus. Deshalb lernt die Anomalieerkennung nur, wie der **Normalbetrieb** klingt, und meldet alles, was davon abweicht. Diese Lernsituation zeigt sieben Verfahren an denselben Motorgeräuschen. Es sind dieselben Verfahren wie im Audio-Anomalieerkenner auf dem Arduino UNO Q ([Datenkrake](https://github.com/FlowTheTensor/Datenkrake/tree/main/ArduinoUnoQ/AudioAnomalie)).

Erstellt für den Unterricht an der Jakob-Preh-Schule ([bsnes.de](https://www.bsnes.de)) im Fach Konzepte der KI (KoKI).

**Live-Version:** [Hier direkt anschauen](https://flowthetensor.github.io/LS-Anomalieerkennung/)

---

## Die sieben Themen

| Thema | Was man macht | Kernaussage |
|---|---|---|
| **1 · Überblick** | ein Geräusch ziehen und sieben Urteile vergleichen, Landkarten ansehen | kein Verfahren findet jeden Fehler |
| **2 · k-NN** | in vier Schritten vom Abstand zum Score | weit weg von allen bekannten Aufnahmen heißt auffällig |
| **3 · GMM** | Glocken abwechselnd zuordnen und anpassen, dann ein Geräusch prüfen | Abstand in „Glockenbreiten“ (Mahalanobis-Abstand) |
| **4 · Isolation Forest** | zufällige Schnitte verfolgen, viele Bäume mitteln | Ausreißer sind nach wenigen Schnitten allein |
| **5 · One-Class-SVM** | ν und γ einstellen | eine gebogene Grenze um den Normalbetrieb, gehalten von Stützvektoren |
| **6 · Autoencoder** | ein Netz lernen lassen, dann einen Schaden aufdrehen | Unbekanntes kommt falsch aus dem Engpass heraus |
| **7 · Score und Schwelle** | Schwelle und Glättung einstellen | Kompromiss zwischen Fehlalarm und zu spät |

k-Means und PCA kommen nur im Überblick vor, denn sie haben eigene Lernsituationen: [k-Means](https://flowthetensor.github.io/LS-Unueberwachtes-Lernen/), [Hauptkomponentenanalyse](https://flowthetensor.github.io/LS-Hauptkomponentenanalyse/).

## Was misst welches Verfahren?

| Verfahren | „Ungewöhnlich“ heißt | Lücke im Beispiel |
|---|---|---|
| k-Means | weit weg von der nächsten Gruppenmitte, in Gruppenradien | knapp neben der Gruppe |
| k-NN | großer mittlerer Abstand zu den k nächsten Aufnahmen | |
| GMM | unwahrscheinlich unter allen Glockenkurven | |
| Isolation Forest | nach wenigen Zufallsschnitten allein | Unwucht: jeder Wert für sich ist gewöhnlich |
| One-Class-SVM | außerhalb der gelernten Grenze | |
| Autoencoder | großer Fehler nach dem Engpass | Zwischenstufe: liegt auf der gelernten Linie |
| PCA-Rekonstruktion | weit neben den behaltenen Richtungen | Zwischenstufe und Lagerschaden: liegen auf der Hauptachse |

Die Lücken gelten für dieses Beispiel mit nur zwei Merkmalen. Mit vielen Merkmalen, wie in der App, können die Ergebnisse anders aussehen.

## Score

Die Rohwerte der Verfahren haben ganz verschiedene Größen. Damit man sie vergleichen kann, werden sie gleich umgerechnet:

Score = (Rohwert − Median) / (99-%-Wert − Median)

0 ist typisch, 1 ist so selten wie das ungewöhnlichste 1 % der Trainingsdaten, über 1 gilt als auffällig. Negative Werte werden auf 0 gesetzt.

## Bedienung

| Aktion | Wirkung |
|---|---|
| **Leertaste** | abspielen / anhalten |
| **R** | von vorne |
| **→** | ein Schritt weiter |
| Ziehen | neues Geräusch bewegen, Schwelle verschieben |
| Klick im Überblick | Landkarte dieses Verfahrens zeigen |
| Mond / Sonne | dunkles oder helles Farbschema, gilt für alle Lernsituationen |

## Ideen für den Unterricht

- **Lücken suchen:** Wer findet im Überblick einen Punkt, bei dem nur ein einziges Verfahren Alarm gibt?
- **Warum versagt es hier?** Unwucht mit Isolation Forest und Zwischenstufe mit dem Autoencoder begründen, dabei die Landkarten benutzen.
- **Nachrechnen:** Den Mahalanobis-Abstand mit dem Taschenrechner bestimmen.
- **Würfeln:** Isolation Forest auf Papier spielen. Zwei Würfel wählen Merkmal und Stelle des Schnitts.
- **Fehlalarm gegen Ausfall:** Was kostet ein Fehlalarm, was ein Lagerschaden? Danach Schwelle und Glättung wählen und begründen.
- **An der echten Anlage:** Eigene Aufnahmen mit dem Arduino UNO Q machen, mehrere Verfahren trainieren und die Vorhersagen aus dem Überblick prüfen.
- **Zusammenhang mit der Datenvorverarbeitung:** Woher kommen Lautstärke, stärkster Ton und die acht Bänder?

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css` | Seite und Gestaltung im Corporate Design der Schule |
| `basis.js`, `bausteine.js` | gemeinsame Grundlage der KI-Lernsituationen, Texte, Achsen |
| `themen.js` | die sieben Themen |
| `mathe.js` | Messdaten und alle Verfahren, ohne p5 |
| `flaeche.js` | Messfeld und Score-Landkarte |
| `ueberblick.js`, `nachbarn.js`, `glocken.js`, `wald.js`, `grenze.js`, `autoencoder.js`, `schwelle.js` | je ein Thema |
| `ui.js`, `sketch.js` | Bedienelemente, Ablauf, Maus und Tastatur |

Eigene Beispielgeräusche: Eintrag in `PROBEN` in `mathe.js` ändern (Name, Lautstärke und Ton in Prozent des Messbereichs, Text).

## Lokal starten

Ordner in VS Code öffnen und `index.html` mit Live Server starten. p5.js liegt bei; ohne Internet werden Systemschriften verwendet.

## Technische Hinweise

- Alle Messwerte sind simuliert und bei jedem Start gleich.
- Alle Verfahren werden im Browser wirklich gelernt. Im Überblick stimmen k-Means, k-NN, GMM, One-Class-SVM und PCA mit den Ergebnissen des Python-Codes der App (scikit-learn) überein. Isolation Forest und Autoencoder enthalten Zufall, ihre Werte weichen deshalb ab.
- Wie in der App hat jede Glocke des GMM eigene Breiten je Merkmal, aber keine Schräglage.
- In Thema 4 wird geschnitten, bis der Punkt wirklich allein ist. Im Überblick hört jeder Baum wie in scikit-learn nach einer festen Tiefe auf und schätzt den Rest.

## Lizenz

[![CC BY 4.0](https://img.shields.io/badge/Lizenz-CC%20BY%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/deed.de)

**Anomalieerkennung** von **Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt**, steht unter der Lizenz [Creative Commons Namensnennung 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.de). Der vollständige Lizenztext steht in der Datei [`LICENSE`](LICENSE).

Du darfst das Material (Quellcode, Texte, Aufgaben und Grafiken) kopieren, weitergeben und verändern, auch kommerziell. Dafür musst du

- den Urheber nennen: *Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt*,
- auf die Lizenz verlinken: <https://creativecommons.org/licenses/by/4.0/deed.de>,
- angeben, ob du etwas verändert hast.

Vorschlag für die Namensnennung: *„Anomalieerkennung“ von Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt, CC BY 4.0, https://github.com/FlowTheTensor/LS-Anomalieerkennung*

**Ausgenommen** von dieser Lizenz sind:

| Bestandteil | Rechte |
|---|---|
| `libraries/p5.min.js` | [p5.js](https://p5js.org), GNU LGPL 2.1 |
| `assets/logo-jps.png`, `assets/logo-jps-hell.png` | Logo der Jakob-Preh-Schule – alle Rechte bei der Schule |
| Schriften Quicksand, Inter, JetBrains Mono | über Google Fonts eingebunden, SIL Open Font License 1.1 |
