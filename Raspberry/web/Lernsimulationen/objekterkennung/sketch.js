// =============================================================================
//  Objekterkennung · ein CNN findet Dinge im Kamerabild
// =============================================================================
//  Dateien
//    basis.js        gemeinsame Grundlage (Layout, Farben, Kopfzeile, UI-Helfer)
//    themen.js       die elf Themen der Leiste
//    bausteine.js    Texte, Pfeile, Achsen
//    krake.js        das Bild der Datenkrake als Text
//    bild.js         Rechnen mit Bildern: verkleinern, falten
//    szene.js        zeichnet das Band mit Krake, Palette und Dose
//    netz.js         das CNN: Faltung, Pooling, FOMO, YOLO, Doppelte aussortieren
//    netz-daten.js   die trainierten Gewichte als Text
//    feld.js         Szene zeigen, Dinge schieben, Netz rechnen lassen
//    aufgabe.js      Thema 1      ueberblick.js   Thema 2
//    faltung.js      Thema 3      maxpooling.js   Thema 4
//    relu.js         Thema 5      schichten.js    Thema 6
//    lernen.js       Thema 7      netze.js        Thema 8
//    fomo.js         Thema 9      yolo.js         Thema 10
//    treffer.js      Thema 11
//    ui.js           Knöpfe, Regler und Links
//    sketch.js       Ablauf, Maus und Tastatur (diese Datei)
//
//  Link zu einem Thema: index.html#yolo
//
//  Bedienung
//    Leertaste abspielen / anhalten     R  von vorne     →  ein Schritt
//    Maus      Dinge auf dem Band verschieben, Felder und Karten wählen
//
//  Farben: Krake rot, Palette senf, Dose blau
// =============================================================================

const APP_TITEL = "Objekterkennung";

const THEMEN = {
  aufgabe: THEMA_AUFGABE,
  ueberblick: THEMA_UEBERBLICK,
  faltung: THEMA_FALTUNG,
  maxpooling: THEMA_MAXPOOLING,
  relu: THEMA_RELU,
  schichten: THEMA_SCHICHTEN,
  lernen: THEMA_LERNEN,
  netze: THEMA_NETZE,
  fomo: THEMA_FOMO,
  yolo: THEMA_YOLO,
  treffer: THEMA_TREFFER,
};

let thema = "aufgabe";
let laeuft = false; // jede Bewegung wird bewusst gestartet
let zieht = null;
let bereit = false; // Bilder und Netz sind geladen

function setup() {
  ladeSchriften();
  const [cw, ch] = zeichenflaeche();
  cnv = createCanvas(cw, ch);
  S = width / W;
  erstelleUi();
  cnv.parent(huelle);
  layoutUi();
  ladeNetz();
  ladeKrake(() => {
    freistellen();
    bereit = true;
    vonVorne();
  });
  ausAdresse();
  window.addEventListener("hashchange", ausAdresse);
}

// Teil hinter dem # lesen, zum Beispiel #yolo
function ausAdresse() {
  const id = window.location.hash.slice(1).toLowerCase();
  themaWechseln(THEMEN[id] ? id : "aufgabe");
}

function nachFehler() {
  laeuft = false;
}

function draw() {
  try {
    aktualisiereViolett();
    if (laeuft && bereit) {
      THEMEN[thema].logik(Math.min(0.05, deltaTime / 1000));
    }
    zeichneRahmen(() => {
      zeichneStatusZeile(STATUS[thema]);
      cursor(ARROW);
      if (bereit) {
        THEMEN[thema].zeichne();
      }
    });
    aktualisiereUi();
  } catch (err) {
    behandleFehler(err);
  }
}

const STATUS = {
  aufgabe: "Dinge dazustellen, verschieben und vergleichen, was jede der vier Antworten darüber verrät",
  ueberblick: "„Abspielen“ geht den ganzen Weg · eine Station anklicken zeigt das Bild davor und danach",
  maxpooling: "„Abspielen“ vergleicht erst ein Quadrat und wandert dann über das ganze Bild · Größe, Schrittweite und Art verstellen",
  faltung: "„Abspielen“ rechnet eine Stelle vor und wandert dann über das ganze Bild · Filterkern wechseln oder eigene Zahlen eintragen",
  relu: "„Abspielen“ zeigt ReLU und Pooling · danach die Krake unten verschieben und die Prozentzahlen vergleichen",
  schichten: "„Abspielen“ geht durch alle fünf Schichten · Karte anklicken macht sie groß · auch „vor dem Training“ ansehen",
  lernen: "„Abspielen“ trainiert das Netz · mit → einen Schritt weiter · zwischendurch rechts neue Bilder zeigen und vergleichen",
  netze: "„Abspielen“ geht durch die Jahre · Kreis anklicken wählt ein Netz · unten die Zahl der Karten verändern",
  fomo: "Dinge verschieben und die Karten beobachten · danach zwei gleiche Dinge eng nebeneinander stellen",
  yolo: "„Abspielen“ sortiert doppelte Rahmen aus · danach die beiden Regler verstellen, bis etwas schiefgeht",
  treffer: "Roten Rahmen verschieben · Kamerabild schlechter machen · „Abspielen“ fährt die Schwelle durch · rechts ein Modell anklicken und das Band schneller stellen",
};

function themaWechseln(id) {
  thema = id;
  if (window.location.hash !== `#${id}` && (window.location.hash || id !== "aufgabe")) {
    try {
      history.replaceState(null, "", `#${id}`);
    } catch (e) {
      // eingebettet ohne eigene Adresse
    }
  }
  SZ = SZENARIEN[id];
  zieht = null;
  themaNeu = true;
  vonVorne();
  themaNeu = false;
}

function vonVorne() {
  laeuft = false;
  if (bereit) {
    THEMEN[thema].start();
  }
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
  if (!bereit) {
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
