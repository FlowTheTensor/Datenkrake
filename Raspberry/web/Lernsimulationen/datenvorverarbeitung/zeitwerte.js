// =============================================================================
//  zeitwerte.js – Thema 6: sechs Kennzahlen aus der Wellenform
// =============================================================================
const P_ZWELLE = { x: 24, y: 84, w: 1552, h: 330, titel: "Eine Sekunde ausmessen" };
const P_ZNULL = { x: 24, y: 430, w: 460, h: 454, titel: "Nulldurchgänge zählen" };
const P_ZHISTO = { x: 500, y: 430, w: 460, h: 454, titel: "Wie oft kommt welcher Wert vor?" };
const P_ZTAFEL = { x: 976, y: 430, w: 600, h: 454, titel: "Sechs Zahlen im Vergleich mit dem Normalbetrieb" };
const R_ZWELLE = { x: 84, y: 136, w: 1040, h: 220 };
const R_ZNULL = { x: 46, y: 480, w: 416, h: 230 };
const R_ZHISTO = { x: 522, y: 480, w: 416, h: 230 };
const Z_FENSTER = 320; // 20 ms im Ausschnitt

let zAnteile = [0, 0.6, 0]; // Unwucht, Klopfen, Pfeifen
let zPos = RATE; // so viele Werte sind schon ausgemessen
let zKlang = null;

function zMischen() {
  zKlang = mischeGeraeusch(...zAnteile, 1);
}

function zAnhoeren() {
  tonSpielen("mischung", mischeGeraeusch(...zAnteile, 3), RATE, 2);
}

const THEMA_ZEIT = {
  start() {
    lerneNormal();
    zAnteile = [0, 0.6, 0];
    zPos = RATE;
    zMischen();
  },
  spiel() {
    if (zPos >= RATE) {
      zPos = 0;
    }
    return true;
  },
  logik(dt) {
    zPos = Math.min(RATE, zPos + (dt * RATE) / 7);
    if (zPos >= RATE) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    zPos = zPos >= RATE ? 1600 : Math.min(RATE, (Math.floor(zPos / 1600) + 1) * 1600);
  },
  greifen(mx, my) {
    return innen(R_ZWELLE, mx, my) ? "zeitpunkt" : null;
  },
  ziehen(mx) {
    laeuft = false;
    zPos = begrenzen(((mx - R_ZWELLE.x) / R_ZWELLE.w) * RATE, 400, RATE);
  },
  zeichne: zeichneZeit,
};

function zeichneZeit() {
  const n = Math.max(400, Math.floor(zPos));
  const x = zKlang.subarray(0, n);
  const w = zeitMerkmale(x);
  const rms = Math.pow(10, w[0] / 20);
  const m = mittelwert(x);

  panel(P_ZWELLE);
  const r = R_ZWELLE;
  const grenze = 0.5;
  const zuY = (v) => r.y + r.h / 2 - (v / grenze) * (r.h / 2);
  const zuX = (i) => r.x + (i / RATE) * r.w;
  feld(r);
  welle({ x: r.x, y: r.y, w: Math.round((r.w * n) / RATE), h: r.h }, zKlang, 0, n, grenze, FARBE.blau);
  noStroke();
  fill(...FARBE.gruen, 70);
  rect(r.x, zuY(rms), (r.w * n) / RATE, zuY(-rms) - zuY(rms));
  stroke(...FARBE.gruen);
  strokeWeight(2);
  line(r.x, zuY(rms), zuX(n), zuY(rms));
  line(r.x, zuY(-rms), zuX(n), zuY(-rms));
  let spitze = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(x[i] - m) > Math.abs(x[spitze] - m)) {
      spitze = i;
    }
  }
  punkt(zuX(spitze), zuY(x[spitze]), 15, FARBE.akzent);
  if (n < RATE) {
    stroke(...FARBE.senf);
    strokeWeight(3);
    line(zuX(n), r.y - 6, zuX(n), r.y + r.h + 6);
  }
  achsenUnten(r, [0, 0.2, 0.4, 0.6, 0.8, 1], (v) => zuX(v * RATE), ["0", "0,2", "0,4", "0,6", "0,8", "1 s"], "");
  achsenText("Ausschlag", r, 40);
  punkt(96, 392, 13, FARBE.akzent);
  schreibe(`Spitzenwert ${zahl(w[1], 2)}`, 110, 392, 14.5, FARBE.text);
  noStroke();
  fill(...FARBE.gruen);
  rect(268, 385, 24, 14, 3);
  schreibe(`typischer Ausschlag (Effektivwert) ${zahl(rms, 3)}`, 302, 392, 14.5, FARBE.text);
  schreibe(`Crest-Faktor = ${zahl(w[1], 3)} / ${zahl(rms, 3)} = ${zahl(w[2], 1)}`, 1124, 392, 15.5, FARBE.text, { h: RIGHT, mono: true, fett: true });
  schreibe("Fehler zumischen", 1160, 146, 15, FARBE.text, { fett: true });
  ["Unwucht", "Klopfen", "Pfeifen"].forEach((s, i) => {
    schreibe(s, 1160, 190 + i * 46, 14.5, FARBE.text);
    schreibe(prozent(zAnteile[i], 0), 1552, 190 + i * 46, 15, FARBE.text, { h: RIGHT, mono: true, fett: true });
  });

  // Nulldurchgänge: 20 ms vergrößert
  panel(P_ZNULL);
  const q = R_ZNULL;
  const a = Math.min(RATE - Z_FENSTER, Math.max(0, n - Z_FENSTER));
  feld(q);
  let hoch = 0;
  for (let i = a; i < a + Z_FENSTER; i++) {
    hoch = Math.max(hoch, Math.abs(zKlang[i]));
  }
  welle(q, zKlang, a, a + Z_FENSTER, hoch * 1.1, FARBE.blau, 2);
  let zaehler = 0;
  for (let i = a + 1; i < a + Z_FENSTER; i++) {
    const v0 = zKlang[i - 1] - m;
    const v1 = zKlang[i] - m;
    if (v0 >= 0 !== v1 >= 0) {
      zaehler++;
      punkt(q.x + ((i - 1 + v0 / (v0 - v1) - a) / Z_FENSTER) * q.w, q.y + q.h / 2, 11, FARBE.senf);
    }
  }
  schreibe("20 Millisekunden vergrößert", q.x, 728, 13.5, FARBE.grau);
  schreibe(`hier ${zaehler}, im Schnitt ${tausender(Math.round(w[3]))} pro Sekunde`, 46, 758, 15.5, FARBE.text, { fett: true });
  schreibeAbsatz("Hohe Töne kreuzen die Nulllinie oft, tiefe selten. Ein Pfeifen treibt die Zahl hoch, ein lautes tiefes Brummen drückt sie.", 46, 780, 416, 15, FARBE.text);

  // Verteilung der Werte gegen die Glockenkurve
  panel(P_ZHISTO);
  const h = R_ZHISTO;
  feld(h);
  const s = streuung(x);
  const koerbe = new Array(49).fill(0);
  for (let i = 0; i < n; i++) {
    const k = Math.round(((x[i] - m) / s) * 4) + 24;
    koerbe[begrenzen(k, 0, 48)]++;
  }
  const bw = h.w / 49;
  // Höhe als Logarithmus, sonst wären die seltenen großen Werte unsichtbar
  const hy = (anteil) => begrenzen((Math.log10(Math.max(anteil, 1e-9)) + 4.3) / 3.6, 0, 1) * h.h;
  noStroke();
  koerbe.forEach((c, k) => {
    fill(...(Math.abs(k - 24) > 12 ? FARBE.akzent : FARBE.blau));
    const v = hy(c / n);
    rect(h.x + k * bw + 1, h.y + h.h - v, bw - 2, v);
  });
  ausschnitt(h.x, h.y, h.w, h.h);
  linienzug(koerbe.map((_, k) => {
    const z = (k - 24) / 4;
    return [h.x + (k + 0.5) * bw, h.y + h.h - hy((0.25 * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI))];
  }), FARBE.senf, 3, 1);
  ausschnittEnde();
  [-6, -3, 0, 3, 6].forEach((v) => {
    schreibe(zahl(v, 0), h.x + (v * 4 + 24.5) * bw, h.y + h.h + 15, 13, FARBE.grau, { h: CENTER });
  });
  schreibe("in Streuungen", h.x + h.w, h.y + 14, 13, FARBE.grau, { h: RIGHT });
  schreibe(`Schiefe ${zahl(w[4], 2)}   Wölbung ${zahl(w[5], 2)}`, 522, 758, 15.5, FARBE.text, { fett: true });
  schreibeAbsatz("Senf ist eine Glockenkurve, sie hat Schiefe 0 und Wölbung 3. Seltene große Ausschläge (rot) machen die Wölbung groß. Die Höhe ist gestaucht, damit man sie sieht.", 522, 780, 416, 15, FARBE.text);

  panel(P_ZTAFEL);
  const wz = WEGE.zeit;
  const skala = { x: 1296, w: 256 };
  schreibe("Merkmal", 998, 484, 13.5, FARBE.grau);
  schreibe("Wert", 1270, 484, 13.5, FARBE.grau, { h: RIGHT });
  schreibe("Abstand vom Normalen", skala.x + skala.w / 2, 484, 13.5, FARBE.grau, { h: CENTER });
  let auff = 0;
  for (let j = 0; j < 6; j++) {
    const y = 516 + j * 46;
    const z = (w[j] - wz.mitte[j]) / wz.streu[j];
    const rot = Math.abs(z) > AUFFAELLIG;
    auff += rot ? 1 : 0;
    schreibe(ZEIT_NAMEN[j], 998, y, 14, FARBE.text, { fett: true });
    schreibe(j === 3 ? tausender(Math.round(w[j])) : zahl(w[j], j === 0 ? 1 : 2), 1270, y, 15.5, rot ? FARBE.akzent : FARBE.text, { mono: true, fett: true, h: RIGHT });
    const zx = (v) => skala.x + (begrenzen(v, -12, 12) / 24 + 0.5) * skala.w;
    stroke(...FARBE.neutral);
    strokeWeight(1.5);
    line(skala.x, y, skala.x + skala.w, y);
    noStroke();
    fill(...FARBE.gruen, 70);
    rect(zx(-3), y - 11, zx(3) - zx(-3), 22, 4);
    punkt(zx(z), y, 15, rot ? FARBE.akzent : FARBE.gruen);
    if (Math.abs(z) > 12) {
      schreibe(zahl(z, 0), zx(z) + (z > 0 ? -14 : 14), y - 1, 13, FARBE.akzent, { fett: true, mono: true, h: z > 0 ? RIGHT : LEFT });
    }
  }
  schreibe("Grün: so streuen 40 normale Aufnahmen (bis 3 Streuungen)", 998, 788, 13.5, FARBE.grau);
  schreibeAbsatz(n < RATE
    ? "Es wird noch gemessen. Am Anfang springen die Zahlen, mit mehr Messwerten werden sie ruhig."
    : auff === 0
      ? "Alle sechs Zahlen liegen im üblichen Bereich."
      : `${auff} von 6 Zahlen ${auff === 1 ? "ist" : "sind"} auffällig. Kurze Schläge heben Spitzenwert, Crest-Faktor und Wölbung. Ein lautes Brummen senkt Crest-Faktor und Wölbung.`, 998, 808, 556, 15, FARBE.text);
}
