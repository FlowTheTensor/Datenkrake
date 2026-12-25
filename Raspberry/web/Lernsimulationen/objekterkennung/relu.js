// =============================================================================
//  relu.js – Thema 3: ReLU bei einem Kantenfilter, Pooling und Verschieben
// =============================================================================
const P_PKERNEL = { x: 24, y: 84, w: 500, h: 500, titel: "1  Ergebnis eines Kantenfilters" };
const P_PRELU = { x: 540, y: 84, w: 500, h: 500, titel: "2  ReLU: Minus wird 0" };
const P_PPOOL = { x: 1056, y: 84, w: 520, h: 500, titel: "3  Max-Pooling: das Größte aus vier" };
const P_PKETTE = { x: 24, y: 600, w: 1080, h: 284, titel: "Dreimal hintereinander" };
const P_PWOZU = { x: 1120, y: 600, w: 456, h: 284, titel: "Wozu das gut ist" };
const M_N = 64; // Bildgröße der Kette
const M_ECKE = [36, 26]; // Ausschnitt 8 × 8 aus dem Kernel-Ergebnis

let mRelu = 1; // 0 vorher, 1 Minuszahlen sind weg
let mZahl = 16; // so viele Vierergruppen sind fertig
let mSchub = 0; // Krake um so viele Pixel verschoben
const mSpeicher = {};

// Krake um s Pixel nach rechts, Kernel „senkrechte Kanten“, dann dreimal ReLU und Pooling
function mKette(s) {
  return merke(mSpeicher, `k${s}`, 1, () => {
    const g = alsGrau(verkleinern(KRAKE, M_N, M_N));
    const b = { w: M_N, h: M_N, d: new Float32Array(g.d.length) };
    for (let y = 0; y < M_N; y++) {
      for (let x = 0; x < M_N; x++) {
        for (let k = 0; k < 3; k++) {
          b.d[(y * M_N + x) * 3 + k] = pixelWert(g, x - s, y, 0);
        }
      }
    }
    const f = falten(b, KANTE_SENKRECHT, 3);
    const roh = Float32Array.from({ length: M_N * M_N }, (_, i) => f.d[i * 3] / 4);
    let d = roh.map((v) => Math.max(0, v));
    let n = M_N;
    const stufen = [{ n, d }];
    for (let i = 0; i < 3; i++) {
      d = maxPooling(d, n, 1);
      n /= 2;
      stufen.push({ n, d });
    }
    return { l: alsLeinwand(b), roh, stufen, bilder: stufen.map((q) => kartenLeinwand(q.d, q.n, 1, 0, 255)) };
  });
}

// Wie stark ändert sich die Karte, wenn die Krake verschoben wird? 0 gar nicht
function mAenderung(stufe) {
  const a = mKette(0).stufen[stufe].d;
  const b = mKette(mSchub).stufen[stufe].d;
  let s = 0;
  let t = 0;
  for (let i = 0; i < a.length; i++) {
    s += Math.abs(a[i] - b[i]);
    t += a[i] + b[i];
  }
  return s / t;
}

const THEMA_RELU = {
  start() {
    mRelu = 1;
    mZahl = 16;
    mSchub = 0;
  },
  spiel() {
    if (mZahl >= 16) {
      mRelu = 0;
      mZahl = 0;
    }
    return true;
  },
  logik(dt) {
    if (mRelu < 1) {
      mRelu = Math.min(1, mRelu + dt / 2);
    } else {
      mZahl = Math.min(16, mZahl + dt * 1.6);
      if (mZahl >= 16) {
        laeuft = false;
      }
    }
  },
  schritt() {
    laeuft = false;
    if (mZahl >= 16) {
      mRelu = 0;
      mZahl = 0;
    } else if (mRelu < 1) {
      mRelu = 1;
    } else {
      mZahl = Math.floor(mZahl) + 1;
    }
  },
  greifen: () => null,
  zeichne: zeichneRelu,
};

// Zahlengitter; farbe(v) liefert [Hintergrund, Schrift]
function gitter(x, y, g, n, wert, farbe, groesse) {
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const v = wert(i, j);
      if (v === null) {
        continue;
      }
      const [h, s] = farbe(v, i, j);
      noStroke();
      fill(...h);
      rect(x + i * g + 1, y + j * g + 1, g - 2, g - 2, 3);
      schreibe(zahl(v, 0), x + (i + 0.5) * g, y + (j + 0.5) * g, groesse, s, { mono: true, fett: true, h: CENTER });
    }
  }
}

function zeichneRelu() {
  const k = mKette(0);
  const an = (i, j) => k.roh[(M_ECKE[1] + j) * M_N + M_ECKE[0] + i];
  const grau = (v) => {
    const h = begrenzen(v, 0, 255);
    return [[h, h, h], schriftAuf(h)];
  };
  const g = 52;
  panel(P_PKERNEL);
  gitter(66, 132, g, 8, an, (v) => (v < 0 ? [FARBE.rotFlaeche, FARBE.akzent] : grau(v)), 15);
  schreibe("Ausschnitt aus der Krake, unten gelb. Rot: Ergebnis negativ", 274, 566, 13.5, FARBE.grau, { h: CENTER });

  panel(P_PRELU);
  const t = weich(mRelu);
  gitter(582, 132, g, 8, (i, j) => (an(i, j) < 0 ? an(i, j) * (1 - t) : an(i, j)), (v, i, j) => {
    if (an(i, j) >= 0) {
      return grau(v);
    }
    return [mische(FARBE.rotFlaeche, [0, 0, 0], t), mische(FARBE.akzent, [255, 255, 255], t)];
  }, 15);
  schreibe("Behalten wird nur, was der Kernel gesucht hat.", 790, 566, 13.5, FARBE.grau, { h: CENTER });

  panel(P_PPOOL);
  const n = Math.floor(mZahl);
  const gross = 100;
  feld({ x: 1116, y: 136, w: 400, h: 400 });
  gitter(1116, 136, gross, 4, (i, j) => (j * 4 + i < n ? Math.max(0, an(2 * i, 2 * j), an(2 * i + 1, 2 * j), an(2 * i, 2 * j + 1), an(2 * i + 1, 2 * j + 1)) : null), grau, 22);
  if (n < 16 && mRelu >= 1) {
    const i = n % 4;
    const j = Math.floor(n / 4);
    noFill();
    stroke(...FARBE.senf);
    strokeWeight(4);
    rect(582 + i * 2 * g, 132 + j * 2 * g, 2 * g, 2 * g, 4);
    rect(1116 + i * gross, 136 + j * gross, gross, gross, 4);
    // der Sieger unter den vieren
    let best = [0, 0];
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      if (an(2 * i + a, 2 * j + b) > an(2 * i + best[0], 2 * j + best[1])) {
        best = [a, b];
      }
    }
    pfeil(582 + (2 * i + best[0] + 0.5) * g, 132 + (2 * j + best[1] + 0.5) * g, 1116 + (i + 0.5) * gross - 30, 136 + (j + 0.5) * gross, FARBE.senf, 3, 13);
  }
  schreibe("Aus 64 Zahlen werden 16.", 1316, 560, 14.5, FARBE.text, { h: CENTER, fett: true });

  panel(P_PKETTE);
  const v = mKette(mSchub);
  const xs = [48, 262, 476, 690, 904];
  zeigeBild(v.l, { x: xs[0], y: 646, w: 128, h: 128 }, true);
  schreibe("Bild 64 × 64", xs[0] + 64, 790, 13.5, FARBE.text, { h: CENTER });
  v.bilder.forEach((l, i) => {
    const x = xs[i + 1];
    zeigeBild(l, { x, y: 646, w: 128, h: 128 }, true);
    if (i === 0) {
      noFill();
      stroke(...FARBE.senf);
      strokeWeight(3);
      rect(x + (M_ECKE[0] + mSchub) * 2, 646 + M_ECKE[1] * 2, 16, 16);
    }
    pfeil(x - 78, 710, x - 10, 710, FARBE.senf, 3, 12);
    schreibe(i === 0 ? "Kernel" : "Pooling", x - 46, 694, 13, FARBE.grau, { h: CENTER });
    schreibe(`${v.stufen[i].n} × ${v.stufen[i].n}`, x + 64, 790, 13.5, FARBE.text, { h: CENTER });
    const a = mSchub === 0 ? 0 : mAenderung(i);
    schreibe(`${prozent(a, 0)} anders`, x + 64, 812, 14.5, a > 0.5 ? FARBE.akzent : a > 0 ? FARBE.gruen : FARBE.grau, { h: CENTER, fett: true });
  });
  schreibe("Krake verschieben", 48, 856, 14.5, FARBE.text, { fett: true });
  schreibe(`${mSchub} Pixel nach rechts`, 560, 856, 15, FARBE.text, { mono: true, fett: true });

  panel(P_PWOZU);
  schreibeAbsatz(mSchub === 0
    ? "Schieb die Krake mit dem Regler ein kleines Stück zur Seite. Wie stark ändern sich die vier Karten?"
    : "Die feine Karte sieht gleich ganz anders aus, obwohl es dieselbe Krake ist. Nach jedem Pooling stört das Verschieben weniger.", 1144, 648, 408, 16, FARBE.text);
  schreibeAbsatz("Außerdem bleibt nur ein Viertel der Zahlen übrig, und der nächste Kernel überblickt doppelt so viel vom Bild. Der Preis: Der genaue Ort geht verloren.", 1144, 748, 408, 16, FARBE.text);
  schreibe("Kernel, ReLU, Pooling: fertig ist eine CNN-Schicht.", 1144, 856, 14.5, FARBE.akzent, { fett: true });
}
