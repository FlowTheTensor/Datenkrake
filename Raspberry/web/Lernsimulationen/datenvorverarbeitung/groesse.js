// =============================================================================
//  groesse.js – Video 5: das Kamerabild auf die Eingabegröße bringen
// =============================================================================
const P_GKAMERA = { x: 24, y: 84, w: 620, h: 500, titel: "Kamerabild wie beim Palettendetektor: 640 × 480 Pixel" };
const P_GEIN = { x: 660, y: 84, w: 500, h: 500, titel: "Eingabe für das Netz: immer quadratisch" };
const P_GNAH = { x: 1176, y: 84, w: 400, h: 500, titel: "Die kleine Krake ganz nah" };
const P_GART = { x: 24, y: 600, w: 1136, h: 284, titel: "Drei Wege zum Quadrat" };
const P_GGROSS = { x: 1176, y: 600, w: 400, h: 284, titel: "Wie groß?" };
const R_GKAMERA = { x: 54, y: 136, w: 560, h: 420 };
const R_GEIN = { x: 690, y: 134, w: 436, h: 436 };

// Rahmen im Kamerabild (Pixel)
const G_KRAKEN = [
  { name: "Krake", x: 236, y: 60, w: 270, h: 272 },
  { name: "Krake", x: 22, y: 218, w: 98, h: 99 },
];

// bild: Lage des ganzen Kamerabilds im Quadrat (0 bis 1), ei: Name in Edge Impulse
const G_WEGE = {
  strecken: { name: "Verzerren", ei: "Squash", bild: [0, 0, 1, 1], text: "Nichts geht verloren, aber alles wird in die Länge gezogen. Im Betrieb muss genauso verzerrt werden wie beim Training." },
  schneiden: { name: "Abschneiden", ei: "Fit shortest axis", bild: [-1 / 6, 0, 4 / 3, 1], text: "Keine Verzerrung und gute Auflösung. Was am Rand steht, sieht das Netz aber nie." },
  rand: { name: "Rand auffüllen", ei: "Fit longest axis", bild: [0, 0.125, 1, 0.75], text: "Alles bleibt drauf und in Form. Dafür gehen Pixel für graue Streifen weg. So macht es YOLO im Betrieb (Letterbox)." },
};

let gWeg = "rand";
let gN = 320;
let gT = 1;
const gSpeicher = {};

// Szene: Band, Holzpalette, große und kleine Krake
function gKamera() {
  return merke(gSpeicher, "kamera", 1, () => {
    const l = neueLeinwand(640, 480);
    const c = l.getContext("2d");
    const v = c.createLinearGradient(0, 0, 0, 480);
    v.addColorStop(0, "#d9dde0");
    v.addColorStop(1, "#c3c8cc");
    c.fillStyle = v;
    c.fillRect(0, 0, 640, 480);
    c.fillStyle = "#4b4f54";
    c.fillRect(0, 372, 640, 66);
    c.fillStyle = "#33363a";
    c.fillRect(0, 438, 640, 42);
    c.fillStyle = "#8a9097";
    for (let x = 16; x < 640; x += 48) {
      c.beginPath();
      c.arc(x, 405, 13, 0, 7);
      c.fill();
    }
    const palette = (x, y, w, h) => {
      c.fillStyle = "#c89b62";
      c.fillRect(x, y, w, h * 0.28);
      c.fillRect(x, y + h * 0.76, w, h * 0.24);
      c.fillStyle = "#94693a";
      for (const p of [0, 0.42, 0.84]) {
        c.fillRect(x + p * w, y + h * 0.28, w * 0.16, h * 0.48);
      }
    };
    palette(206, 330, 330, 44);
    palette(12, 316, 118, 18);
    // weißer Hintergrund verschwindet durch Malnehmen
    c.globalCompositeOperation = "multiply";
    c.imageSmoothingQuality = "high";
    c.drawImage(KRAKE_GROSS, 216, 48, 310, 310);
    c.drawImage(KRAKE_GROSS, 15, 214, 112, 112);
    return l;
  });
}

// Eingabebild n × n, so wie das Netz es bekommt
function gEingabe(weg, n) {
  return merke(gSpeicher, `${weg}/${n}`, 1, () => {
    const l = neueLeinwand(n, n);
    const c = l.getContext("2d");
    c.fillStyle = "rgb(114,114,114)";
    c.fillRect(0, 0, n, n);
    const [x, y, w, h] = G_WEGE[weg].bild;
    c.imageSmoothingQuality = "high";
    c.drawImage(gKamera(), x * n, y * n, w * n, h * n);
    return l;
  });
}

// Rahmen im Kamerabild → Rahmen in der Eingabe (0 bis 1), am Rand abgeschnitten
function gRahmen(k, bild) {
  const [x, y, w, h] = bild;
  const x0 = Math.max(0, x + (k.x / 640) * w);
  const y0 = Math.max(0, y + (k.y / 480) * h);
  const x1 = Math.min(1, x + ((k.x + k.w) / 640) * w);
  const y1 = Math.min(1, y + ((k.y + k.h) / 480) * h);
  return x1 - x0 > 0.001 && y1 - y0 > 0.001 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

function gWegWaehlen(id) {
  gWeg = id;
  gT = 0;
  laeuft = true;
}

const THEMA_GROESSE = {
  start() {
    gWeg = "rand";
    gN = 320;
    gT = 1;
  },
  spiel() {
    gT = 0;
    return true;
  },
  logik(dt) {
    gT = Math.min(1, gT + dt / 1.8);
    if (gT >= 1) {
      laeuft = false;
    }
  },
  schritt() {
    const ids = Object.keys(G_WEGE);
    gWegWaehlen(ids[(ids.indexOf(gWeg) + 1) % ids.length]);
  },
  greifen(mx, my) {
    Object.keys(G_WEGE).forEach((id, i) => {
      if (innen({ x: 40 + i * 372, y: 640, w: 360, h: 236 }, mx, my)) {
        gWegWaehlen(id);
      }
    });
    return null;
  },
  zeichne: zeichneGroesse,
};

function zeichneGroesse() {
  const weg = G_WEGE[gWeg];
  panel(P_GKAMERA);
  const r = R_GKAMERA;
  zeigeBild(gKamera(), r);
  const ms = r.w / 640;
  if (gWeg === "schneiden") {
    noStroke();
    fill(...FARBE.akzent, 90);
    rect(r.x, r.y, 80 * ms, r.h);
    rect(r.x + 560 * ms, r.y, 80 * ms, r.h);
  }
  G_KRAKEN.forEach((k) => {
    rahmenUm(r.x + k.x * ms, r.y + k.y * ms, k.w * ms, k.h * ms, FARBE.blau, k.name);
  });

  panel(P_GEIN);
  const q = R_GEIN;
  const c = drawingContext;
  if (gT >= 1) {
    zeigeBild(gEingabe(gWeg, gN), q, true);
  } else {
    // Bewegung vom Kamerabild zur fertigen Eingabe
    const t = weich(gT);
    const v = [0, 0.125, 1, 0.75].map((a, i) => a + (weg.bild[i] - a) * t);
    c.save();
    c.beginPath();
    c.rect(q.x, q.y, q.w, q.h);
    c.clip();
    c.fillStyle = `rgba(114,114,114,${t})`;
    c.fillRect(q.x, q.y, q.w, q.h);
    c.drawImage(gKamera(), q.x + v[0] * q.w, q.y + v[1] * q.h, v[2] * q.w, v[3] * q.h);
    c.restore();
    noFill();
    stroke(...FARBE.linie);
    strokeWeight(1);
    rect(q.x, q.y, q.w, q.h);
  }
  if (gT >= 1) {
    G_KRAKEN.forEach((k) => {
      const b = gRahmen(k, weg.bild);
      if (b) {
        rahmenUm(q.x + b.x * q.w, q.y + b.y * q.h, b.w * q.w, b.h * q.h, FARBE.blau);
      }
    });
  }

  panel(P_GNAH);
  const klein = gRahmen(G_KRAKEN[1], weg.bild);
  const bw = Math.max(1, Math.round(klein.w * gN));
  const bh = Math.max(1, Math.round(klein.h * gN));
  const f = 280 / Math.max(klein.w, klein.h);
  const ziel = { w: klein.w * f, h: klein.h * f };
  ziel.x = 1376 - ziel.w / 2;
  ziel.y = 274 - ziel.h / 2;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(gEingabe(gWeg, gN), klein.x * gN, klein.y * gN, klein.w * gN, klein.h * gN, ziel.x, ziel.y, ziel.w, ziel.h);
  c.restore();
  noFill();
  stroke(...FARBE.blau);
  strokeWeight(3);
  rect(ziel.x, ziel.y, ziel.w, ziel.h);
  schreibe(`${bw} × ${bh} Pixel`, 1376, 446, 20, FARBE.text, { mono: true, fett: true, h: CENTER });
  const kleinste = Math.min(bw, bh);
  schreibeAbsatz(gWeg === "schneiden"
    ? "Fast alles von ihr wurde abgeschnitten. Aus diesem Rest kann das Netz keine Krake mehr machen."
    : kleinste < 20
      ? "Mehr bleibt nicht übrig. So kleine Dinge übersieht ein Netz leicht. Hilfe: größere Eingabe oder Kamera näher heran."
      : kleinste < 45
        ? "Man erkennt noch, was es ist. Viel kleiner sollte sie nicht werden."
        : "Genug Pixel, um die kleine Krake sicher zu erkennen.", 1200, 476, 352, 15.5, FARBE.text);

  panel(P_GART);
  Object.keys(G_WEGE).forEach((id, i) => {
    const x = 40 + i * 372;
    const an = id === gWeg;
    stroke(...(an ? FARBE.senf : FARBE.linie));
    strokeWeight(an ? 3 : 1);
    fill(...FARBE.papier);
    rect(x, 644, 360, 226, 8);
    zeigeBild(gEingabe(id, 320), { x: x + 14, y: 692, w: 116, h: 116 });
    schreibe(G_WEGE[id].name, x + 14, 668, 17, FARBE.text, { titel: true, fett: true });
    schreibe(G_WEGE[id].ei, x + 346, 668, 13, FARBE.grau, { mono: true, h: RIGHT });
    schreibeAbsatz(G_WEGE[id].text, x + 142, 688, 206, 14, FARBE.text);
    schreibe(an ? "gewählt" : "anklicken", x + 72, 832, 13.5, an ? FARBE.senf : FARBE.grau, { h: CENTER, fett: an });
  });

  panel(P_GGROSS);
  reglerText("Eingabegröße", `${gN} × ${gN}`, 1200, 664, 1552);
  schreibe("Zahlen je Bild", 1200, 736, 15, FARBE.text, { fett: true });
  schreibe(tausender(gN * gN * 3), 1552, 736, 18, FARBE.akzent, { mono: true, fett: true, h: RIGHT });
  schreibeAbsatz("Doppelte Größe heißt vierfache Rechenarbeit. Auf dem Arduino UNO Q lieber klein anfangen, YOLO am PC nimmt meist 640. YOLO braucht Vielfache von 32.", 1200, 760, 352, 14.5, FARBE.text);
}
