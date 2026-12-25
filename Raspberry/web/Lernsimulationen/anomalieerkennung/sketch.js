// =============================================================================
//  Anomalieerkennung · lernen, was normal ist, und den Rest melden
// =============================================================================
//  Dateien
//    basis.js        gemeinsame Grundlage (Layout, Farben, Kopfzeile, UI-Helfer)
//    themen.js       die sieben Themen der Leiste
//    mathe.js        Messdaten und alle sieben Verfahren (ohne p5)
//    bausteine.js    Texte, Pfeile, Achsen
//    flaeche.js      Messfeld, Landkarte, neues Geräusch
//    ueberblick.js   Thema 1      nachbarn.js     Thema 2 (k-NN)
//    glocken.js      Thema 3      wald.js         Thema 4 (Isolation Forest)
//    grenze.js       Thema 5      autoencoder.js  Thema 6
//    schwelle.js     Thema 7      ui.js           Knöpfe und Regler
//    sketch.js       Ablauf, Maus und Tastatur (diese Datei)
//
//  Bedienung
//    Leertaste abspielen / anhalten     R  von vorne     →  ein Schritt
//    Maus      neues Geräusch ziehen, Schwelle verschieben
//
//  Farben: Normalbetrieb blau, neues Geräusch senf, normal grün, auffällig rot
// =============================================================================

const APP_TITEL = "Anomalieerkennung";

const THEMEN = {
  ueberblick: THEMA_UEBERBLICK,
  knn: THEMA_KNN,
  gmm: THEMA_GMM,
  wald: THEMA_WALD,
  grenze: THEMA_GRENZE,
  auto: THEMA_AUTO,
  schwelle: THEMA_SCHWELLE,
};

let thema = "ueberblick";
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
  ueberblick: "Neues Geräusch ziehen oder ein Beispiel wählen · „Hochfahren“ zeigt den Weg von der langsamen zur schnellen Stufe",
  knn: "Mit „Weiter“ durch die vier Schritte · das neue Geräusch lässt sich jederzeit ziehen",
  gmm: "Abwechselnd zuordnen und anpassen, bis sich die Glocken nicht mehr bewegen · danach ein neues Geräusch prüfen",
  wald: "Schnitt für Schnitt zuschauen, bis das neue Geräusch allein ist · danach viele Bäume mitteln",
  grenze: "ν und γ verstellen und beobachten, wie eng sich die Grenze um den Normalbetrieb legt",
  auto: "Erst lernen lassen, dann ein Geräusch wählen und den Schaden langsam aufdrehen",
  schwelle: "Schwelle im Bild ziehen oder mit dem Regler einstellen · Ziel: keine Fehlalarme und trotzdem schnell reagieren",
};

function themaWechseln(id) {
  thema = id;
  SZ = SZENARIEN[id];
  zieht = null;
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
  if (zieht === "neu") {
    if (thema === "ueberblick") {
      laeuft = false;
    }
    neuSetzen(mausX(), mausY());
    if (THEMEN[thema].gezogen) {
      THEMEN[thema].gezogen();
    }
  } else if (zieht === "schwelle") {
    schwelleZiehen(mausY());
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
