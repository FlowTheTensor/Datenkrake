// =============================================================================
//  abtasten.js – Thema 1: messen, speichern, und was dabei schiefgehen kann
// =============================================================================
const P_ABWELLE = { x: 24, y: 84, w: 1552, h: 400, titel: "Zehn Millisekunden Schall" };
const P_ABWAHL = { x: 24, y: 500, w: 768, h: 384, titel: "Ton und Abtastrate einstellen" };
const P_ABFALT = { x: 808, y: 500, w: 768, h: 384, titel: "Welcher Ton kommt beim Rechner an?" };
const R_ABWELLE = { x: 84, y: 160, w: 1462, h: 250 };
const R_ABFALT = { x: 880, y: 552, w: 660, h: 262 };
const AB_DAUER = 0.01; // Sekunden im Bild
const AB_MAX = 4000;

let abTon = 500;
let abRate = 4000;
let abT = 1;

// Ton, den die Messpunkte vortäuschen (mit Vorzeichen, damit die Welle durch die Punkte geht)
function gehoert(ton, rate) {
  return ton * 2 === rate ? 0 : ton - Math.round(ton / rate) * rate;
}

const THEMA_ABTASTEN = {
  start() {
    abTon = 500;
    abRate = 4000;
    abT = 1;
  },
  spiel() {
    abT = 0;
    return true;
  },
  logik(dt) {
    abT = Math.min(1, abT + dt / 5);
    if (abT >= 1) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    const naechste = abT >= 1 ? 0 : Math.floor(abT * AB_DAUER * abRate + 1e-6) + 1;
    abT = Math.min(1, (naechste + 0.001) / (AB_DAUER * abRate));
  },
  greifen() {
    return null;
  },
  zeichne: zeichneAbtasten,
};

function zeichneAbtasten() {
  const h = gehoert(abTon, abRate);
  const richtig = abTon * 2 < abRate;
  const farbe = richtig ? FARBE.gruen : FARBE.akzent;

  panel(P_ABWELLE);
  const r = R_ABWELLE;
  const e = ebene(r, [0, AB_DAUER], [-1.25, 1.25]);
  feld(r);
  stroke(...FARBE.linie);
  strokeWeight(1);
  line(...e.zu(0, 0), ...e.zu(AB_DAUER, 0));
  const sinus = (f, bis) => {
    const p = [];
    for (let px = 0; px <= r.w * bis; px++) {
      const t = (px / r.w) * AB_DAUER;
      p.push(e.zu(t, Math.sin(2 * Math.PI * f * t)));
    }
    return p;
  };
  linienzug(sinus(abTon, 1), FARBE.blau, 2, 0.75);
  if (abT > 0) {
    linienzug(sinus(h, abT), farbe, 4, 1);
  }
  const werte = [];
  for (let k = 0; k / abRate <= abT * AB_DAUER + 1e-9; k++) {
    const t = k / abRate;
    const v = Math.sin(2 * Math.PI * abTon * t);
    werte.push(v);
    if (abRate <= 8000) {
      stroke(...FARBE.senf, 150);
      strokeWeight(1.5);
      line(...e.zu(t, 0), ...e.zu(t, v));
    }
    punkt(...e.zu(t, v), abRate <= 8000 ? 13 : 9, FARBE.senf);
  }
  achsenUnten(r, [0, 2, 4, 6, 8, 10], (v) => e.zu(v / 1000, 0)[0], ["0", "2", "4", "6", "8", "10"], "Zeit in Millisekunden", 40);
  const legende = (x, f, s, rund) => {
    if (rund) {
      punkt(x + 12, 142, 13, f);
    } else {
      stroke(...f);
      strokeWeight(4);
      line(x, 142, x + 24, 142);
    }
    schreibe(s, x + 34, 142, 14.5, FARBE.text);
  };
  legende(84, FARBE.blau, `echter Ton, ${tausender(abTon)} Hz`);
  legende(330, FARBE.senf, "Messung", true);
  legende(480, farbe, `Welle durch die Messpunkte, ${tausender(Math.abs(h))} Hz`);

  panel(P_ABWAHL);
  schreibe("Ton", 46, 562, 15, FARBE.text, { fett: true });
  schreibe(`${tausender(abTon)} Hz`, 770, 562, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Abtastrate", 46, 612, 15, FARBE.text, { fett: true });
  schreibe(`${tausender(abRate)} Hz`, 770, 612, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Das speichert der Rechner:", 46, 706, 14.5, FARBE.grau);
  schreibe(werte.slice(0, 9).map((v) => zahl(v, 2)).join("  ") + (werte.length > 9 ? "  …" : ""), 46, 732, 16, FARBE.senf, { mono: true, fett: true });
  const t = h === 0 && !richtig
    ? "Jede Messung trifft genau einen Nulldurchgang. Der Rechner speichert lauter Nullen, für ihn ist es still."
    : richtig
      ? `Die Welle durch die Messpunkte ist der echte Ton. Das klappt, solange die Abtastrate mehr als doppelt so hoch ist wie der Ton: ${tausender(abRate)} Hz reicht für alle Töne unter ${tausender(abRate / 2)} Hz.`
      : `Zu selten gemessen. Die Punkte passen auch zu einem langsameren Ton, und genau den hört der Rechner: ${tausender(Math.abs(h))} statt ${tausender(abTon)} Hz. Dieser falsche Ton heißt Alias.`;
  schreibeAbsatz(t, 46, 764, 724, 16, FARBE.text);
  schreibe("Der Audio-Anomalieerkenner misst mit 16 000 Hz und hört so alles unter 8 000 Hz.", 46, 862, 13.5, FARBE.grau);

  panel(P_ABFALT);
  const q = R_ABFALT;
  const f = ebene(q, [0, AB_MAX], [0, AB_MAX]);
  feld(q);
  for (let v = 0; v <= AB_MAX; v += 1000) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(...f.zu(0, v), ...f.zu(AB_MAX, v));
    schreibe(tausender(v), q.x - 8, f.zu(0, v)[1], 13, FARBE.grau, { h: RIGHT });
  }
  achsenUnten(q, [0, 1000, 2000, 3000, 4000], (v) => f.zu(v, 0)[0], ["0", "1 000", "2 000", "3 000", "4 000"], "echter Ton in Hz", 40);
  push();
  translate(828, q.y + q.h / 2);
  rotate(-HALF_PI);
  schreibe("beim Rechner in Hz", 0, 0, 14, FARBE.text, { h: CENTER, fett: true });
  pop();
  const teil = (von, bis) => {
    const p = [];
    for (let v = von; v <= bis; v += 10) {
      p.push(f.zu(v, Math.abs(v - Math.round(v / abRate) * abRate)));
    }
    return p;
  };
  const knick = Math.min(AB_MAX, abRate / 2);
  linienzug(teil(0, knick), FARBE.gruen, 3, 1);
  if (knick < AB_MAX) {
    linienzug(teil(knick, AB_MAX), FARBE.akzent, 3, 1);
    stroke(...FARBE.neutral);
    strokeWeight(1.5);
    gestrichelt(true);
    line(f.zu(knick, 0)[0], q.y, f.zu(knick, 0)[0], q.y + q.h);
    gestrichelt(false);
    const rechts = knick > 2600;
    schreibe("halbe Abtastrate", f.zu(knick, 0)[0] + (rechts ? -8 : 8), q.y + 14, 13.5, FARBE.grau, { h: rechts ? RIGHT : LEFT });
  }
  punkt(...f.zu(abTon, Math.abs(h)), 17, farbe);
}
