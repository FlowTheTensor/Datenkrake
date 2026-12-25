// =============================================================================
//  faltung.js – Thema 2: Faltung mit dem Mittelwertfilter, danach Max-Pooling
// =============================================================================
//  Kleine Zahlen zum Mitrechnen: Ein heller Pixel hat hier den Wert 9 statt 255.
// =============================================================================
const P_QBILD = { x: 24, y: 84, w: 500, h: 500, titel: "1  Bild: 10 × 10 Pixel" };
const P_QFALT = { x: 540, y: 84, w: 500, h: 500, titel: "2  Gefaltet mit dem Mittelwertfilter: 8 × 8" };
const P_QPOOL = { x: 1056, y: 84, w: 520, h: 500, titel: "3  Max-Pooling: 4 × 4" };
const P_QRECHNEN = { x: 24, y: 600, w: 760, h: 284, titel: "So wird gerechnet" };
const P_QTEXT = { x: 800, y: 600, w: 400, h: 284, titel: "Was dabei passiert" };
const P_QLINK = { x: 1216, y: 600, w: 360, h: 284, titel: "Zum Weiterschauen" };
const R_QBILD = { x: 74, y: 126, w: 400, h: 400 };
const R_QFALT = { x: 590, y: 126, w: 400, h: 400 };
const R_QPOOL = { x: 1116, y: 126, w: 400, h: 400 };
const Q_KRAKE = [
  "...####...",
  "..######.#",
  "..#.##.#..",
  "..######..",
  "..######..",
  "...####...",
  ".########.",
  "#.#.##.#.#",
  "#.#....#.#",
  ".#......#.",
];
const Q_ALLE = 64 + 16; // erst 64 Felder falten, dann 16 Felder Pooling

let qBild = [];
let qFertig = Q_ALLE; // so viele Felder sind ausgerechnet
let qWahl = 9; // dieses Feld wird unten vorgerechnet
let qMalen = 9;

function qKrake() {
  laeuft = false;
  qBild = Q_KRAKE.join("").split("").map((c) => (c === "#" ? 9 : 0));
}

function qStoerpixel() {
  laeuft = false;
  for (let n = 0, versuch = 0; n < 4 && versuch < 200; versuch++) {
    const i = Math.floor(Math.random() * 100);
    if (qBild[i] === 0) {
      qBild[i] = 9;
      n++;
    }
  }
}

// die neun Pixel unter dem Filter, wenn er für Feld i ausrechnet
function qNeun(i) {
  const x = i % 8;
  const y = Math.floor(i / 8);
  return Array.from({ length: 9 }, (_, k) => qBild[(y + Math.floor(k / 3)) * 10 + x + (k % 3)]);
}

function qFaltung() {
  return Array.from({ length: 64 }, (_, i) => qNeun(i).reduce((a, v) => a + v, 0) / 9);
}

function qVier(f, i) {
  const x = (i % 4) * 2;
  const y = Math.floor(i / 4) * 2;
  return [f[y * 8 + x], f[y * 8 + x + 1], f[y * 8 + x + 8], f[y * 8 + x + 9]];
}

const THEMA_FALTUNG = {
  start() {
    qKrake();
    qFertig = Q_ALLE;
    qWahl = 9;
  },
  spiel() {
    if (qFertig >= Q_ALLE) {
      qFertig = 0;
      qWahl = 0;
    }
    return true;
  },
  // die ersten Felder langsam zum Mitrechnen, danach zügig
  logik(dt) {
    const tempo = qFertig < 4 ? 0.7 : qFertig < 64 ? 9 : qFertig < 67 ? 0.6 : 3;
    qFertig = Math.min(Q_ALLE, qFertig + dt * tempo);
    qWahl = Math.min(Q_ALLE - 1, Math.floor(qFertig));
    if (qFertig >= Q_ALLE) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    qFertig = qFertig >= Q_ALLE ? 0 : Math.floor(qFertig) + 1;
    qWahl = Math.min(Q_ALLE - 1, qFertig);
  },
  greifen(mx, my) {
    if (innen(R_QBILD, mx, my)) {
      laeuft = false;
      const i = qZelle(R_QBILD, 10, mx, my);
      qMalen = qBild[i] ? 0 : 9;
      return "malen";
    }
    return innen(R_QFALT, mx, my) ? "falten" : innen(R_QPOOL, mx, my) ? "pool" : null;
  },
  ziehen(mx, my) {
    if (zieht === "malen") {
      if (innen(R_QBILD, mx, my)) {
        qBild[qZelle(R_QBILD, 10, mx, my)] = qMalen;
      }
      return;
    }
    laeuft = false;
    qFertig = Q_ALLE;
    qWahl = zieht === "falten" ? qZelle(R_QFALT, 8, mx, my) : 64 + qZelle(R_QPOOL, 4, mx, my);
  },
  zeichne: zeichneFaltung,
};

function qZelle(r, n, mx, my) {
  const x = begrenzen(Math.floor(((mx - r.x) / r.w) * n), 0, n - 1);
  const y = begrenzen(Math.floor(((my - r.y) / r.h) * n), 0, n - 1);
  return y * n + x;
}

function qGrau(v) {
  const h = (v / 9) * 255;
  return [[h, h, h], schriftAuf(h)];
}

function qRahmen(x, y, w) {
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(5);
  rect(x, y, w, w, 4);
}

function zeichneFaltung() {
  const f = qFaltung();
  const n = Math.floor(qFertig);
  const pool = qWahl >= 64;
  const i = pool ? qWahl - 64 : qWahl;
  const vier = pool ? qVier(f, i) : null;

  panel(P_QBILD);
  feld(R_QBILD);
  gitter(74, 126, 40, 10, (x, y) => qBild[y * 10 + x], qGrau, 14);
  panel(P_QFALT);
  feld(R_QFALT);
  gitter(590, 126, 50, 8, (x, y) => (y * 8 + x < n ? f[y * 8 + x] : null), qGrau, 17);
  schreibe("Feld anklicken: Unten steht die Rechnung dazu.", 790, 556, 13.5, FARBE.grau, { h: CENTER });
  panel(P_QPOOL);
  feld(R_QPOOL);
  gitter(1116, 126, 100, 4, (x, y) => (64 + y * 4 + x < n ? Math.max(...qVier(f, y * 4 + x)) : null), qGrau, 26);
  schreibe("Aus 64 Zahlen werden 16.", 1316, 556, 13.5, FARBE.grau, { h: CENTER });

  // Fenster und das Feld, in dem das Ergebnis landet
  if (pool) {
    const x = i % 4;
    const y = Math.floor(i / 4);
    qRahmen(590 + x * 100, 126 + y * 100, 100);
    qRahmen(1116 + x * 100, 126 + y * 100, 100);
  } else {
    const x = i % 8;
    const y = Math.floor(i / 8);
    qRahmen(74 + x * 40, 126 + y * 40, 120);
    qRahmen(590 + x * 50, 126 + y * 50, 50);
  }

  panel(P_QRECHNEN);
  if (pool) {
    const hoch = Math.max(...vier);
    const sieger = vier.indexOf(hoch);
    feld({ x: 60, y: 652, w: 128, h: 128 });
    gitter(60, 652, 64, 2, (x, y) => vier[y * 2 + x], qGrau, 24);
    qRahmen(60 + (sieger % 2) * 64, 652 + Math.floor(sieger / 2) * 64, 64);
    schreibe("vier Nachbarn", 124, 800, 14, FARBE.grau, { h: CENTER });
    pfeil(212, 716, 268, 716, FARBE.senf, 4, 14);
    feld({ x: 288, y: 676, w: 80, h: 80 });
    gitter(288, 676, 80, 1, () => hoch, qGrau, 32);
    schreibe("der größte", 328, 800, 14, FARBE.grau, { h: CENTER });
    schreibe(`Max(${vier.join(", ")}) = ${hoch}`, 412, 690, 20, FARBE.text, { mono: true, fett: true });
    schreibeAbsatz("Beim Pooling wird nichts gerechnet, nur verglichen. Das Fenster springt um zwei Felder weiter, jede Zahl kommt also genau einmal dran.", 412, 716, 348, 15, FARBE.text);
    schreibe("Gewichte gibt es beim Pooling nicht, also auch nichts zu lernen.", 60, 846, 15, FARBE.text);
    zeichneQText(true);
    return;
  }
  const neun = qNeun(i);
  const summe = neun.reduce((a, v) => a + v, 0);
  feld({ x: 60, y: 650, w: 132, h: 132 });
  gitter(60, 650, 44, 3, (x, y) => neun[y * 3 + x], qGrau, 18);
  schreibe("neun Pixel", 126, 800, 14, FARBE.grau, { h: CENTER });
  schreibe("×", 216, 716, 26, FARBE.text, { h: CENTER, fett: true });
  for (let k = 0; k < 9; k++) {
    noStroke();
    fill(...FARBE.senf, 60);
    rect(240 + (k % 3) * 44 + 1, 650 + Math.floor(k / 3) * 44 + 1, 42, 42, 3);
    schreibe("1/9", 262 + (k % 3) * 44, 672 + Math.floor(k / 3) * 44, 15, FARBE.text, { mono: true, fett: true, h: CENTER });
  }
  schreibe("Filter (Kernel)", 306, 800, 14, FARBE.grau, { h: CENTER });
  schreibe("Alle neun addieren, dann mal 1/9 (geteilt durch 9):", 412, 664, 15, FARBE.text);
  schreibe(neun.join("+"), 412, 694, 17, FARBE.text, { mono: true, fett: true });
  schreibe(`= ${summe}`, 600, 694, 17, FARBE.text, { mono: true, fett: true });
  schreibe(`${summe} : 9 = ${summe / 9}`, 412, 734, 26, FARBE.akzent, { mono: true, fett: true });
  schreibeAbsatz("Das ist der Durchschnitt der neun Pixel.", 412, 758, 348, 15, FARBE.text);
  schreibe("Ein Feld weiter rücken, wieder rechnen. Dieses Wandern heißt Faltung (Convolution).", 60, 846, 15, FARBE.text);
  zeichneQText(false);
}

function zeichneQText(pool) {
  panel(P_QTEXT);
  if (pool) {
    schreibeAbsatz("Von je vier Feldern bleibt nur das hellste. Die Karte wird viel kleiner, die Form der Krake bleibt grob erhalten.", 824, 646, 352, 15.5, FARBE.text);
    schreibeAbsatz("Der nächste Filter überblickt dadurch mit seinen 3 × 3 Feldern ein größeres Stück vom Bild.", 824, 736, 352, 15.5, FARBE.text);
  } else {
    schreibeAbsatz("Harte Kanten werden weich. Ein einzelner Störpixel wird von 9 auf höchstens 1 gedrückt. Am Rand fehlen Nachbarn, deshalb wird das Bild kleiner.", 824, 646, 352, 15.5, FARBE.text);
    schreibeAbsatz("Im CNN läuft es genauso. Dort stehen im Filter aber gelernte Zahlen statt überall 1/9.", 824, 756, 352, 15.5, FARBE.text);
  }
  schreibe("Pixel im Bild anklicken und selbst zeichnen", 824, 856, 14, FARBE.akzent, { fett: true });

  panel(P_QLINK);
  schreibeAbsatz("Der CNN Explainer zeigt Faltung, ReLU und Max-Pooling an einem Netz, das Fotos in zehn Arten einteilt. Entwickelt an der Georgia Tech und der Oregon State University.", 1240, 646, 312, 15.5, FARBE.text);
  schreibe("auf Englisch, braucht Internet", 1396, 852, 13.5, FARBE.grau, { h: CENTER });
}
