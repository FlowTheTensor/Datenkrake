// =============================================================================
//  mel.js – Thema 4: Dreiecksfilter fassen das Spektrum zu Bändern zusammen
// =============================================================================
const P_MSPEK = { x: 24, y: 84, w: 1000, h: 410, titel: "Spektrum unter den Mel-Filtern" };
const P_MBAND = { x: 24, y: 510, w: 1000, h: 374, titel: "Ein Wert je Filter" };
const P_MKURVE = { x: 1040, y: 84, w: 536, h: 410, titel: "Gleiche Abstände für das Ohr" };
const P_MBILD = { x: 1040, y: 510, w: 536, h: 374, titel: "Aus 99 Fenstern werden wenige Zahlen" };
const R_MSPEK = { x: 84, y: 180, w: 916, h: 250 };
const R_MBAND = { x: 84, y: 560, w: 916, h: 262 };
const R_MKURVE = { x: 1112, y: 134, w: 440, h: 230 };
const R_MBILD = { x: 1072, y: 582, w: 260, h: 170 };
const M_LO = -65;
const M_HI = 15;

let mAnzahl = 20;
let mPos = 20; // so viele Filter sind schon ausgewertet
const mSpeicher = {};

function mBild() {
  const key = `${klang}/${mAnzahl}`;
  if (!mSpeicher[key]) {
    const spalten = mfeBild(KLAENGE[klang], mAnzahl);
    mSpeicher[key] = { key, spalten, zahlen: mittelUndStreuung(spalten) };
  }
  return mSpeicher[key];
}

const THEMA_MEL = {
  start() {
    mAnzahl = 20;
    mPos = mAnzahl;
  },
  spiel() {
    mPos = 0;
    return true;
  },
  logik(dt) {
    mPos = Math.min(mAnzahl, mPos + (dt * mAnzahl) / 12);
    if (mPos >= mAnzahl) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    mPos = mPos >= mAnzahl ? 1 : Math.floor(mPos) + 1;
  },
  greifen(mx, my) {
    return innen(R_MBAND, mx, my) ? "band" : null;
  },
  ziehen(mx) {
    laeuft = false;
    mPos = begrenzen(Math.floor(((mx - R_MBAND.x) / R_MBAND.w) * mAnzahl) + 1, 1, mAnzahl);
  },
  zeichne: zeichneMel,
};

function zeichneMel() {
  const farbe = klangFarbe(klang);
  const b = mBild();
  const ecken = melEcken(mAnzahl);
  const nr = begrenzen(Math.ceil(mPos), 1, mAnzahl); // aktueller Filter
  const teil = laeuft ? mPos - nr + 1 : 1;
  const spektrum = mittleresSpektrum(stuecke20ms(KLAENGE[klang]));

  panel(P_MSPEK);
  const r = R_MSPEK;
  feld(r);
  const zuX = (hz) => r.x + (hz / 8000) * r.w;
  const zuY = (v) => r.y + r.h - begrenzen((v - M_LO) / (M_HI - M_LO), 0, 1) * r.h;
  noStroke();
  fill(...farbe, 55);
  beginShape();
  vertex(r.x, r.y + r.h);
  spektrum.forEach((p, i) => {
    vertex(zuX(i * 31.25), zuY(dezibel(p)));
  });
  vertex(r.x + r.w, r.y + r.h);
  endShape(CLOSE);
  linienzug(spektrum.map((p, i) => [zuX(i * 31.25), zuY(dezibel(p))]), farbe, 2, 1);
  for (let m = 1; m <= mAnzahl; m++) {
    linienzug([[zuX(ecken[m - 1]), r.y + r.h], [zuX(ecken[m]), r.y + 18], [zuX(ecken[m + 1]), r.y + r.h]], FARBE.neutral, 1.2, 0.8);
  }
  fill(...FARBE.senf, 90);
  stroke(...FARBE.senf);
  strokeWeight(3);
  triangle(zuX(ecken[nr - 1]), r.y + r.h, zuX(ecken[nr]), r.y + 18, zuX(ecken[nr + 1]), r.y + r.h);
  for (const v of [-60, -40, -20, 0]) {
    schreibe(zahl(v, 0), r.x - 8, zuY(v), 13, FARBE.grau, { h: RIGHT });
  }
  achsenText("Stärke in dB", r, 44);
  achsenUnten(r, [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000], zuX, ["0", "1 000", "2 000", "3 000", "4 000", "5 000", "6 000", "7 000", "8 000"], "Tonhöhe in Hz", 38);

  panel(P_MBAND);
  const q = R_MBAND;
  feld(q);
  const wY = (v) => q.y + q.h - begrenzen((v - M_LO) / (M_HI + 10 - M_LO), 0, 1) * q.h;
  const bw = q.w / mAnzahl;
  for (const v of [-60, -40, -20, 0, 20]) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(q.x, wY(v), q.x + q.w, wY(v));
    schreibe(zahl(v, 0), q.x - 8, wY(v), 13, FARBE.grau, { h: RIGHT });
  }
  for (let m = 1; m <= mAnzahl; m++) {
    const aktiv = m === nr;
    if (m > nr) {
      continue;
    }
    const v = b.zahlen[m - 1];
    const y = q.y + q.h - (q.y + q.h - wY(v)) * (aktiv ? weich(teil) : 1);
    noStroke();
    fill(...(aktiv ? FARBE.senf : farbe));
    rect(q.x + (m - 1) * bw + bw * 0.1, y, bw * 0.8, q.y + q.h - y, 3, 3, 0, 0);
  }
  const jede = mAnzahl > 24 ? 5 : mAnzahl > 12 ? 2 : 1;
  for (let m = 1; m <= mAnzahl; m++) {
    if (m === 1 || m % jede === 0) {
      schreibe(String(m), q.x + (m - 0.5) * bw, q.y + q.h + 15, 13, FARBE.grau, { h: CENTER });
    }
  }
  schreibe("Nummer des Filters", q.x + q.w / 2, q.y + q.h + 38, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText("Band in dB", q, 44);
  marke(`Filter ${nr}: ${tausender(Math.round(ecken[nr - 1]))} bis ${tausender(Math.round(ecken[nr + 1]))} Hz, im Mittel ${zahl(b.zahlen[nr - 1], 1)} dB`, q.x + 10, q.y + 18, FARBE.senf);

  panel(P_MKURVE);
  const k = R_MKURVE;
  const oben = hzZuMel(8000);
  const ek = ebene(k, [0, 8000], [0, oben]);
  feld(k);
  for (let m = 1; m <= mAnzahl; m++) {
    const aktiv = m === nr;
    const [px, py] = ek.zu(ecken[m], (oben * m) / (mAnzahl + 1));
    stroke(...(aktiv ? FARBE.senf : FARBE.neutral), aktiv ? 255 : 110);
    strokeWeight(aktiv ? 3 : 1);
    line(k.x, py, px, py);
    line(px, py, px, k.y + k.h);
  }
  linienzug(Array.from({ length: 81 }, (_, i) => ek.zu(i * 100, hzZuMel(i * 100))), FARBE.blau, 3.5, 1);
  achsenUnten(k, [0, 2000, 4000, 6000, 8000], (v) => ek.zu(v, 0)[0], ["0 Hz", "2 000", "4 000", "6 000", "8 000"], "");
  for (const v of [0, 1000, 2000]) {
    schreibe(tausender(v), k.x - 8, ek.zu(0, v)[1], 13, FARBE.grau, { h: RIGHT });
  }
  achsenText("empfunden in Mel", k, 54);
  schreibeAbsatz("Nach oben gleiche Schritte, nach rechts immer größere: Tiefe Töne unterscheidet das Ohr feiner als hohe.", 1062, 398, 492, 14.5, FARBE.text);
  schreibe("Filter", 1062, 468, 14.5, FARBE.text, { fett: true });
  schreibe(String(mAnzahl), 1552, 468, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });

  panel(P_MBILD);
  const h = R_MBILD;
  schreibe("Klangbild", h.x, 564, 13.5, FARBE.text, { fett: true });
  schreibe("Mittelwert", 1348, 564, 13.5, FARBE.text, { fett: true });
  schreibe("Schwankung", 1460, 564, 13.5, FARBE.text, { fett: true });
  zeigeFarbbild(farbbild("mel", b.key, b.spalten, -60, 15), h, 1);
  const zh = h.h / mAnzahl;
  noStroke();
  for (let m = 0; m < mAnzahl; m++) {
    const y = h.y + h.h - (m + 1) * zh;
    fill(...(m === nr - 1 ? FARBE.senf : farbe));
    rect(1348, y, 96 * begrenzen((b.zahlen[m] - M_LO) / (25 - M_LO), 0.01, 1), zh * 0.85);
    rect(1460, y, 96 * begrenzen(b.zahlen[m + mAnzahl] / 14, 0.01, 1), zh * 0.85);
  }
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(2);
  rect(h.x - 2, h.y + h.h - nr * zh, h.w + 4, zh);
  schreibe("Zeit", h.x + h.w / 2, h.y + h.h + 14, 13, FARBE.grau, { h: CENTER });
  schreibe(`${mAnzahl} Mittelwerte + ${mAnzahl} Schwankungen = ${2 * mAnzahl} Merkmale`, 1062, 792, 15.5, FARBE.text, { fett: true });
  schreibeAbsatz(`Dieser Weg heißt MFE, mit 40 Filtern sind es 80 Merkmale. ${klang === "klopfen" ? "Beim Klopfen schwanken die hohen Bänder stark, weil es zwischen den Schlägen leise ist." : "Beim Klopfen lohnt der Blick auf die Schwankung."}`, 1062, 814, 492, 14.5, FARBE.text);
}
