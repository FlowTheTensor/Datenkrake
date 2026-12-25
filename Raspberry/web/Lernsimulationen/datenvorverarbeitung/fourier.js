// =============================================================================
//  fourier.js – Thema 3: mit Testtönen herausfinden, was im Gemisch steckt
// =============================================================================
//  Das Fenster ist 40 ms lang. Alle Testtöne passen mit ganzen Schwingungen
//  hinein (Vielfache von 25 Hz), deshalb hebt sich Fremdes genau auf.
// =============================================================================
const P_FOTEST = { x: 24, y: 84, w: 1000, h: 400, titel: "Gemisch mal Testton" };
const P_FOSPEK = { x: 24, y: 500, w: 1000, h: 384, titel: "Ergebnis: das Spektrum" };
const P_FOWAHL = { x: 1040, y: 84, w: 536, h: 400, titel: "Gemisch und Testton einstellen" };
const P_FOMOTOR = { x: 1040, y: 500, w: 536, h: 384, titel: "Dasselbe am Motor" };
const R_FO1 = { x: 84, y: 152, w: 916, h: 122 };
const R_FO2 = { x: 84, y: 318, w: 916, h: 122 };
const R_FOSPEK = { x: 84, y: 552, w: 916, h: 268 };
const R_FOMOTOR = { x: 1100, y: 594, w: 452, h: 150 };
const FO_TOENE = [100, 250, 400];
const FO_ANZAHL = 20;
const FO_DAUER = 0.04;
const FO_PUNKTE = 400;

let foStaerke = [1, 0.5, 0.7];
let foTest = 3; // Nummer des Testtons, 1 … 20
let foT = 1; // wie weit das Fenster schon ausgewertet ist
let foBekannt = [];

function foSignal(t) {
  return FO_TOENE.reduce((s, f, i) => s + foStaerke[i] * Math.sin(2 * Math.PI * f * t), 0);
}

// doppelter Durchschnitt von Gemisch mal Testton: ergibt die Stärke des Tons
function foErgebnis(nr, anteil) {
  let s = 0;
  const n = Math.max(1, Math.round(FO_PUNKTE * anteil));
  for (let i = 0; i < n; i++) {
    const t = (i / FO_PUNKTE) * FO_DAUER;
    s += foSignal(t) * Math.sin(2 * Math.PI * nr * 25 * t);
  }
  return (2 * s) / FO_PUNKTE;
}

function foTestStellen(nr) {
  laeuft = false;
  foTest = nr;
  foT = 1;
  foBekannt[nr] = true;
}

const THEMA_FOURIER = {
  start() {
    foStaerke = [1, 0.5, 0.7];
    foBekannt = [];
    foTestStellen(3);
  },
  spiel() {
    if (foTest >= FO_ANZAHL && foT >= 1) {
      foBekannt = [];
      foTest = 1;
      foT = 0;
    } else if (foT >= 1 && foBekannt.filter(Boolean).length === 1) {
      foBekannt = [];
      foTest = 1;
      foT = 0;
    }
    return true;
  },
  logik(dt) {
    // die ersten Testtöne langsam, damit man das Aufsummieren sieht
    foT += dt / (foTest <= 4 ? 1.6 : 0.7);
    if (foT >= 1) {
      foBekannt[foTest] = true;
      if (foTest >= FO_ANZAHL) {
        foT = 1;
        laeuft = false;
      } else {
        foTest++;
        foT = 0;
      }
    }
  },
  schritt() {
    foTestStellen((foTest % FO_ANZAHL) + 1);
  },
  greifen(mx, my) {
    return innen(R_FOSPEK, mx, my) ? "testton" : null;
  },
  ziehen(mx) {
    foTestStellen(begrenzen(Math.round(((mx - R_FOSPEK.x) / R_FOSPEK.w) * 21), 1, FO_ANZAHL));
  },
  zeichne: zeichneFourier,
};

function zeichneFourier() {
  const hz = foTest * 25;
  const wert = foErgebnis(foTest, foT);
  panel(P_FOTEST);
  const e1 = ebene(R_FO1, [0, FO_DAUER], [-2.3, 2.3]);
  const e2 = ebene(R_FO2, [0, FO_DAUER], [-2.3, 2.3]);
  schreibe("Gemisch", 84, 136, 14.5, FARBE.blau, { fett: true });
  schreibe(`Testton ${hz} Hz`, 170, 136, 14.5, FARBE.senf, { fett: true });
  schreibe("Beide malgenommen: Flächen oben zählen plus, unten minus", 84, 302, 14.5, FARBE.text, { fett: true });
  const gemisch = [];
  const test = [];
  for (const [r, e] of [[R_FO1, e1], [R_FO2, e2]]) {
    feld(r);
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(...e.zu(0, 0), ...e.zu(FO_DAUER, 0));
  }
  const c = drawingContext;
  c.save();
  const null2 = e2.zu(0, 0)[1];
  for (let px = 0; px <= R_FO1.w; px++) {
    const t = (px / R_FO1.w) * FO_DAUER;
    const g = foSignal(t);
    const s = Math.sin(2 * Math.PI * hz * t);
    gemisch.push(e1.zu(t, g));
    test.push(e1.zu(t, s));
    if (px / R_FO1.w <= foT) {
      const y = e2.zu(t, g * s)[1];
      c.fillStyle = rgb(g * s >= 0 ? FARBE.gruen : FARBE.akzent, 0.75);
      c.fillRect(R_FO2.x + px, Math.min(y, null2), 1.2, Math.abs(y - null2));
    }
  }
  c.restore();
  linienzug(test, FARBE.senf, 2, 1);
  linienzug(gemisch, FARBE.blau, 3, 1);
  achsenUnten(R_FO2, [0, 0.01, 0.02, 0.03, 0.04], (v) => e2.zu(v, 0)[0], ["0", "10", "20", "30", "40 ms"], "");

  panel(P_FOSPEK);
  const r = R_FOSPEK;
  feld(r);
  const zuX = (n) => r.x + (n / 21) * r.w;
  const zuY = (v) => r.y + r.h - (v / 1.25) * r.h;
  for (const v of [0, 0.5, 1]) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(r.x, zuY(v), r.x + r.w, zuY(v));
    schreibe(zahl(v, 1), r.x - 10, zuY(v), 13, FARBE.grau, { h: RIGHT });
  }
  for (let n = 1; n <= FO_ANZAHL; n++) {
    const aktiv = n === foTest;
    const v = aktiv ? wert : foBekannt[n] ? foErgebnis(n, 1) : null;
    if (aktiv) {
      noStroke();
      fill(...FARBE.senf, 45);
      rect(zuX(n) - 21, r.y, 42, r.h);
    }
    if (v !== null) {
      noStroke();
      fill(...(aktiv ? FARBE.senf : FARBE.blau));
      const y = zuY(begrenzen(v, 0, 1.25));
      rect(zuX(n) - 14, y, 28, r.y + r.h - y, 3, 3, 0, 0);
      circle(zuX(n), r.y + r.h, 6);
      if (v > 0.05) {
        schreibe(zahl(v, 2), zuX(n), y - 12, 13.5, FARBE.text, { h: CENTER, mono: true, fett: true });
      }
    } else {
      schreibe("?", zuX(n), r.y + r.h - 16, 15, FARBE.neutral, { h: CENTER, fett: true });
    }
    schreibe(String(n * 25), zuX(n), r.y + r.h + 15, 13, aktiv ? FARBE.text : FARBE.grau, { h: CENTER, fett: aktiv });
  }
  schreibe("Testton in Hz", r.x + r.w / 2, r.y + r.h + 40, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText("Stärke des Tons", r, 44);

  panel(P_FOWAHL);
  FO_TOENE.forEach((f, i) => {
    schreibe(`Ton ${f} Hz`, 1062, 144 + i * 42, 14.5, FARBE.text, { fett: true });
    schreibe(zahl(foStaerke[i], 1), 1552, 144 + i * 42, 16, FARBE.blau, { mono: true, fett: true, h: RIGHT });
  });
  schreibe("Testton", 1062, 278, 14.5, FARBE.senf, { fett: true });
  schreibe(`${hz} Hz`, 1552, 278, 16, FARBE.senf, { mono: true, fett: true, h: RIGHT });
  noStroke();
  fill(...FARBE.papier);
  rect(1062, 304, 492, 56, 8);
  schreibe("Durchschnitt mal zwei =", 1080, 332, 15, FARBE.text);
  schreibe(zahl(wert, 2), 1536, 332, 23, foT >= 1 && wert > 0.05 ? FARBE.gruen : FARBE.text, { mono: true, fett: true, h: RIGHT });
  const treffer = foT >= 1 && wert > 0.05;
  schreibeAbsatz(foT < 1
    ? "Die Flächen werden von links nach rechts zusammengezählt."
    : treffer
      ? `Treffer: ${hz} Hz steckt im Gemisch. Beide schwingen im Takt, die Fläche oben überwiegt. Heraus kommt genau die eingestellte Stärke.`
      : `${hz} Hz ist nicht dabei. Plus und Minus heben sich auf, es bleibt null.`, 1062, 378, 492, 15.5, FARBE.text);

  panel(P_FOMOTOR);
  const q = R_FOMOTOR;
  feld(q);
  const p = leistungsspektrum(KLAENGE[klang]);
  const lo = -60;
  const hi = 5;
  const pkt = p.map((v, i) => [q.x + (i / 256) * q.w, q.y + q.h - begrenzen((dezibel(v) - lo) / (hi - lo), 0, 1) * q.h]);
  linienzug(pkt, klangFarbe(klang), 2, 1);
  schreibe("0 dB", q.x - 6, q.y + q.h - ((0 - lo) / (hi - lo)) * q.h, 13, FARBE.grau, { h: RIGHT });
  schreibe("−60", q.x - 6, q.y + q.h, 13, FARBE.grau, { h: RIGHT });
  achsenUnten(q, [0, 2, 4, 6, 8], (v) => q.x + (v / 8) * q.w, ["0", "2", "4", "6", "8 kHz"], "");
  schreibeAbsatz("Hier sind es 512 Messwerte und Testtöne bis 8 000 Hz. Die FFT (schnelle Fourier-Transformation) teilt die Rechnung geschickt auf: rund 2 300 statt 262 000 Multiplikationen. Sie prüft auch um eine Viertelschwingung verschobene Testtöne, damit der Startzeitpunkt egal ist.", 1062, 776, 492, 14, FARBE.text);
}
