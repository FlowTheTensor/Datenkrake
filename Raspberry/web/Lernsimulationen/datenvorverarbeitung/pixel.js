// =============================================================================
//  pixel.js – Video 1: Ein Bild ist eine Tabelle aus Zahlen
// =============================================================================
const P_XBILD = { x: 24, y: 84, w: 620, h: 800, titel: "Das Bild der Datenkrake" };
const P_XLUPE = { x: 660, y: 84, w: 500, h: 800, titel: "Unter der Lupe" };
const P_XKANAL = { x: 1176, y: 84, w: 400, h: 520, titel: "Drei Bilder in einem" };
const P_XMENGE = { x: 1176, y: 620, w: 400, h: 264, titel: "So viele Zahlen" };
const R_XBILD = { x: 64, y: 134, w: 540, h: 540 };
const R_XLUPE = { x: 700, y: 134, w: 420, h: 420 };
const X_LUPE = 6; // so viele Pixel breit ist der Ausschnitt

let xStufe = 5; // 2 hoch xStufe Pixel je Seite
let xOrt = [0.44, 0.37]; // Mitte der Lupe, 0 bis 1
let xBilder = 25; // je Sekunde
let xZeit = 0;
const xSpeicher = {};

function xBild() {
  const n = 2 ** xStufe;
  if (!xSpeicher[n]) {
    const b = verkleinern(KRAKE, n, n);
    xSpeicher[n] = { b, farbig: alsLeinwand(b), kanal: [0, 1, 2].map((k) => kanalLeinwand(b, k)) };
  }
  return xSpeicher[n];
}

const THEMA_PIXEL = {
  start() {
    xStufe = 5;
    xOrt = [0.44, 0.37];
    xBilder = 25;
  },
  spiel() {
    xStufe = 3;
    xZeit = 0;
    return true;
  },
  logik(dt) {
    xZeit += dt;
    if (xZeit > 1.6) {
      xZeit = 0;
      xStufe++;
      if (xStufe >= 8) {
        xStufe = 8;
        laeuft = false;
      }
    }
  },
  schritt() {
    laeuft = false;
    xStufe = xStufe >= 8 ? 3 : xStufe + 1;
  },
  greifen(mx, my) {
    return innen(R_XBILD, mx, my) ? "lupe" : null;
  },
  ziehen(mx, my) {
    xOrt = [begrenzen((mx - R_XBILD.x) / R_XBILD.w, 0, 0.9999), begrenzen((my - R_XBILD.y) / R_XBILD.h, 0, 0.9999)];
  },
  zeichne: zeichnePixel,
};

function zeichnePixel() {
  const n = 2 ** xStufe;
  const { b, farbig, kanal } = xBild();
  const px = Math.floor(xOrt[0] * n);
  const py = Math.floor(xOrt[1] * n);
  const lx = begrenzen(px - X_LUPE / 2, 0, n - X_LUPE);
  const ly = begrenzen(py - X_LUPE / 2, 0, n - X_LUPE);
  const zelle = R_XBILD.w / n;

  panel(P_XBILD);
  zeigeBild(farbig, R_XBILD, true);
  noFill();
  stroke(...FARBE.dunkelFlaeche);
  strokeWeight(5);
  rect(R_XBILD.x + lx * zelle, R_XBILD.y + ly * zelle, X_LUPE * zelle, X_LUPE * zelle);
  stroke(...FARBE.senf);
  strokeWeight(3);
  rect(R_XBILD.x + lx * zelle, R_XBILD.y + ly * zelle, X_LUPE * zelle, X_LUPE * zelle);
  reglerText("Auflösung", `${n} × ${n} Pixel`, 64, 712, 604);
  const t = n <= 16
    ? "Nur bunte Kästchen. Hier erkennt kaum jemand eine Krake, auch kein Netz."
    : n <= 32
      ? "Aus der Ferne ahnt man die Krake. Kneif die Augen zusammen, dann geht es leichter."
      : n <= 64
        ? "Augen, Horn und Arme sind da. Für viele einfache Aufgaben reicht das schon."
        : "Alle Einzelheiten sind da. Jede Verdopplung kostet aber viermal so viele Zahlen.";
  schreibeAbsatz(t, 64, 780, 540, 16, FARBE.text);
  schreibe("Lupe mit der Maus verschieben", 64, 858, 13.5, FARBE.grau);

  panel(P_XLUPE);
  const z = R_XLUPE.w / X_LUPE;
  for (let j = 0; j < X_LUPE; j++) {
    for (let i = 0; i < X_LUPE; i++) {
      const f = [0, 1, 2].map((k) => pixelWert(b, lx + i, ly + j, k));
      noStroke();
      fill(...f);
      rect(R_XLUPE.x + i * z, R_XLUPE.y + j * z, z + 0.5, z + 0.5);
      const s = schriftAuf(grauWert(...f));
      f.forEach((v, k) => {
        schreibe(String(v), R_XLUPE.x + (i + 0.5) * z, R_XLUPE.y + j * z + 17 + k * 18, 14, s, { mono: true, fett: true, h: CENTER });
      });
    }
  }
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(3);
  rect(R_XLUPE.x + (px - lx) * z, R_XLUPE.y + (py - ly) * z, z, z);
  const f = [0, 1, 2].map((k) => pixelWert(b, px, py, k));
  schreibe(`Pixel in Spalte ${px + 1}, Zeile ${py + 1}`, 700, 590, 15.5, FARBE.text, { fett: true });
  f.forEach((v, k) => {
    const y = 626 + k * 38;
    schreibe(KANAL_NAMEN[k], 700, y, 15, FARBE.text);
    noStroke();
    fill(...FARBE.flaeche2);
    rect(760, y - 9, 255, 18, 4);
    fill(...kanalFarbe(k));
    rect(760, y - 9, v, 18, 4);
    schreibe(String(v), 1120, y, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  });
  noStroke();
  fill(...f);
  stroke(...FARBE.linie);
  rect(700, 746, 60, 60, 6);
  schreibeAbsatz("So sieht die Mischung aus. 0 heißt aus, 255 heißt volle Kraft. Drei Zahlen ergeben über 16 Millionen Farben.", 776, 746, 350, 15, FARBE.text);
  schreibe("Mehr als diese Zahlen bekommt der Rechner nicht.", 700, 846, 15, FARBE.akzent, { fett: true });

  panel(P_XKANAL);
  kanal.forEach((l, k) => {
    const y = 130 + k * 156;
    zeigeBild(l, { x: 1196, y, w: 146, h: 146 }, true);
    schreibe(KANAL_NAMEN[k], 1360, y + 18, 17, kanalFarbe(k), { fett: true });
    const text = [
      "Die Krake ist rot, darum bleibt sie hier recht hell.",
      "Die Krake ist fast schwarz, nur Augen und Linien leuchten.",
      "Ähnlich dunkel. Die blauen Leiterbahnen treten hervor.",
    ][k];
    schreibeAbsatz(text, 1360, y + 38, 200, 14.5, FARBE.text);
  });

  panel(P_XMENGE);
  schreibe(`${n} × ${n} × 3 Farben`, 1200, 678, 15, FARBE.grau, { mono: true });
  schreibe(tausender(n * n * 3), 1552, 678, 20, FARBE.text, { mono: true, fett: true, h: RIGHT });
  reglerText("Bilder pro Sekunde", String(xBilder), 1200, 722, 1552);
  schreibe("Zahlen pro Sekunde", 1200, 798, 15, FARBE.text, { fett: true });
  schreibe(tausender(n * n * 3 * xBilder), 1552, 798, 20, FARBE.akzent, { mono: true, fett: true, h: RIGHT });
  schreibe(`Zum Vergleich, Ton: ${tausender(RATE)} pro Sekunde`, 1200, 836, 14, FARBE.grau);
}
