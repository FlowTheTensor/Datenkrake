// =============================================================================
//  schwelle.js – Thema 7: vom Rohwert zum Alarm
// =============================================================================
const P_ZEIT = { x: 24, y: 84, w: 1552, h: 424, titel: "100 Sekunden am Förderband, jede halbe Sekunde ein Score (k-NN)" };
const P_ZROH = { x: 24, y: 524, w: 600, h: 360, titel: "Woher kommt die Zahl 1?" };
const P_ZWAHL = { x: 640, y: 524, w: 936, h: 360, titel: "Alarm einstellen" };
const R_ZEIT = { x: 84, y: 140, w: 1462, h: 300 };
const Z_ANZAHL = 200;
const Z_SCHADEN = 130; // ab diesem Fenster geht das Lager kaputt
const Z_STOERUNG = [[34, 36, "Husten"], [84, 85, "Tür"]];
const Z_MAX = 6;

const ZEITREIHE = (() => {
  const rnd = zufallsGenerator(60);
  const aus = [];
  for (let i = 0; i < Z_ANZAHL; i++) {
    let p = [30 + 5 * gaussZahl(rnd), 28 + 3.6 * gaussZahl(rnd)];
    if (Z_STOERUNG.some(([a, b]) => i >= a && i < b)) {
      p = [82, 46];
    }
    if (i >= Z_SCHADEN) {
      const t = Math.min(1, (i - Z_SCHADEN) / 45);
      p = [p[0] + 9 * t, p[1] + 26 * t];
    }
    aus.push({ p, roh: VERFAHREN.knn.v.roh(zuZ(p)), score: VERFAHREN.knn.v.score(zuZ(p)) });
  }
  return aus;
})();

let zSchwelle = 1;
let zGlatt = 1;
let zZeit = Z_ANZAHL;

function geglaettet(n) {
  return ZEITREIHE.map((_, i) => mittelwert(ZEITREIHE.slice(Math.max(0, i - n + 1), i + 1).map((q) => q.score)));
}

const THEMA_SCHWELLE = {
  start() {
    zSchwelle = 1;
    zGlatt = 1;
    zZeit = Z_ANZAHL;
  },
  spiel() {
    if (zZeit >= Z_ANZAHL) {
      zZeit = 0;
    }
    return true;
  },
  logik(dt) {
    zZeit = Math.min(Z_ANZAHL, zZeit + dt * 14);
    if (zZeit >= Z_ANZAHL) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    zZeit = zZeit >= Z_ANZAHL ? 1 : Math.floor(zZeit) + 1;
  },
  greifen(mx, my) {
    return innen(R_ZEIT, mx, my) ? "schwelle" : null;
  },
  zeichne: zeichneSchwelle,
};

function schwelleZiehen(my) {
  const e = ebene(R_ZEIT, [0, Z_ANZAHL], [0, Z_MAX]);
  zSchwelle = begrenzen(Math.round(e.von(0, my)[1] * 10) / 10, 0.3, 4);
}

// Fehlalarme vor dem Schaden (zusammenhängende Alarme zählen einmal), Verzögerung danach
function alarmBilanz(werte) {
  let fehl = 0;
  let an = false;
  for (let i = 0; i < Z_SCHADEN; i++) {
    const a = werte[i] >= zSchwelle;
    if (a && !an) {
      fehl++;
    }
    an = a;
  }
  const erkannt = werte.findIndex((v, i) => i >= Z_SCHADEN && v >= zSchwelle);
  return { fehl, erkannt };
}

function zeichneSchwelle() {
  panel(P_ZEIT);
  const r = R_ZEIT;
  const e = ebene(r, [0, Z_ANZAHL], [0, Z_MAX]);
  const g = geglaettet(zGlatt);
  const bis = Math.floor(zZeit);
  feld(r);
  noStroke();
  fill(...FARBE.akzent, 26);
  rect(e.zu(Z_SCHADEN, 0)[0], r.y, r.x + r.w - e.zu(Z_SCHADEN, 0)[0], r.h);
  for (let v = 0; v <= Z_MAX; v++) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(...e.zu(0, v), ...e.zu(Z_ANZAHL, v));
    schreibe(v, r.x - 10, e.zu(0, v)[1], 13, FARBE.grau, { h: RIGHT });
  }
  for (let s = 0; s <= 100; s += 10) {
    schreibe(s, e.zu(s * 2, 0)[0], r.y + r.h + 15, 13, FARBE.grau, { h: CENTER });
  }
  schreibe("Zeit in Sekunden", r.x + r.w / 2, r.y + r.h + 40, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText("Anomalie-Score", r, 38);
  // Alarmzeiten rot hinterlegen
  noStroke();
  fill(...FARBE.akzent, 90);
  for (let i = 0; i < bis; i++) {
    if (g[i] >= zSchwelle) {
      rect(e.zu(i, 0)[0], r.y + r.h - 9, r.w / Z_ANZAHL + 0.6, 9);
    }
  }
  const teil = (l) => l.slice(0, bis).map((v, i) => e.zu(i + 0.5, Math.min(Z_MAX, v)));
  if (bis > 0) {
    if (zGlatt > 1) {
      linienzug(teil(ZEITREIHE.map((q) => q.score)), FARBE.neutral, 1.5, 0.8);
    }
    linienzug(teil(g), FARBE.blau, 3, 1);
  }
  for (const [a, b, name] of Z_STOERUNG) {
    schreibe(name, e.zu((a + b) / 2, 0)[0], r.y + 14, 13.5, FARBE.text, { h: CENTER, fett: true });
  }
  schreibe("ab hier: Lager geht langsam kaputt", e.zu(Z_SCHADEN, 0)[0] + 10, r.y + 14, 13.5, FARBE.akzent, { fett: true });
  const y = e.zu(0, zSchwelle)[1];
  stroke(...FARBE.akzent);
  strokeWeight(2.5);
  line(r.x, y, r.x + r.w, y);
  marke(`Schwelle ${zahl(zSchwelle, 1)}`, r.x + 8, y - 13, FARBE.akzent);
  schreibe("Roter Streifen unten: Alarm", 1546, r.y + r.h + 40, 13.5, FARBE.grau, { h: RIGHT });
  if (innen(r, mausX(), mausY())) {
    cursor("ns-resize");
  }

  // Rohwert → Score am Beispiel des letzten gezeigten Fensters
  panel(P_ZROH);
  const v = VERFAHREN.knn.v;
  const stelle = Math.max(0, bis - 1);
  const w = ZEITREIHE[stelle];
  schreibeAbsatz("Aus den Rohwerten der 120 Trainingsaufnahmen entstehen zwei Marken: der mittlere Wert (Median) wird 0, der Wert, unter dem 99 % liegen, wird 1.", 46, 572, 556, 14.5, FARBE.text);
  zeichneVerteilung({ x: 60, y: 646, w: 530, h: 110 }, v.rohTraining, v, w.roh, "Rohwert: mittlerer Abstand");
  schreibe("Score = (Rohwert − Median) / (99-%-Wert − Median)", 46, 822, 14.5, FARBE.text, { mono: true, fett: true });
  schreibe(`= (${zahl(w.roh, 2)} − ${zahl(v.median, 2)}) / (${zahl(v.p99, 2)} − ${zahl(v.median, 2)}) = ${zahl((w.roh - v.median) / (v.p99 - v.median), 1)}`, 94, 850, 14.5, FARBE.text, { mono: true });

  panel(P_ZWAHL);
  schreibe("Schwelle", 664, 586, 14.5, FARBE.text, { fett: true });
  schreibe(zahl(zSchwelle, 1), 1160, 586, 17, FARBE.text, { mono: true, fett: true });
  schreibe("Glättung", 664, 634, 14.5, FARBE.text, { fett: true });
  schreibe(zGlatt === 1 ? "aus" : `${zGlatt} Fenster (${zahl(zGlatt / 2, 1)} s)`, 1160, 634, 17, FARBE.text, { mono: true, fett: true });
  const b = alarmBilanz(g);
  const kasten = (x, name, wert, farbe) => {
    noStroke();
    fill(...FARBE.papier);
    rect(x, 668, 430, 92, 10);
    schreibe(name, x + 18, 692, 14, FARBE.grau);
    schreibe(wert, x + 18, 730, 25, farbe, { titel: true, fett: true });
  };
  kasten(664, "Fehlalarme, bevor etwas kaputt ist", String(b.fehl), b.fehl ? FARBE.akzent : FARBE.gruen);
  const spaet = (b.erkannt - Z_SCHADEN) / 2;
  kasten(1112, "Schaden zum ersten Mal gemeldet", b.erkannt < 0 ? "gar nicht" : `nach ${zahl(spaet, 1)} s`, b.erkannt < 0 || spaet > 12 ? FARBE.akzent : FARBE.gruen);
  const t = b.fehl > 0 && zGlatt === 1
    ? "Ein kurzes Geräusch wie Husten löst sofort Alarm aus. Versuche es mit Glättung: Dann zählt der Durchschnitt der letzten Fenster, ein einzelner Ausschlag geht darin unter."
    : b.erkannt < 0
      ? "Kein Fehlalarm, aber auch der Schaden wird nicht gemeldet. Die Schwelle ist zu hoch."
      : b.fehl > 0
        ? "Noch immer Fehlalarme. Glättung und Schwelle zusammen verändern: Beides kostet meist Zeit, bis der echte Schaden gemeldet wird."
        : "Keine Fehlalarme, und der Schaden wird erkannt. Geht es auch schneller? Jede Einstellung ist ein Kompromiss zwischen Fehlalarm und zu spät.";
  schreibeAbsatz(t, 664, 790, 890, 15.5, FARBE.text);
}
