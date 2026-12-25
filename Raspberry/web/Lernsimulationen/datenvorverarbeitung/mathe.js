// =============================================================================
//  mathe.js – Geräusche und Merkmale (ohne p5)
// =============================================================================
//  Aus 16000 Messwerten pro Sekunde werden wenige, aussagekräftige Zahlen.
//  Alle fünf Wege rechnen genauso wie merkmale.py im Audio-Anomalieerkenner:
//    mfe, mfcc, spectral, fft, zeit
//  Die Geräusche sind künstlich erzeugt (Motor eines Förderbands).
// =============================================================================
const RATE = 16000;

function mittelwert(l) {
  let s = 0;
  for (let i = 0; i < l.length; i++) {
    s += l[i];
  }
  return s / l.length;
}

function streuung(l) {
  const m = mittelwert(l);
  let s = 0;
  for (let i = 0; i < l.length; i++) {
    s += (l[i] - m) ** 2;
  }
  return Math.sqrt(s / l.length);
}

function dezibel(x) {
  return Math.max(-100, 10 * Math.log10(Math.max(x, 1e-30)));
}

// -----------------------------------------------------------------------------
// Geräusche
// -----------------------------------------------------------------------------
const GERAEUSCHE = [
  { id: "normal", name: "Normal", text: "Motor und Getriebe laufen gleichmäßig." },
  { id: "unwucht", name: "Unwucht", text: "Starkes, tiefes Brummen mit 50 Hz." },
  { id: "klopfen", name: "Klopfen", text: "Zwölf kurze Schläge pro Sekunde, wie bei einem Schaden im Lager." },
  { id: "pfeifen", name: "Pfeifen", text: "Zusätzlicher hoher Ton bei 3 000 Hz, wie bei einem trockenen Lager." },
];

function erzeugeGeraeusch(art, startwert, sekunden) {
  const rnd = zufallsGenerator(startwert);
  const n = Math.round(RATE * (sekunden || 1));
  const x = new Float64Array(n);
  const laut = 1 + 0.06 * gaussZahl(rnd);
  // Grundton mit Obertönen (Motor) und Getriebeton
  const toene = [[50, 0.05], [100, 0.035], [150, 0.02], [420, 0.03], [840, 0.014]].map(([f, a]) => [f * (1 + 0.004 * gaussZahl(rnd)), a * laut * (1 + 0.08 * gaussZahl(rnd)), rnd() * 2 * Math.PI]);
  if (art === "unwucht") {
    toene[0][1] += 0.16;
  }
  if (art === "pfeifen") {
    toene.push([3000, 0.03, 0]);
  }
  const rausch = 0.011 * (1 + 0.05 * gaussZahl(rnd));
  let tief = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let v = 0;
    for (let j = 0; j < toene.length; j++) {
      v += toene[j][1] * Math.sin(2 * Math.PI * toene[j][0] * t + toene[j][2]);
    }
    const w = gaussZahl(rnd);
    tief = 0.6 * tief + 0.4 * w; // tiefes Rauschen etwas stärker als hohes
    x[i] = v + rausch * (tief * 1.4 + 0.3 * w);
  }
  if (art === "klopfen") {
    schlaege(x, 12, 0.3, rnd);
  }
  // wie in einer WAV-Datei: ganze Zahlen von −32768 bis 32767
  for (let i = 0; i < n; i++) {
    x[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 32768))) / 32768;
  }
  return x;
}

function schlaege(x, proSekunde, staerke, rnd) {
  for (let t0 = 0.03; t0 < x.length / RATE; t0 += 1 / proSekunde) {
    const i0 = Math.floor((t0 + 0.002 * rnd()) * RATE);
    for (let i = i0; i < Math.min(x.length, i0 + 400); i++) {
      const t = (i - i0) / RATE;
      x[i] += staerke * Math.exp(-t / 0.003) * Math.sin(2 * Math.PI * 2400 * t);
    }
  }
}

// -----------------------------------------------------------------------------
// Schnelle Fourier-Transformation (Länge = Zweierpotenz)
// -----------------------------------------------------------------------------
//  liefert die Leistung |X|² für 0 … Hälfte der Abtastrate
const drehTabelle = {};
function fftLeistung(x) {
  const n = x.length;
  const re = Float64Array.from(x);
  const im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
    }
  }
  if (!drehTabelle[n]) {
    drehTabelle[n] = Array.from({ length: n / 2 }, (_, k) => [Math.cos((-2 * Math.PI * k) / n), Math.sin((-2 * Math.PI * k) / n)]);
  }
  for (let l = 2; l <= n; l <<= 1) {
    for (let k = 0; k < l / 2; k++) {
      const [c, s] = drehTabelle[n][(k * n) / l];
      for (let i = k; i < n; i += l) {
        const j = i + l / 2;
        const a = re[j] * c - im[j] * s;
        const b = re[j] * s + im[j] * c;
        re[j] = re[i] - a;
        im[j] = im[i] - b;
        re[i] += a;
        im[i] += b;
      }
    }
  }
  const p = new Float64Array(n / 2 + 1);
  for (let i = 0; i <= n / 2; i++) {
    p[i] = re[i] * re[i] + im[i] * im[i];
  }
  return p;
}

// Spektren überlappender Stücke; fenster(i) blendet die Ränder weich aus
function stueckSpektren(x, laenge, schritt, fftLaenge, fenster) {
  const aus = [];
  const w = new Float64Array(laenge);
  for (let i = 0; i < laenge; i++) {
    w[i] = fenster(i, laenge);
  }
  for (let a = 0; a + laenge <= x.length; a += schritt) {
    const s = new Float64Array(fftLaenge);
    for (let i = 0; i < laenge; i++) {
      s[i] = x[a + i] * w[i];
    }
    const p = fftLeistung(s);
    for (let i = 0; i < p.length; i++) {
      p[i] /= fftLaenge;
    }
    aus.push(p);
  }
  return aus;
}

const hann = (i, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
const hamming = (i, n) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1));

function mittleresSpektrum(stuecke) {
  return Array.from(stuecke[0], (_, i) => stuecke.reduce((s, p) => s + p[i], 0) / stuecke.length);
}

// Ergebnisse je Geräusch merken, damit nichts doppelt gerechnet wird
function gemerkt(rechne) {
  const speicher = new WeakMap();
  return (x) => {
    if (!speicher.has(x)) {
      speicher.set(x, rechne(x));
    }
    return speicher.get(x);
  };
}

// Welch: Mittel über überlappende Stücke von 512 Werten
const leistungsspektrum = gemerkt((x) => mittleresSpektrum(stueckSpektren(x, 512, 256, 512, hann)));

function baender(p, anzahl) {
  const g = Array.from({ length: anzahl + 1 }, (_, i) => Math.floor((p.length * i) / anzahl));
  const aus = [];
  for (let i = 0; i < anzahl; i++) {
    let s = 0;
    for (let j = g[i]; j < Math.max(g[i + 1], g[i] + 1); j++) {
      s += p[j];
    }
    aus.push(s);
  }
  return aus;
}

// -----------------------------------------------------------------------------
// Mel-Skala und Filter
// -----------------------------------------------------------------------------
function hzZuMel(hz) {
  return 2595 * Math.log10(1 + hz / 700);
}

function melZuHz(mel) {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}

// Eckpunkte der Dreiecke in Hz: gleiche Abstände auf der Mel-Skala
function melEcken(anzahl) {
  const oben = hzZuMel(RATE / 2);
  return Array.from({ length: anzahl + 2 }, (_, i) => melZuHz((oben * i) / (anzahl + 1)));
}

const filterSpeicher = {};
function melFilter(anzahl) {
  if (filterSpeicher[anzahl]) {
    return filterSpeicher[anzahl];
  }
  const bins = melEcken(anzahl).map((h) => Math.floor((513 * h) / RATE + 1e-9));
  const F = [];
  for (let m = 1; m <= anzahl; m++) {
    const z = new Float64Array(257);
    const links = bins[m - 1];
    const mitte = Math.max(bins[m], links + 1);
    const rechts = Math.max(bins[m + 1], mitte + 1);
    for (let k = links; k < Math.min(mitte, 257); k++) {
      z[k] = (k - links) / (mitte - links);
    }
    for (let k = mitte; k < Math.min(rechts, 257); k++) {
      z[k] = (rechts - k) / (rechts - mitte);
    }
    F.push(z);
  }
  filterSpeicher[anzahl] = F;
  return F;
}

function skalarprodukt(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    s += a[i] * b[i];
  }
  return s;
}

// MFE-Bild: Zeitstücke (20 ms, alle 10 ms) × Mel-Bänder in dB
const stuecke20ms = gemerkt((x) => stueckSpektren(x, 320, 160, 512, hamming));

function mfeBild(x, anzahl) {
  const F = melFilter(anzahl);
  return stuecke20ms(x).map((p) => F.map((f) => dezibel(skalarprodukt(p, f))));
}

function mittelUndStreuung(bild) {
  const spalten = bild[0].map((_, j) => bild.map((z) => z[j]));
  return spalten.map(mittelwert).concat(spalten.map(streuung));
}

// -----------------------------------------------------------------------------
// MFCC: Kosinus-Transformation der Mel-Kurve
// -----------------------------------------------------------------------------
function kosinus(k, i, n) {
  return Math.cos((Math.PI * k * (2 * i + 1)) / (2 * n));
}

function dct(kurve, anzahl) {
  const n = kurve.length;
  return Array.from({ length: anzahl }, (_, k) => Math.sqrt(2 / n) * kurve.reduce((s, v, i) => s + v * kosinus(k, i, n), 0));
}

// aus den ersten Zahlen wieder eine Kurve machen
function dctZurueck(c, n) {
  return Array.from({ length: n }, (_, i) => Math.sqrt(2 / n) * c.reduce((s, v, k) => s + (k === 0 ? v / 2 : v * kosinus(k, i, n)), 0));
}

// -----------------------------------------------------------------------------
// Zeitmerkmale
// -----------------------------------------------------------------------------
function schiefeWoelbung(x) {
  const m = mittelwert(x);
  const s = streuung(x) + 1e-12;
  let a = 0;
  let b = 0;
  for (let i = 0; i < x.length; i++) {
    const z = (x[i] - m) / s;
    a += z * z * z;
    b += z * z * z * z;
  }
  return [a / x.length, b / x.length];
}

function zeitMerkmale(x) {
  const m = mittelwert(x);
  let q = 0;
  let spitze = 0;
  let null1 = 0;
  let vorher = Math.sign(x[0] - m);
  for (let i = 0; i < x.length; i++) {
    const v = x[i] - m;
    q += v * v;
    spitze = Math.max(spitze, Math.abs(v));
    const z = Math.sign(v);
    if (i > 0 && z !== vorher) {
      null1++;
    }
    vorher = z;
  }
  const rms = Math.sqrt(q / x.length) + 1e-9;
  return [20 * Math.log10(rms), spitze, spitze / rms, (null1 / (x.length - 1)) * RATE, ...schiefeWoelbung(x)];
}

function spektralMerkmale(x0) {
  const m = mittelwert(x0);
  const x = x0.map((v) => v - m);
  const rms = Math.sqrt(mittelwert(x.map((v) => v * v)));
  const p = leistungsspektrum(x);
  const l = p.map(dezibel);
  const spitzen = [];
  for (let i = 1; i < l.length - 1; i++) {
    if (l[i] > l[i - 1] && l[i] >= l[i + 1]) {
      spitzen.push(i);
    }
  }
  const beste = spitzen.sort((a, b) => l[b] - l[a]).slice(0, 3).sort((a, b) => a - b);
  const paare = [0, 1, 2].flatMap((i) => (i < beste.length ? [(beste[i] * RATE) / 512 / 1000, l[beste[i]]] : [0, -100]));
  return [20 * Math.log10(rms + 1e-9), ...schiefeWoelbung(x), ...baender(p, 32).map(dezibel), ...paare];
}

// -----------------------------------------------------------------------------
// Fünf Wege vom Geräusch zu den Merkmalen
// -----------------------------------------------------------------------------
const WEGE = {
  mfe: { name: "MFE", kurz: "40 Mel-Bänder, je Mittelwert und Schwankung", rechne: (x) => mittelUndStreuung(mfeBild(x, 40)) },
  mfcc: { name: "MFCC", kurz: "Form der Mel-Kurve in 13 Zahlen, je Mittelwert und Schwankung", rechne: (x) => mittelUndStreuung(mfeBild(x, 40).map((z) => dct(z, 13))) },
  spectral: { name: "Spectral", kurz: "Statistik, 32 Frequenzbänder, 3 stärkste Töne", rechne: spektralMerkmale },
  fft: { name: "FFT-Spektrum", kurz: "64 gleich breite Frequenzbänder", rechne: (x) => baender(leistungsspektrum(x), 64).map(dezibel) },
  zeit: { name: "Zeitmerkmale", kurz: "6 Zahlen direkt aus der Wellenform", rechne: zeitMerkmale },
};

const KLAENGE = {};
GERAEUSCHE.forEach((g, i) => {
  KLAENGE[g.id] = erzeugeGeraeusch(g.id, 500 + i, 1);
});

// eigene Mischung für Thema 6: normaler Motor plus einstellbare Fehler (0 … 1)
function mischeGeraeusch(unwucht, klopfen, pfeifen, sekunden) {
  const x = erzeugeGeraeusch("normal", 500, sekunden);
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    x[i] += 0.16 * unwucht * Math.sin(2 * Math.PI * 50 * t) + 0.03 * pfeifen * Math.sin(2 * Math.PI * 3000 * t);
  }
  schlaege(x, 12, 0.3 * klopfen, zufallsGenerator(77));
  return x;
}

// Normalbetrieb zum Vergleichen: je Merkmal Mittelwert und Streuung.
// Wird erst gerechnet, wenn Thema 6 oder 7 geöffnet wird.
let training = null;

function lerneNormal() {
  if (training) {
    return;
  }
  training = Array.from({ length: 40 }, (_, i) => erzeugeGeraeusch("normal", 1000 + i, 1));
  for (const w of Object.values(WEGE)) {
    w.training = training.map(w.rechne);
    w.mitte = w.training[0].map((_, j) => mittelwert(w.training.map((t) => t[j])));
    w.streu = w.training[0].map((_, j) => streuung(w.training.map((t) => t[j])) || 1);
    w.werte = {};
    w.z = {};
    for (const g of GERAEUSCHE) {
      w.werte[g.id] = w.rechne(KLAENGE[g.id]);
      w.z[g.id] = w.werte[g.id].map((v, j) => (v - w.mitte[j]) / w.streu[j]);
    }
  }
}

// ab diesem Abstand (in Streuungen) gilt ein Merkmal als auffällig
const AUFFAELLIG = 3;

function auffaellige(weg, id) {
  return WEGE[weg].z[id].filter((v) => Math.abs(v) > AUFFAELLIG).length;
}

// Name des j-ten Merkmals
function merkmalName(weg, j) {
  if (weg === "mfe") {
    return `Mel-Band ${(j % 40) + 1}, ${j < 40 ? "Mittelwert" : "Schwankung"}`;
  }
  if (weg === "mfcc") {
    return `Muster ${j % 13}, ${j < 13 ? "Mittelwert" : "Schwankung"}`;
  }
  if (weg === "fft") {
    return `${tausender(j * 125)} bis ${tausender(j * 125 + 125)} Hz`;
  }
  if (weg === "zeit") {
    return ZEIT_NAMEN[j];
  }
  if (j < 3) {
    return ["Lautstärke", "Schiefe", "Wölbung"][j];
  }
  if (j < 35) {
    return `${tausender((j - 3) * 250)} bis ${tausender((j - 2) * 250)} Hz`;
  }
  return `Ton ${Math.floor((j - 35) / 2) + 1}, ${(j - 35) % 2 ? "Höhe in dB" : "Lage in kHz"}`;
}

const ZEIT_NAMEN = ["Lautstärke in dB", "Spitzenwert", "Crest-Faktor", "Nulldurchgänge pro Sekunde", "Schiefe", "Wölbung"];
