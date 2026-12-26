<img align="right" src="../../Images/krake_klein.jpg" alt="Datenkrake Logo" width="120">

# Weboberflaeche

Dieser Ordner enthaelt die Apache/PHP-Weboberflaeche mit Leitstand sowie getrennten Audio- und PLC-Uebersichten.

Der Dienst wird ueber Docker Compose gestartet und ist auf Port `80` erreichbar. `index.html` ist die Startseite, `audiodaten.php` und `plcdaten.php` sind die Datenuebersichten. Die Endpunkte liegen unter `api/`, die gemeinsame Datenbankverbindung unter `includes/db.php`.

## Hauptseite modular bearbeiten

Die Hauptseite besteht aus sechs kleinen Seiten, die sich Kopf, Navigation, Stil und Skripte teilen:

| Seite | Inhalt |
|---|---|
| `index.html` | Start: CRISP-DM im Ueberblick, Auswahl Audio, Video oder Prozessdaten, Zuordnungsaufgabe |
| `projektweg.html` | Projektweg in sechs Phasen, darunter die acht Kapitel als Kacheln und die Lernpfade |
| `kapitel.html` | Kapitel A–H mit Seitenleiste, es ist immer nur ein Kapitel sichtbar |
| `quiz.html` | Quiz zu allen Kapiteln |
| `glossar.html` | Glossar mit Suche und Filter |
| `werkzeuge.html` | LLM-Chat, Agenten-Konsole, Agenten-Graphen, Agent-Cards, Endpunkte |

- Jede Seite sagt mit `<body data-seite="…">`, welche Bausteine sie braucht. `content-loader.js` laedt dazu
  die HTML-Fragmente aus `content/` und startet danach `index.js`, die seitenspezifischen Skripte und `glossar.js`.
- `content/kopf.html` und `content/fuss.html` sind Kopf mit Navigation und Fusszeile aller Seiten.
- `content/crispdm-start.html` ist die Erklaerung auf der Startseite. Die Textbloecke der Zuordnungsaufgabe stehen in
  `content/zuordnung.json`: je Datenart sechs Listen, die erste gehoert zu Phase 1. `crispdm-start.js` mischt sie.
- `content/projektweg.json` enthaelt alle Texte, Links und Aufgaben des Projektwegs, `projektweg.js` zeichnet daraus
  Uebersicht und Phasen. `projektweg.html#phase3` oeffnet Phase 3.
- `content/hero.html` enthaelt die Kapitelkacheln der Projektweg-Seite.
- `content/thema-*.html` sind die Kapitel, `content/quiz.html`, `content/glossar.html` und
  `content/werkzeuge.html` die Inhalte der Unterseiten.
- `index.css` enthaelt das komplette Layout und Styling.
- `index.js` enthaelt Interaktionen, API-Aufrufe, Agent-Cards und Quizlogik. Der Quiz-Stand liegt im
  `sessionStorage` (Schluessel `datenkrake-quiz-v1`) und gilt, solange der Browser-Tab offen ist.
- `kapitel.js` baut die Seitenleiste und die Blaetterleiste und zeigt das Kapitel aus der Adresse:
  `kapitel.html#D` (Kapitel), `kapitel.html#twin-panel` (Stelle in einem Kapitel),
  `kapitel.html?oeffne=archOverlayBtn#C` (Kapitel zeigen und einen Knopf ausloesen).
  `quiz.html#D` oeffnet die Fragen zu Kapitel D.
- `content/glossar.json` enthaelt alle Glossarbegriffe, `glossar.js` baut daraus den Glossar-Bereich und die Tooltips.
- `reise-eines-messwerts.html` ist eine eigenstaendige Vertiefungsseite (SPS-Impuls und Akustikmessung Schritt fuer Schritt). Die Inhalte stehen als Liste `REISEN` im Skript der Seite. Bereiche mit `data-glossar-bereich` bekommen ebenfalls Glossar-Tooltips.
- `Lernsimulationen/` enthaelt fertige Lernsituationen, die ohne Internet laufen. Verlinkt sind sie im
  Projektweg (`content/projektweg.json`) und in den Kapiteln B, F und G, Naeheres steht in [Lernsimulationen/README.md](Lernsimulationen/README.md).
- Neue Seiten muessen auch im `Dockerfile` per `COPY` eingetragen werden.

## Projektweg anpassen

Alles steht in `content/projektweg.json`. Jede der sechs Phasen hat Leitfrage (`frage`), Hinweis zum
Zurueckspringen (`zurueck`) und je Datenart (`ton`, `video`, `prozess`) einen Block:

- `lesen`: Kapitel (`kapitel` A bis H) oder andere Seite (`link`), jeweils mit `text`.
- `simulation` (optional): `titel`, `text`, `bild`, `link`.
- `aufgaben`: Arbeitsauftraege zum Abhaken. `ergebnis`: was am Ende der Phase vorliegen soll.
  Ist `aufgaben` leer (zurzeit bei `prozess`), zeigt die Seite „Aufgaben folgen“.

Projekt und Haken liegen nur im `localStorage` des Browsers (Schluessel `datenkrake-projektweg-v1`). Die Haken haengen
an der Position der Aufgabe: Wird die Reihenfolge geaendert, passen alte Haken nicht mehr.

## Lernpfade anpassen

Die Lernpfade („Erster Überblick“, „Automatisierer“, „Datenanalyst“,
„KI-Agenten-Bauer“) stehen in `content/lernpfade.json`, die Logik in
`lernpfade.js`. Ein Schritt sieht so aus:

```json
{
  "kapitel": "E",
  "titel": "OPC-UA: die Adresse eines Werts",
  "aufgabe": "Was die Schueler in diesem Schritt tun sollen.",
  "aktion": { "text": "Signaldokumentation oeffnen", "klick": "uaxOverlayBtn" }
}
```

- `kapitel` (A–H) verlinkt das Kapitel, zeigt dort einen Hinweis „Schritt x von y“
  und im Pfad den Quiz-Stand dieses Kapitels.
- Ohne `kapitel` braucht der Schritt einen `link` (mit `linkText`), z. B. auf
  `reise-eines-messwerts.html#sps-3`.
- `anker` springt statt zum Kapitelanfang zu einer id oder Klasse im Kapitel.
- `aktion` ist ein Zusatzknopf: `klick` wechselt ins Kapitel und drueckt dort einen Button
  (Overlay oeffnen), `link` oeffnet eine Seite in neuem Tab.
- Der Fortschritt liegt nur im `localStorage` des jeweiligen Browsers
  (Schluessel `datenkrake-lernpfade-v1`).

## Glossar erweitern

Neue Begriffe werden nur in `content/glossar.json` eingetragen, Code muss dafuer
nicht angefasst werden:

```json
{
  "id": "deadband",
  "begriff": "Deadband",
  "kategorie": "Anlage & Datenerhebung",
  "kurz": "Ein Satz fuer den Tooltip.",
  "datenkrake": "Was der Begriff bei uns bedeutet (optional).",
  "treffer": ["Deadband", "Deadbands"],
  "kapitel": ["D"],
  "siehe": ["opc-ua"]
}
```

- `kategorie` muss einer der Eintraege in `kategorien` sein.
- `treffer` sind die Schreibweisen, die in den Kapiteln automatisch unterstrichen
  werden. Gross-/Kleinschreibung zaehlt, Mehrzahl und Beugungen extra eintragen.
  Markiert wird pro Kapitel nur das erste Vorkommen.
- `kapitel` sind die Kapitelbuchstaben A–H, `siehe` die `id` anderer Begriffe.
- Nicht markiert werden Ueberschriften, Links, Buttons, Code, Diagramme und das
  Quiz (damit Tooltips keine Antworten verraten). Soll ein Bereich sonst frei
  bleiben, bekommt er das Attribut `data-kein-glossar`.
- Direktlink auf einen Eintrag: `glossar.html#glossar-<id>`.

Bei kuenftigen Aenderungen sollte nur die jeweils zustaendige Datei geoeffnet
werden. Das spart Kontext und Token. Bilder werden als eigene Dateien aus dem
Webroot geladen und nicht als Base64 in HTML eingebettet.
## Digitaler Zwilling 2D und 3D

- `anlage-zwilling.html` ist der bisherige 2D-Zwilling (SVG, Replay aus den PLC-Daten).
- `anlage-zwilling-3d.html` ist der 3D-Zwilling der ETS-Modellanlage (three.js, lokal unter `vendor/three/`).
  Er zeigt alle 10 Module als Ring mit Platzhalter-Geometrie und einem simulierten Durchlauf:
  Zeitachse zum Spulen, Zielauswahl Hochregallager oder Palettenlager 2, RFID-Protokoll des
  Werkstückträgers, Live-Signale mit E/A-Adressen aus den NX-Variablentabellen und Kamera-Modi
  (Übersicht, folgen, Third-Person).
- Beide Seiten haben oben rechts den Umschalter **2D | 3D**.
- Im 3D-Zwilling wählt man unter **Datenquelle**, was die Anlage bewegt:
  - **Demo-Lauf (Simulation)**: der simulierte Durchlauf mit allen Stationsabläufen.
  - **Prozessdaten aus CSV**: spielt die aufgenommene Produktion aus `plc_daten.csv` ab.
  - **OPC-UA-Demo-Server (live)**: zeigt laufend, was Node-RED vom
    [OPC-UA-Demo-Server](../opcua_demo_server/README.md) in `plc_telemetry` schreibt. Dafür muss
    Node-RED mit `sudo python3 Raspberry/nodered/demo_modus.py an --neustart` auf den Demo-Server
    umgestellt sein. Die Seite fragt `api/plc.php?action=twin_live` jede Sekunde ab. Läuft der
    Demo-Server im Zeitraffer (`DEMO_TEMPO`), stellt man im Zwilling denselben Zeitraffer ein.

  In beiden Datenbetrieben schalten Rechts- und Linkslauf die Bänder, die Bandsensoren zeigen die
  gemessenen Werte und die Seriennummer startet und beendet den Träger. Die Lage des Trägers ist
  aus den Bandbewegungen abgeleitet, weil die SPS keine Position meldet.
- Echte CAD-Modelle (GLB) werden später je Station über das Feld `glb` in der Stationsliste
  `STATIONS` eingetragen; der Ablauf ist aus den Signalnamen abgeleitet, nicht aus der SPS.
