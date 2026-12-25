// =============================================================================
//  Datenvorverarbeitung · vom Schall zu Zahlen, mit denen eine KI lernen kann
// =============================================================================
//  Dateien
//    basis.js        gemeinsame Grundlage (Layout, Farben, Kopfzeile, UI-Helfer)
//    themen.js       die sieben Themen der Leiste
//    mathe.js        Geräusche, FFT, Mel, MFCC und alle fünf Wege (ohne p5)
//    bausteine.js    Texte, Pfeile, Achsen
//    klang.js        Anhören, Wellenform und Klangbild
//    abtasten.js     Thema 1      fenster.js      Thema 2
//    fourier.js      Thema 3      mel.js          Thema 4
//    mfcc.js         Thema 5      zeitwerte.js    Thema 6
//    vergleich.js    Thema 7      ui.js           Knöpfe und Regler
//    sketch.js       Ablauf, Maus und Tastatur (diese Datei)
//
//  Bedienung
//    Leertaste abspielen / anhalten     R  von vorne     →  ein Schritt
//    Maus      Fenster, Testton, Filter oder Merkmal wählen
//
//  Farben der Geräusche: Normal blau, Unwucht violett, Klopfen rot, Pfeifen senf
// =============================================================================

const APP_TITEL = "Datenvorverarbeitung";

const THEMEN = {
  abtasten: THEMA_ABTASTEN,
  fenster: THEMA_FENSTER,
  fourier: THEMA_FOURIER,
  mel: THEMA_MEL,
  mfcc: THEMA_MFCC,
  zeit: THEMA_ZEIT,
  vergleich: THEMA_VERGLEICH,
};

let thema = "abtasten";
let laeuft = false; // jede Bewegung wird bewusst gestartet
let zieht = null;

function setup() {
  ladeSchriften();
  const [cw, ch] = zeichenflaeche();
  cnv = createCanvas(cw, ch);
  S = width / W;
  erstelleUi();
  cnv.parent(huelle);
  layoutUi();
  vonVorne();
}

function nachFehler() {
  laeuft = false;
}

function draw() {
  try {
    aktualisiereViolett();
    if (laeuft) {
      THEMEN[thema].logik(Math.min(0.05, deltaTime / 1000));
    }
    zeichneRahmen(() => {
      zeichneStatusZeile(STATUS[thema]);
      cursor(ARROW);
      THEMEN[thema].zeichne();
    });
    aktualisiereUi();
  } catch (err) {
    behandleFehler(err);
  }
}

const STATUS = {
  abtasten: "Abtastrate langsam verkleinern, bis die Welle durch die Messpunkte nicht mehr zum echten Ton passt",
  fenster: "Fenster ziehen oder abspielen · danach Fensterlänge ganz kurz und ganz lang einstellen und das Klangbild vergleichen",
  fourier: "„Abspielen“ prüft alle Testtöne nacheinander · mit der Maus im Spektrum lässt sich jeder einzeln wählen",
  mel: "„Abspielen“ geht Filter für Filter durch · Balken anklicken zeigt den passenden Filter",
  mfcc: "„Abspielen“ fügt Muster für Muster hinzu, bis die grüne Kurve der Mel-Kurve gleicht",
  zeit: "Fehler zumischen und beobachten, welche der sechs Zahlen aus dem grünen Bereich läuft",
  vergleich: "Mit „Weiter“ durch die drei Schritte · Balken oder Tabellenfeld anklicken",
};

function themaWechseln(id) {
  thema = id;
  SZ = SZENARIEN[id];
  zieht = null;
  tonStopp();
  vonVorne();
}

function vonVorne() {
  laeuft = false;
  THEMEN[thema].start();
}

function laufUmschalten() {
  if (laeuft) {
    laeuft = false;
    return;
  }
  laeuft = THEMEN[thema].spiel();
}

// =============================================================================
// Maus und Tastatur
// =============================================================================
function mousePressed(ev) {
  if (ev && ev.target && cnv && ev.target !== cnv.elt) {
    return;
  }
  zieht = THEMEN[thema].greifen(mausX(), mausY());
  ziehen();
}

function mouseDragged() {
  ziehen();
  return zieht ? false : undefined;
}

function mouseReleased() {
  zieht = null;
}

function ziehen() {
  if (zieht) {
    THEMEN[thema].ziehen(mausX(), mausY());
  }
}

function keyPressed() {
  if (!tastaturFrei()) {
    return;
  }
  if (key === " ") {
    laufUmschalten();
    return false;
  }
  if (key === "r" || key === "R") {
    vonVorne();
  } else if (keyCode === 39 || key === "ArrowRight") {
    THEMEN[thema].schritt();
    return false;
  }
}
