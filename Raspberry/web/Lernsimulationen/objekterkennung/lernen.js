// =============================================================================
//  lernen.js – Thema 7: Training und Inferenz an einem Mini-CNN
// =============================================================================
//  Das Netz lernt hier wirklich, live im Browser. Es ist so klein, dass man
//  zuschauen kann: 24 × 24 Pixel, 6 Filter mit 3 × 3 × 3 Gewichten, ReLU, von
//  jeder Karte der stärkste Treffer, daraus Prozente für drei Arten.
// =============================================================================
const P_LTRAIN = { x: 24, y: 84, w: 920, h: 400, titel: "Training: Das Netz lernt aus Bildern mit Etikett" };
const P_LINF = { x: 960, y: 84, w: 616, h: 400, titel: "Inferenz: Das Netz wendet an, was es gelernt hat" };
const P_LKURVE = { x: 24, y: 500, w: 600, h: 384, titel: "Der Fehler wird kleiner" };
const P_LGEWICHT = { x: 640, y: 500, w: 304, h: 384, titel: "Ein einzelnes Gewicht" };
const P_LTAFEL = { x: 960, y: 500, w: 616, h: 384, titel: "Der Unterschied auf einen Blick" };
const R_LKURVE = { x: 92, y: 556, w: 508, h: 190 };
const R_LGEWICHT = { x: 700, y: 640, w: 224, h: 130 };

const L_N = 24;
const L_F = 6;
const L_RATE = 0.03; // Lernrate
const L_RUNDE = 600; // so viele Bilder lernt „Abspielen“ am Stück
const L_TEMPO = { langsam: "Schritt für Schritt", mittel: "10 Bilder/s", schnell: "60 Bilder/s" };

let lNetz = null;
let lStartNetz = null;
let lTempo = "langsam";
let lT = 0; // 0 Bild, 1 vorwärts, 2 vergleichen, 3 Gewichte ändern
let lNr = 0; // so viele Bilder sind gelernt
let lZiel = L_RUNDE;
let lRest = 0;
let lBild = null;
let lVor = null; // Vorhersage zum Trainingsbild, vor der Änderung
let lVerlauf = [];
let lQuote = [];
let lSpur = []; // das beobachtete Gewicht nach jedem Bild
let lNeu = null; // Bild für die Inferenz
let lNeuNr = 0;
let lStand = "jetzt";
let lPruef = null;

// ein Ding auf leerem Grund, bei gleicher Nummer immer dasselbe Bild
function lMale(nr) {
  const rnd = zufallsGenerator(nr * 7919 + 13);
  const art = Math.floor(rnd() * 3);
  const l = neueLeinwand(96, 96);
  const c = l.getContext("2d", { willReadFrequently: true });
  const w = Math.round(150 + rnd() * 80);
  c.fillStyle = `rgb(${w},${w + 3},${w + 6})`;
  c.fillRect(0, 0, 96, 96);
  const o = { art: ARTEN[art], x: 0, y: 0, g: [66, 78, 62][art] * (0.75 + rnd() * 0.35) };
  const [, , b, h] = dingRahmen(o);
  o.x = b / 2 + 3 + rnd() * (90 - b);
  o.y = h + 3 + rnd() * (90 - h);
  zeichneDing(c, o);
  const v = verkleinern(ausLeinwand(l), L_N, L_N);
  const hell = 0.7 + rnd() * 0.4;
  v.d = v.d.map((x) => begrenzen(Math.round(x * hell), 0, 255));
  return { art, d: Float32Array.from(v.d, (x) => x / 127.5 - 1), l: alsLeinwand(v) };
}

function lNeuesNetz() {
  const rnd = zufallsGenerator(4);
  const zufall = (n, s) => Float32Array.from({ length: n }, () => gaussZahl(rnd) * s);
  return { w: zufall(L_F * 27, 0.16), b: new Float32Array(L_F).fill(0.1), v: zufall(L_F * 3, 0.3), c: new Float32Array(3) };
}

function lKopie(n) {
  return { w: n.w.slice(), b: n.b.slice(), v: n.v.slice(), c: n.c.slice() };
}

// vorwärts: Faltung, ReLU, stärkster Treffer je Karte, Prozente
function lVorwaerts(n, d) {
  const hoch = new Float32Array(L_F);
  const ort = new Int32Array(L_F).fill(-1);
  for (let f = 0; f < L_F; f++) {
    for (let y = 0; y < L_N - 2; y++) {
      for (let x = 0; x < L_N - 2; x++) {
        let s = n.b[f];
        let i = f * 27;
        for (let j = 0; j < 3; j++) {
          const z = ((y + j) * L_N + x) * 3;
          for (let k = 0; k < 9; k++) {
            s += n.w[i++] * d[z + k];
          }
        }
        if (s > hoch[f]) {
          hoch[f] = s;
          ort[f] = y * L_N + x;
        }
      }
    }
  }
  const roh = [0, 1, 2].map((a) => {
    let s = n.c[a];
    for (let f = 0; f < L_F; f++) {
      s += n.v[a * L_F + f] * hoch[f];
    }
    return s;
  });
  const m = Math.max(...roh);
  const e = roh.map((r) => Math.exp(r - m));
  const summe = e[0] + e[1] + e[2];
  const p = e.map((v) => v / summe);
  return { hoch, ort, p, sieger: p.indexOf(Math.max(...p)) };
}

// rückwärts: jedes Gewicht ein wenig in die Richtung, in der der Fehler sinkt
function lRueckwaerts(n, bild, r) {
  const fehler = r.p.map((p, a) => p - (a === bild.art ? 1 : 0));
  for (let f = 0; f < L_F; f++) {
    let g = 0;
    for (let a = 0; a < 3; a++) {
      g += fehler[a] * n.v[a * L_F + f];
      n.v[a * L_F + f] -= L_RATE * fehler[a] * r.hoch[f];
    }
    if (r.ort[f] >= 0) {
      n.b[f] -= L_RATE * g;
      for (let i = 0; i < 27; i++) {
        n.w[f * 27 + i] -= L_RATE * g * bild.d[(r.ort[f] + Math.floor(i / 9) * L_N) * 3 + (i % 9)];
      }
    }
  }
  for (let a = 0; a < 3; a++) {
    n.c[a] -= L_RATE * fehler[a];
  }
}

function lFehler(r, art) {
  return -Math.log(Math.max(1e-6, r.p[art]));
}

function lPruefen() {
  lPruef = lPruef || Array.from({ length: 90 }, (_, i) => lMale(900000 + i));
  const richtig = lPruef.filter((b) => lVorwaerts(lNetz, b.d).sieger === b.art).length;
  lQuote.push([lNr, richtig / lPruef.length]);
}

function lNaechstesBild() {
  lBild = lMale(1 + lNr);
  lVor = lVorwaerts(lNetz, lBild.d);
  lT = 0;
}

// Schritt 4: genau einmal je Bild
function lLerne() {
  lRueckwaerts(lNetz, lBild, lVor);
  lNr++;
  lVerlauf.push(lFehler(lVor, lBild.art));
  lSpur.push(lNetz.w[L_GEWICHT]);
  if (lNr % 10 === 0) {
    lPruefen();
  }
}
const L_GEWICHT = 13; // Filter 1, mittleres Feld, Grün

function lWeiter(t) {
  if (lT < 3 && t >= 3) {
    lLerne();
  }
  if (t >= 4) {
    lNaechstesBild();
  } else {
    lT = t;
  }
}

function lNeuesBild() {
  lNeuNr++;
  lNeu = lMale(500000 + lNeuNr);
}

const THEMA_LERNEN = {
  start() {
    lNetz = lNeuesNetz();
    lStartNetz = lKopie(lNetz);
    lNr = 0;
    lZiel = L_RUNDE;
    lRest = 0;
    lVerlauf = [];
    lQuote = [];
    lSpur = [lNetz.w[L_GEWICHT]];
    lStand = "jetzt";
    lTempo = "langsam";
    lNeuNr = 0;
    lNeuesBild();
    lPruefen();
    lNaechstesBild();
  },
  spiel() {
    if (lNr >= lZiel) {
      lZiel = lNr + L_RUNDE;
    }
    return true;
  },
  logik(dt) {
    if (lTempo === "langsam") {
      lWeiter(lT + dt * 0.7);
      return;
    }
    lRest += dt * (lTempo === "mittel" ? 10 : 60);
    while (lRest >= 1) {
      lRest--;
      if (lT >= 3) {
        lNaechstesBild();
      }
      lWeiter(3);
      if (lNr >= lZiel) {
        laeuft = false;
        lRest = 0;
      }
    }
  },
  schritt() {
    laeuft = false;
    lWeiter(Math.floor(lT + 1e-6) + 1);
  },
  greifen: () => null,
  ziehen() {},
  zeichne: zeichneLernen,
};

// die sechs Filter als kleine Farbbilder, grau heißt Gewicht null
function lZeigeFilter(n, x, y, g, abstand) {
  noStroke();
  for (let f = 0; f < L_F; f++) {
    const fx = x + (f % 3) * (3 * g + abstand);
    const fy = y + Math.floor(f / 3) * (3 * g + abstand);
    for (let i = 0; i < 9; i++) {
      const c = [0, 1, 2].map((k) => begrenzen(128 + n.w[f * 27 + i * 3 + k] * 230, 0, 255));
      fill(...c);
      rect(fx + (i % 3) * g, fy + Math.floor(i / 3) * g, g + 0.5, g + 0.5);
    }
  }
}

function lBalken(r, x, y, w, richtig) {
  ARTEN.forEach((art, a) => {
    const yy = y + a * 48;
    schreibe(ART_NAME[art], x, yy, 15, FARBE.text, { fett: true });
    schreibe(r ? prozent(r.p[a], 0) : "?", x + w, yy, 15, FARBE.text, { mono: true, fett: true, h: RIGHT });
    noStroke();
    fill(...FARBE.flaeche2);
    rect(x, yy + 12, w, 14, 4);
    if (r) {
      fill(...artFarbe(art));
      rect(x, yy + 12, Math.max(3, w * r.p[a]), 14, 4);
    }
    if (richtig === a) {
      noFill();
      stroke(...FARBE.gruen);
      strokeWeight(3);
      rect(x - 9, yy - 14, w + 18, 46, 6);
    }
  });
}

function lNummer(nr, text, x, y, an, farbe) {
  noStroke();
  fill(...(an ? farbe : FARBE.flaeche2));
  circle(x + 11, y, 24);
  schreibe(String(nr), x + 11, y + 0.5, 13.5, an ? [255, 255, 255] : FARBE.grau, { h: CENTER, fett: true });
  schreibe(text, x + 30, y, 15, an ? FARBE.text : FARBE.grau, { fett: an });
}

function lEtikett(text, cx, y, farbe, voll) {
  stroke(...farbe);
  strokeWeight(2);
  if (voll) {
    fill(...farbe);
  } else {
    noFill();
    gestrichelt(true);
  }
  rect(cx - 76, y, 152, 30, 6);
  gestrichelt(false);
  schreibe(text, cx, y + 15, 15, voll ? [255, 255, 255] : FARBE.grau, { h: CENTER, fett: true });
}

function zeichneLernen() {
  const phase = Math.floor(lT + 1e-6);
  const schnell = laeuft && lTempo !== "langsam";
  const an = (p) => schnell || phase === p;

  // --- Training: hin und zurück ---
  panel(P_LTRAIN);
  lNummer(1, "Bild mit Etikett", 48, 142, an(0), FARBE.blau);
  zeigeBild(lBild.l, { x: 48, y: 166, w: 170, h: 170 }, true);
  lEtikett(ART_NAME[ARTEN[lBild.art]], 133, 346, FARBE.gruen, true);

  lNummer(2, "Vorwärts rechnen", 314, 142, an(1), FARBE.blau);
  pfeil(230, 252, 300, 252, an(1) ? FARBE.blau : FARBE.linie, 6, 18);
  feld({ x: 314, y: 166, w: 236, h: 170 });
  lZeigeFilter(lNetz, 333, 182, 20, 9);
  schreibe("Netz mit 6 Filtern, 189 Gewichte", 432, 322, 13, FARBE.grau, { h: CENTER });
  pfeil(562, 252, 632, 252, an(1) ? FARBE.blau : FARBE.linie, 6, 18);

  lNummer(3, "Mit dem Etikett vergleichen", 650, 142, an(2), FARBE.blau);
  const zeigt = schnell || phase >= 1;
  lBalken(zeigt ? lVor : null, 660, 186, 250, schnell || phase >= 2 ? lBild.art : undefined);
  const f = lFehler(lVor, lBild.art);
  if (schnell || phase >= 2) {
    schreibe("Fehler", 660, 352, 15, FARBE.text, { fett: true });
    schreibe(zahl(f, 2), 910, 352, 22, f > 0.7 ? FARBE.akzent : FARBE.gruen, { mono: true, fett: true, h: RIGHT });
  }

  // der Rückweg: nur beim Training
  const rot = an(3) ? FARBE.akzent : FARBE.linie;
  noFill();
  stroke(...rot);
  strokeWeight(6);
  line(785, 376, 785, 412);
  line(785, 412, 432, 412);
  pfeil(432, 412, 432, 344, rot, 6, 18);
  lNummer(4, "Rückwärts: Gewichte ein wenig ändern", 454, 440, an(3), FARBE.akzent);
  schreibe(`${tausender(lNr)} ${lNr === 1 ? "Bild" : "Bilder"} gelernt`, 48, 440, 18, FARBE.text, { titel: true, fett: true });

  // --- Inferenz: nur hin ---
  panel(P_LINF);
  const netz = lStand === "jetzt" ? lNetz : lStartNetz;
  const r = lVorwaerts(netz, lNeu.d);
  schreibe("neues Bild", 1056, 142, 15, FARBE.text, { fett: true, h: CENTER });
  zeigeBild(lNeu.l, { x: 984, y: 166, w: 144, h: 144 }, true);
  lEtikett("kein Etikett", 1056, 320, FARBE.neutral, false);
  pfeil(1138, 238, 1172, 238, FARBE.blau, 5, 14);
  schreibe("Gewichte fest", 1252, 142, 15, FARBE.text, { fett: true, h: CENTER });
  feld({ x: 1182, y: 166, w: 140, h: 144 });
  lZeigeFilter(netz, 1193, 190, 12, 5);
  schreibe(lStand === "jetzt" ? "dieselben Filter" : "zufällige Filter", 1252, 286, 13, FARBE.grau, { h: CENTER });
  pfeil(1332, 238, 1366, 238, FARBE.blau, 5, 14);
  schreibe("Antwort", 1462, 142, 15, FARBE.text, { fett: true, h: CENTER });
  lBalken(r, 1380, 180, 164);
  const ok = r.sieger === lNeu.art;
  schreibe(`„${ART_NAME[ARTEN[r.sieger]]}“`, 1462, 336, 20, FARBE.text, { titel: true, fett: true, h: CENTER });
  schreibe(ok ? "stimmt ✓" : `falsch ✗ Es ist eine ${ART_NAME[ARTEN[lNeu.art]]}.`, 1462, 362, 13.5, ok ? FARBE.gruen : FARBE.akzent, { fett: true, h: CENTER });
  schreibe("Kein Rückweg: Das Netz lernt hier nichts dazu, auch nicht aus Fehlern.", 984, 394, 14.5, FARBE.text);

  zeichneLKurve();
  zeichneLGewicht(schnell || phase === 3);
  zeichneLTafel();
}

function zeichneLKurve() {
  panel(P_LKURVE);
  const r = R_LKURVE;
  feld(r);
  const bis = Math.max(L_RUNDE, lZiel);
  const e = ebene(r, [0, bis], [0, 2]);
  for (const v of [0, 0.5, 1, 1.5, 2]) {
    const y = e.zu(0, v)[1];
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(r.x, y, r.x + r.w, y);
    schreibe(zahl(v, 1), r.x - 8, y, 13, FARBE.grau, { h: RIGHT });
  }
  for (const v of teilstriche(0, bis, 6).liste) {
    schreibe(tausender(v), e.zu(v, 0)[0], r.y + r.h + 14, 13, FARBE.grau, { h: CENTER });
  }
  achsenText("Fehler", r, 44);
  schreibe("gelernte Bilder", r.x + r.w, r.y + r.h + 34, 14, FARBE.text, { h: RIGHT, fett: true });
  // Mittel über die letzten 20 Bilder, einzelne Bilder als Punkte
  const mittel = [];
  let s = 0;
  noStroke();
  fill(...FARBE.akzent, 60);
  lVerlauf.forEach((v, i) => {
    s += v - (i >= 20 ? lVerlauf[i - 20] : 0);
    const [x, y] = e.zu(i + 1, Math.min(2, v));
    if (i % Math.ceil(lVerlauf.length / 600) === 0) {
      circle(x, y, 4);
    }
    mittel.push(e.zu(i + 1, Math.min(2, s / Math.min(20, i + 1))));
  });
  if (mittel.length > 1) {
    linienzug(mittel, FARBE.akzent, 3);
  }
  if (!lVerlauf.length) {
    schreibe("Noch nichts gelernt. „Abspielen“ startet das Training.", r.x + r.w / 2, r.y + r.h / 2, 15, FARBE.grau, { h: CENTER });
  }
  // Legende rechts oben, dort ist die Kurve längst unten
  noStroke();
  fill(...FARBE.akzent, 110);
  circle(r.x + 274, r.y + 20, 7);
  schreibe("Fehler bei einem einzelnen Bild", r.x + 292, r.y + 20, 13.5, FARBE.text);
  stroke(...FARBE.akzent);
  strokeWeight(3);
  line(r.x + 264, r.y + 42, r.x + 284, r.y + 42);
  schreibe("Durchschnitt der letzten 20", r.x + 292, r.y + 42, 13.5, FARBE.text);
  const jetzt = lQuote[lQuote.length - 1][1];
  schreibe(`Von 90 nie gelernten Bildern erkennt es ${Math.round(jetzt * 90)} richtig.`, 48, 806, 16, FARBE.text, { fett: true });
}

function zeichneLGewicht(aendert) {
  panel(P_LGEWICHT);
  const neu = lSpur[lSpur.length - 1];
  const alt = lSpur[Math.max(0, lSpur.length - 2)];
  schreibe("Filter 1, mittleres Feld, Grün", 664, 552, 14, FARBE.grau);
  const reihe = [["am Anfang", zahl(lSpur[0], 4), FARBE.text], ["letzte Änderung", (neu - alt >= 0 ? "+" : "") + zahl(neu - alt, 4), aendert ? FARBE.akzent : FARBE.text], ["jetzt", zahl(neu, 4), FARBE.text]];
  reihe.forEach(([name, wert, farbe], i) => {
    schreibe(name, 664, 576 + i * 22, 14.5, FARBE.text, { fett: i === 2 });
    schreibe(wert, 924, 576 + i * 22, 15, farbe, { mono: true, fett: true, h: RIGHT });
  });
  const r = R_LGEWICHT;
  feld(r);
  const hoch = Math.max(0.2, ...lSpur.map(Math.abs)) * 1.1;
  const e = ebene(r, [0, Math.max(L_RUNDE, lZiel)], [-hoch, hoch]);
  const y0 = e.zu(0, 0)[1];
  stroke(...FARBE.linie);
  strokeWeight(1);
  line(r.x, y0, r.x + r.w, y0);
  schreibe("0", r.x - 8, y0, 13, FARBE.grau, { h: RIGHT });
  if (lSpur.length > 1) {
    linienzug(lSpur.map((v, i) => e.zu(i, v)), FARBE.blau, 2.5);
  }
  schreibeAbsatz("Fast jedes Bild verschiebt es ein winziges Stück. Bei der Inferenz bleibt diese Linie waagerecht.", 664, 786, 260, 14.5, FARBE.text);
}

function zeichneLTafel() {
  panel(P_LTAFEL);
  const zeilen = [
    ["Wann?", "vorher, einmal", "danach, bei jedem Kamerabild"],
    ["Bilder", "viele, mit Etikett", "eins, ohne Etikett"],
    ["Rechenweg", "vorwärts und zurück", "nur vorwärts"],
    ["Gewichte", "ändern sich", "bleiben fest"],
    ["Ergebnis", "ein fertiges Modell", "eine Antwort"],
    ["Wo?", "PC oder Cloud", "Arduino UNO Q am Band"],
  ];
  schreibe("Training", 1088, 554, 16, FARBE.akzent, { titel: true, fett: true });
  schreibe("Inferenz", 1304, 554, 16, FARBE.blau, { titel: true, fett: true });
  zeilen.forEach(([was, t, i], n) => {
    const y = 584 + n * 33;
    if (n % 2 === 0) {
      noStroke();
      fill(...FARBE.papier);
      rect(976, y - 16, 584, 33, 5);
    }
    schreibe(was, 984, y, 14.5, FARBE.text, { fett: true });
    schreibe(t, 1088, y, 15, FARBE.text);
    schreibe(i, 1304, y, 15, FARBE.text);
  });
  schreibeAbsatz("Beispiel: Edge Impulse trainiert in der Cloud. Auf den Arduino kommen danach nur die fertigen Gewichte. Auch das große Netz in den anderen Themen ist längst trainiert, mit 7600 gezeichneten Szenen. Dort siehst du nur noch Inferenz.", 984, 790, 568, 15, FARBE.text);
}
