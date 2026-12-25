// =============================================================================
//  netz.js – ein kleines, echtes CNN zum Zuschauen (ohne Bibliothek)
// =============================================================================
//  Fünf Faltungen mit 3 × 3-Filtern, nach den ersten drei je ein Max-Pooling:
//    96 × 96 × 3 → 48 × 48 × 8 → 24 × 24 × 16 → 12 × 12 × 24 → 12 × 12 × 32 → 12 × 12 × 32
//  Darauf sitzen zwei Köpfe: FOMO (Klasse je Feld) und YOLO (Rahmen je Feld).
//  Die Gewichte stehen in netz-daten.js, trainiert mit 7600 Szenen aus szene.js.
// =============================================================================
const KANAELE = [3, 8, 16, 24, 32, 32];
const RASTER = 12;
const FELD = 8; // Pixel je Rasterfeld
let GEWICHTE = null; // je Schicht { k, w, b, ein, aus }
let ZUFALLSNETZ = null;

function entpacke(text) {
  const roh = atob(text);
  return Int8Array.from({ length: roh.length }, (_, i) => (roh.charCodeAt(i) << 24) >> 24);
}

function ladeNetz() {
  GEWICHTE = NETZ_DATEN.map((s) => ({ k: s.k, ein: s.ein, aus: s.aus, w: Float32Array.from(entpacke(s.w), (v, i) => v * s.f[i % s.aus]), b: s.b }));
  // dasselbe Netz vor dem Training: nur Zufallszahlen
  const rnd = zufallsGenerator(4);
  ZUFALLSNETZ = GEWICHTE.map((s) => ({ ...s, w: s.w.map(() => gaussZahl(rnd) * Math.sqrt(2 / (s.k * s.k * s.ein))), b: s.b.map(() => 0) }));
}

// Karten liegen zeilenweise, je Feld alle Kanäle hintereinander
function schichtRechnen(e, n, s, relu) {
  const a = new Float32Array(n * n * s.aus);
  const m = (s.k - 1) / 2;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const z = (y * n + x) * s.aus;
      for (let o = 0; o < s.aus; o++) {
        a[z + o] = s.b[o];
      }
      for (let j = 0; j < s.k; j++) {
        const yy = y + j - m;
        if (yy < 0 || yy >= n) {
          continue;
        }
        for (let i = 0; i < s.k; i++) {
          const xx = x + i - m;
          if (xx < 0 || xx >= n) {
            continue;
          }
          const q = (yy * n + xx) * s.ein;
          let g = (j * s.k + i) * s.ein * s.aus;
          for (let c = 0; c < s.ein; c++) {
            const v = e[q + c];
            if (v === 0) {
              g += s.aus;
              continue;
            }
            for (let o = 0; o < s.aus; o++) {
              a[z + o] += v * s.w[g++];
            }
          }
        }
      }
      if (relu) {
        for (let o = 0; o < s.aus; o++) {
          if (a[z + o] < 0) {
            a[z + o] = 0;
          }
        }
      }
    }
  }
  return a;
}

function maxPooling(e, n, k) {
  const h = n / 2;
  const a = new Float32Array(h * h * k);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < h; x++) {
      for (let c = 0; c < k; c++) {
        const p = (2 * y * n + 2 * x) * k + c;
        a[(y * h + x) * k + c] = Math.max(e[p], e[p + k], e[p + n * k], e[p + n * k + k]);
      }
    }
  }
  return a;
}

// b: Bild { w: 96, h: 96, d }. Ergebnis: alle Zwischenkarten und beide Köpfe
function netzRechnen(b, gewichte) {
  const g = gewichte || GEWICHTE;
  let x = b.d.map((v) => v / 255);
  let n = NETZ_N;
  const karten = [];
  for (let i = 0; i < 5; i++) {
    x = schichtRechnen(x, n, g[i], true);
    if (i < 3) {
      x = maxPooling(x, n, g[i].aus);
      n /= 2;
    }
    karten.push({ n, k: g[i].aus, d: x });
  }
  return { karten, fomo: schichtRechnen(x, n, g[5], false), yolo: schichtRechnen(x, n, g[6], false) };
}

function weichMax(a, von, anzahl) {
  let hoch = -Infinity;
  for (let i = 0; i < anzahl; i++) {
    hoch = Math.max(hoch, a[von + i]);
  }
  const e = Array.from({ length: anzahl }, (_, i) => Math.exp(a[von + i] - hoch));
  const s = e.reduce((p, v) => p + v, 0);
  return e.map((v) => v / s);
}

// FOMO: je Feld die Sicherheit für jede Art (ohne Hintergrund)
function fomoRaster(r) {
  return Array.from({ length: RASTER * RASTER }, (_, i) => weichMax(r.fomo, i * 4, 4).slice(1));
}

// Benachbarte Felder derselben Art zu einem Treffer zusammenfassen, Mitte = Schwerpunkt
function fomoTreffer(raster, schwelle) {
  const treffer = [];
  for (let a = 0; a < 3; a++) {
    const frei = raster.map((f) => f[a] >= schwelle && f[a] === Math.max(...f));
    for (let i = 0; i < frei.length; i++) {
      if (!frei[i]) {
        continue;
      }
      const stapel = [i];
      frei[i] = false;
      const t = { art: ARTEN[a], x: 0, y: 0, s: 0, p: 0, felder: [] };
      while (stapel.length) {
        const f = stapel.pop();
        const fx = f % RASTER;
        const fy = Math.floor(f / RASTER);
        const w = raster[f][a];
        t.x += (fx + 0.5) * FELD * w;
        t.y += (fy + 0.5) * FELD * w;
        t.s += w;
        t.p = Math.max(t.p, w);
        t.felder.push(f);
        for (let j = Math.max(0, fy - 1); j <= Math.min(RASTER - 1, fy + 1); j++) {
          for (let k = Math.max(0, fx - 1); k <= Math.min(RASTER - 1, fx + 1); k++) {
            if (frei[j * RASTER + k]) {
              frei[j * RASTER + k] = false;
              stapel.push(j * RASTER + k);
            }
          }
        }
      }
      t.x /= t.s;
      t.y /= t.s;
      treffer.push(t);
    }
  }
  return treffer;
}

// YOLO: je Feld ein Vorschlag { art, p, r: [x, y, b, h], feld }
function yoloVorschlaege(r) {
  const liste = [];
  for (let i = 0; i < RASTER * RASTER; i++) {
    const z = i * 8;
    const y = r.yolo;
    const k = weichMax(y, z + 5, 3);
    const a = k.indexOf(Math.max(...k));
    const w = 24 * Math.exp(y[z + 3]);
    const h = 24 * Math.exp(y[z + 4]);
    const cx = ((i % RASTER) + 0.5 + y[z + 1]) * FELD;
    const cy = (Math.floor(i / RASTER) + 0.5 + y[z + 2]) * FELD;
    liste.push({ art: ARTEN[a], p: k[a] / (1 + Math.exp(-y[z])), r: [cx - w / 2, cy - h / 2, w, h], feld: i });
  }
  return liste.sort((p, q) => q.p - p.p);
}

// Doppelte aussortieren (Non-Maximum Suppression). Jeder Schritt wird gemerkt.
function doppelteWeg(liste, grenze) {
  const offen = liste.slice();
  const behalten = [];
  const schritte = [];
  while (offen.length) {
    const b = offen.shift();
    behalten.push(b);
    const weg = [];
    for (let i = offen.length - 1; i >= 0; i--) {
      if (offen[i].art === b.art && ueberlappung(offen[i].r, b.r) > grenze) {
        weg.push(offen[i]);
        offen.splice(i, 1);
      }
    }
    schritte.push({ b, weg });
  }
  return { behalten, schritte };
}
