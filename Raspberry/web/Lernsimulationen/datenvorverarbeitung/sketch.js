// =============================================================================
//  Datenvorverarbeitung · aus Schall und Bildern werden Zahlen für eine KI
// =============================================================================
//  Dateien
//    basis.js        gemeinsame Grundlage (Layout, Farben, Kopfzeile, UI-Helfer)
//    themen.js       die Themen der Leiste, je sieben für Audio und Video
//    mathe.js        Geräusche, FFT, Mel, MFCC und alle fünf Wege (ohne p5)
//    bausteine.js    Texte, Pfeile, Achsen
//    klang.js        Anhören, Wellenform und Klangbild
//    abtasten.js     Thema 1      fenster.js      Thema 2
//    fourier.js      Thema 3      mel.js          Thema 4
//    mfcc.js         Thema 5      zeitwerte.js    Thema 6
//    vergleich.js    Thema 7      ui.js           Knöpfe und Regler
//    krake.js        das Bild der Datenkrake als Text
//    bild.js         Rechnen mit Bildern: verkleinern, filtern, Histogramm
//    pixel.js, helligkeit.js, kernel.js, filter.js, groesse.js, varianten.js,
//    eingabe.js      Video, Thema 1 bis 7
//    sketch.js       Ablauf, Maus und Tastatur (diese Datei)
//
//  Link: index.html#audio oder #video, ein Thema mit z. B. #video-kernel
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
  pixel: THEMA_PIXEL,
  helligkeit: THEMA_HELLIGKEIT,
  kernel: THEMA_KERNEL,
  filter: THEMA_FILTER,
  groesse: THEMA_GROESSE,
  varianten: THEMA_VARIANTEN,
  eingabe: THEMA_EINGABE,
};

let thema = "abtasten";
let spur = "audio";
const zuletzt = {}; // je Spur das zuletzt gezeigte Thema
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
  ladeKrake(() => {});
  ausAdresse();
  window.addEventListener("hashchange", ausAdresse);
}

// Teil hinter dem # lesen: #video oder #video-kernel. Ohne Angabe: Audio.
function ausAdresse() {
  const [s, t] = window.location.hash.slice(1).toLowerCase().split("-");
  const neu = SPUREN[s] ? s : "audio";
  themaWechseln(SPUREN[neu].themen.includes(t) ? t : SPUREN[neu].themen[0]);
}

function spurWechseln(s) {
  if (s !== spur) {
    themaWechseln(zuletzt[s] || SPUREN[s].themen[0]);
  }
}

// Bilder werden erst nach dem Laden der Seite entpackt
function bereit() {
  return spur === "audio" || KRAKE !== null;
}

function nachFehler() {
  laeuft = false;
}

function draw() {
  try {
    aktualisiereViolett();
    if (laeuft && bereit()) {
      THEMEN[thema].logik(Math.min(0.05, deltaTime / 1000));
    }
    zeichneRahmen(() => {
      zeichneStatusZeile(STATUS[thema]);
      cursor(ARROW);
      if (bereit()) {
        THEMEN[thema].zeichne();
      }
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
  pixel: "„Abspielen“ macht das Bild immer feiner. Ab wann erkennst du die Krake? · Lupe mit der Maus verschieben",
  helligkeit: "Beleuchtung verstellen, dann „Abspielen“ zum Strecken · Schwelle im rechten Histogramm ziehen",
  kernel: "„Abspielen“ lässt den Rahmen wandern, erst langsam, dann schnell · mit der Maus an jede Stelle · Zahlen im Kernel anklicken",
  filter: "Erst Rauschen, dann Störpixel ausprobieren: Welcher Filter passt wozu? · „Abspielen“ macht den Filter größer",
  groesse: "Einen der drei Wege anklicken · danach die Eingabegröße verkleinern und auf die kleine Krake achten",
  varianten: "„Abspielen“ erzeugt zehn Bilder nacheinander · ein Bild anklicken zeigt es groß",
  eingabe: "„Abspielen“ geht durch alle vier Schritte · Zeile rechts anklicken springt zu einem Schritt",
};

function themaWechseln(id) {
  thema = id;
  spur = Object.keys(SPUREN).find((s) => SPUREN[s].themen.includes(id));
  zuletzt[spur] = id;
  const anker = `#${spur}${id === SPUREN[spur].themen[0] ? "" : "-" + id}`;
  if (window.location.hash !== anker && (window.location.hash || anker !== "#audio")) {
    try {
      history.replaceState(null, "", anker);
    } catch (e) {
      // eingebettet ohne eigene Adresse
    }
  }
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
  if (!bereit()) {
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
