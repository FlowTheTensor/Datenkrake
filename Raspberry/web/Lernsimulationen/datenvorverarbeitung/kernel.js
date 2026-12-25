// =============================================================================
//  kernel.js – Video 3: ein 3 × 3-Filter wandert über das Bild
// =============================================================================
const P_KEIN = { x: 24, y: 84, w: 500, h: 520, titel: "Bild in Graustufen, 40 × 40 Pixel" };
const P_KRECHNUNG = { x: 540, y: 84, w: 520, h: 520, titel: "Malnehmen und zusammenzählen" };
const P_KAUS = { x: 1076, y: 84, w: 500, h: 520, titel: "Ergebnis, Pixel für Pixel" };
const P_KWAHL = { x: 24, y: 620, w: 1036, h: 264, titel: "Welcher Kernel?" };
const P_KGROSS = { x: 1076, y: 620, w: 500, h: 264, titel: "Derselbe Kernel auf dem scharfen Bild" };
const K_N = 40;
const R_KEIN = { x: 44, y: 134, w: 460, h: 460 };
const R_KAUS = { x: 1096, y: 134, w: 460, h: 460 };
const R_KKERNEL = { x: 726, y: 336, w: 150, h: 150 };

const KERNEL = {
  gleich: { name: "Unverändert", k: [0, 0, 0, 0, 1, 0, 0, 0, 0], text: "Nur die Mitte zählt, und zwar einmal. Das Bild bleibt, wie es ist. Ein guter Startpunkt, um eigene Zahlen auszuprobieren." },
  weich: { name: "Weichzeichnen", k: [1, 1, 1, 1, 1, 1, 1, 1, 1], text: "Der Mittelwert aus neun Pixeln. Kleine Störungen verschwinden, Kanten werden aber auch weicher." },
  scharf: { name: "Schärfen", k: [0, -1, 0, -1, 5, -1, 0, -1, 0], text: "Die Mitte zählt fünffach, die Nachbarn werden abgezogen. Unterschiede zu den Nachbarn werden größer." },
  senkrecht: { name: "Kanten |", k: KANTE_SENKRECHT, text: "Rechts minus links. Auf einer gleichmäßigen Fläche kommt 0 heraus, an einer senkrechten Kante eine große Zahl." },
  waagerecht: { name: "Kanten —", k: KANTE_WAAGERECHT, text: "Unten minus oben. Jetzt leuchten die waagerechten Kanten auf, senkrechte bleiben dunkel." },
  alle: { name: "Alle Kanten", k: [-1, -1, -1, -1, 8, -1, -1, -1, -1], text: "Mitte achtfach minus alle acht Nachbarn. Kanten in jeder Richtung leuchten, feines Rauschen leider auch." },
  eigen: { name: "Eigener", k: [0, 0, 0, 0, 1, 0, 0, 0, 0], text: "Deine eigenen Zahlen. Genau so arbeitet ein CNN, nur stellt es die Zahlen beim Training selbst ein." },
};

let kArt = "senkrecht";
let kPos = 0; // Nummer des Pixels, zeilenweise
let kFertig = 0; // so viele Pixel sind berechnet
const kSpeicher = {};

function kEingang() {
  return merke(kSpeicher, "ein", 1, () => {
    const b = alsGrau(verkleinern(KRAKE, K_N, K_N));
    return { b, l: alsLeinwand(b), gross: alsGrau(KRAKE), grossL: alsLeinwand(alsGrau(KRAKE)) };
  });
}

function kTeiler() {
  const k = KERNEL[kArt].k;
  const s = k.reduce((a, v) => a + v, 0);
  if (s !== 0) {
    return Math.max(1, s);
  }
  // Kantenfilter: teilen, sonst wäre fast jede Kante sofort bei 255
  return Math.max(1, Math.round(k.reduce((a, v) => a + Math.max(0, v), 0) / 2));
}

function kAusgang() {
  const e = kEingang();
  const k = KERNEL[kArt].k.map((v) => v / kTeiler());
  return merke(kSpeicher, "aus", KERNEL[kArt].k.join(), () => {
    const b = falten(e.b, k, 3);
    return { b, l: alsLeinwand(betrag(b)), grossL: alsLeinwand(betrag(falten(e.gross, k, 3))) };
  });
}

function kWaehlen(id) {
  laeuft = false;
  kArt = id;
  kFertig = K_N * K_N;
}

const THEMA_KERNEL = {
  start() {
    kArt = "senkrecht";
    KERNEL.eigen.k = [0, 0, 0, 0, 1, 0, 0, 0, 0];
    kPos = 14 * K_N + 14;
    kFertig = K_N * K_N;
  },
  spiel() {
    if (kFertig >= K_N * K_N) {
      kPos = 0;
      kFertig = 0;
    }
    return true;
  },
  // zuerst langsam zum Mitrechnen, dann immer schneller
  logik(dt) {
    const tempo = kFertig < 8 ? 1.5 : kFertig < K_N ? 10 : 150;
    kFertig = Math.min(K_N * K_N, kFertig + dt * tempo);
    kPos = Math.min(K_N * K_N - 1, Math.floor(kFertig));
    if (kFertig >= K_N * K_N) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    if (kFertig < K_N * K_N) {
      kFertig = Math.floor(kFertig) + 1;
    }
    kPos = (kPos + 1) % (K_N * K_N);
  },
  greifen(mx, my) {
    if (innen(R_KKERNEL, mx, my)) {
      // linke Hälfte eines Felds zieht 1 ab, rechte zählt 1 dazu
      const i = Math.floor((mx - R_KKERNEL.x) / 50);
      const j = Math.floor((my - R_KKERNEL.y) / 50);
      const plus = (mx - R_KKERNEL.x) % 50 >= 25;
      const k = KERNEL[kArt].k.slice();
      const n = begrenzen(j, 0, 2) * 3 + begrenzen(i, 0, 2);
      k[n] = begrenzen(k[n] + (plus ? 1 : -1), -9, 9);
      KERNEL.eigen.k = k;
      kWaehlen("eigen");
      return null;
    }
    return innen(R_KEIN, mx, my) ? R_KEIN : innen(R_KAUS, mx, my) ? R_KAUS : null;
  },
  ziehen(mx, my) {
    laeuft = false;
    kFertig = K_N * K_N;
    const x = begrenzen(Math.floor(((mx - zieht.x) / zieht.w) * K_N), 0, K_N - 1);
    const y = begrenzen(Math.floor(((my - zieht.y) / zieht.h) * K_N), 0, K_N - 1);
    kPos = y * K_N + x;
  },
  zeichne: zeichneKernel,
};

// 3 × 3 Felder mit Zahlen; hell: Helligkeit je Feld für den Hintergrund
function dreimaldrei(x, y, g, werte, hell, farbe) {
  werte.forEach((v, n) => {
    const fx = x + (n % 3) * g;
    const fy = y + Math.floor(n / 3) * g;
    stroke(...FARBE.linie);
    strokeWeight(1);
    fill(...(hell ? [v, v, v] : farbe(v)));
    rect(fx, fy, g, g, 3);
    schreibe(zahl(v, 0), fx + g / 2, fy + g / 2, g > 45 ? 17 : 15, hell ? schriftAuf(v) : FARBE.text, { mono: true, fett: true, h: CENTER });
  });
}

// Minuszahlen rötlich, Pluszahlen grünlich, 0 neutral
function vorzeichenFarbe(v) {
  return v < 0 ? FARBE.rotFlaeche : v > 0 ? FARBE.gruenFlaeche : FARBE.flaeche2;
}

function zeichneKernel() {
  const e = kEingang();
  const a = kAusgang();
  const x = kPos % K_N;
  const y = Math.floor(kPos / K_N);
  const z = R_KEIN.w / K_N;
  const k = KERNEL[kArt].k;

  panel(P_KEIN);
  zeigeBild(e.l, R_KEIN, true);
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(3.5);
  rect(R_KEIN.x + (x - 1) * z, R_KEIN.y + (y - 1) * z, 3 * z, 3 * z);

  panel(P_KRECHNUNG);
  const pix = [];
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      pix.push(pixelWert(e.b, x + i, y + j, 0));
    }
  }
  const prod = pix.map((v, i) => v * k[i]);
  const summe = prod.reduce((s, v) => s + v, 0);
  schreibe("Neun Pixel unter dem Rahmen", 801, 136, 14.5, FARBE.text, { h: CENTER, fett: true });
  dreimaldrei(726, 152, 50, pix, true);
  schreibe("mal Kernel", 801, 320, 14.5, FARBE.text, { h: CENTER, fett: true });
  dreimaldrei(R_KKERNEL.x, R_KKERNEL.y, 50, k, false, vorzeichenFarbe);
  k.forEach((_, n) => {
    const fx = R_KKERNEL.x + (n % 3) * 50;
    const fy = R_KKERNEL.y + Math.floor(n / 3) * 50;
    schreibe("−", fx + 9, fy + 41, 13, FARBE.grau, { h: CENTER });
    schreibe("+", fx + 41, fy + 41, 13, FARBE.grau, { h: CENTER });
  });
  schreibeAbsatz("Zahlen selbst ändern: Feld links anklicken − 1, rechts + 1", 560, 372, 150, 13.5, FARBE.grau);
  schreibe("gibt neun Produkte", 968, 226, 14, FARBE.text, { h: CENTER, fett: true });
  dreimaldrei(899, 244, 46, prod, false, vorzeichenFarbe);
  schreibe("zusammen", 968, 408, 14, FARBE.text, { h: CENTER, fett: true });
  schreibe(zahl(summe, 0), 968, 438, 24, FARBE.text, { h: CENTER, mono: true, fett: true });
  const teiler = kTeiler();
  const wert = summe / teiler;
  const gezeigt = Math.min(255, Math.abs(Math.round(wert)));
  const zeile = `${teiler > 1 ? `durch ${teiler} = ${zahl(wert, 0)}   ` : ""}Helligkeit im Ergebnis:`;
  schreibe(zeile, 566, 544, 15, FARBE.text, { fett: true });
  stroke(...FARBE.senf);
  strokeWeight(3);
  fill(gezeigt);
  rect(955, 520, 76, 48, 5);
  schreibe(String(gezeigt), 993, 544, 19, schriftAuf(gezeigt), { mono: true, fett: true, h: CENTER });
  schreibe(wert < 0 ? "Minus wird zu Plus, denn auch das ist eine Kante." : wert > 255 ? "Mehr als 255 geht nicht, der Rest wird abgeschnitten." : "Dann rückt der Rahmen ein Pixel weiter.", 566, 584, 13.5, FARBE.grau);

  panel(P_KAUS);
  feld(R_KAUS);
  const n = Math.floor(kFertig);
  const voll = Math.floor(n / K_N);
  const c = drawingContext;
  c.save();
  c.imageSmoothingEnabled = false;
  if (voll > 0) {
    c.drawImage(a.l, 0, 0, K_N, voll, R_KAUS.x, R_KAUS.y, R_KAUS.w, voll * z);
  }
  if (n % K_N > 0) {
    c.drawImage(a.l, 0, voll, n % K_N, 1, R_KAUS.x, R_KAUS.y + voll * z, (n % K_N) * z, z);
  }
  c.restore();
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(3.5);
  rect(R_KAUS.x + x * z - 1, R_KAUS.y + y * z - 1, z + 2, z + 2);

  panel(P_KWAHL);
  schreibe(KERNEL[kArt].name, 48, 738, 17, FARBE.text, { titel: true, fett: true });
  schreibeAbsatz(KERNEL[kArt].text, 48, 756, 470, 16, FARBE.text);
  schreibe("Warum das wichtig ist", 556, 738, 17, FARBE.text, { titel: true, fett: true });
  schreibeAbsatz("Ein Kernel beantwortet eine kleine Frage, zum Beispiel: Ist hier eine senkrechte Kante? Ein CNN stellt Hunderte solcher Fragen gleichzeitig. Welche Fragen nützlich sind, lernt es aus Beispielen.", 556, 756, 480, 16, FARBE.text);

  panel(P_KGROSS);
  zeigeBild(e.grossL, { x: 1100, y: 664, w: 206, h: 206 });
  zeigeBild(a.grossL, { x: 1346, y: 664, w: 206, h: 206 });
  pfeil(1312, 767, 1340, 767, FARBE.senf, 4, 13);
}
