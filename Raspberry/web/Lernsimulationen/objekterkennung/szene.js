// =============================================================================
//  szene.js – das Förderband mit Kraken, Paletten und Dosen
// =============================================================================
//  Eine Szene ist { ding: [...], licht, wand, band }. Alle Maße in Pixeln der
//  Netzeingabe (96 × 96). Ein Ding hat Art, Mitte x, Unterkante y und Größe g.
//  Mit genau diesen Bildern wurde das kleine Netz in netz-daten.js trainiert.
// =============================================================================
const NETZ_N = 96;
const ARTEN = ["krake", "palette", "dose"];
const ART_NAME = { krake: "Krake", palette: "Palette", dose: "Dose" };
const SZENE_FEIN = 4; // so viel feiner wird gezeichnet

function artFarbe(art) {
  return { krake: FARBE.akzent, palette: FARBE.senf, dose: FARBE.blau }[art];
}

// Rahmen um ein Ding: [x, y, Breite, Höhe]
function dingRahmen(o) {
  if (o.art === "krake") {
    return [o.x - 0.435 * o.g, o.y - 0.885 * o.g, 0.87 * o.g, 0.885 * o.g];
  }
  if (o.art === "palette") {
    return [o.x - o.g / 2, o.y - 0.26 * o.g, o.g, 0.26 * o.g];
  }
  return [o.x - 0.28 * o.g, o.y - 0.9 * o.g, 0.56 * o.g, 0.9 * o.g];
}

let krakeFrei = null; // Krake mit durchsichtigem Hintergrund

function freistellen() {
  const l = neueLeinwand(256, 256);
  const c = l.getContext("2d");
  c.drawImage(KRAKE_GROSS, 0, 0, 256, 256);
  const p = c.getImageData(0, 0, 256, 256);
  // vom Rand aus alles Helle wegnehmen, das Weiß der Augen bleibt
  const weg = new Uint8Array(65536);
  const stapel = [];
  for (let i = 0; i < 256; i++) {
    stapel.push(i, 65280 + i, i * 256, i * 256 + 255);
  }
  while (stapel.length) {
    const i = stapel.pop();
    if (weg[i] || Math.min(p.data[i * 4], p.data[i * 4 + 1], p.data[i * 4 + 2]) < 225) {
      continue;
    }
    weg[i] = 1;
    p.data[i * 4 + 3] = 0;
    const x = i % 256;
    if (x > 0) { stapel.push(i - 1); }
    if (x < 255) { stapel.push(i + 1); }
    if (i > 255) { stapel.push(i - 256); }
    if (i < 65280) { stapel.push(i + 256); }
  }
  c.putImageData(p, 0, 0);
  krakeFrei = l;
}

function zeichneDing(c, o) {
  const [x, y, w, h] = dingRahmen(o);
  if (o.art === "krake") {
    c.drawImage(krakeFrei, o.x - o.g * 0.515, o.y - o.g * 0.925, o.g, o.g);
  } else if (o.art === "palette") {
    c.fillStyle = "#8a6135";
    for (const p of [0, 0.42, 0.84]) {
      c.fillRect(x + p * w, y + h * 0.2, w * 0.16, h * 0.7);
    }
    c.fillStyle = "#cfa268";
    c.fillRect(x, y, w, h * 0.32);
    c.fillRect(x, y + h * 0.78, w, h * 0.22);
  } else {
    const v = c.createLinearGradient(x, 0, x + w, 0);
    v.addColorStop(0, "#7d868e");
    v.addColorStop(0.35, "#eef2f5");
    v.addColorStop(1, "#6d757c");
    c.fillStyle = v;
    c.fillRect(x, y + h * 0.06, w, h * 0.88);
    c.beginPath();
    c.ellipse(x + w / 2, y + h * 0.94, w / 2, h * 0.06, 0, 0, 7);
    c.fill();
    c.fillStyle = "#2c5c96";
    c.fillRect(x, y + h * 0.3, w, h * 0.42);
    c.fillStyle = "#dfe5ea";
    c.beginPath();
    c.ellipse(x + w / 2, y + h * 0.07, w / 2, h * 0.07, 0, 0, 7);
    c.fill();
  }
}

function szeneZeichnen(sz) {
  const n = NETZ_N;
  const l = neueLeinwand(n * SZENE_FEIN, n * SZENE_FEIN);
  const c = l.getContext("2d", { willReadFrequently: true });
  c.scale(SZENE_FEIN, SZENE_FEIN);
  c.imageSmoothingQuality = "high";
  const g = Math.round(sz.wand);
  c.fillStyle = `rgb(${g},${g + 3},${g + 6})`;
  c.fillRect(0, 0, n, n);
  c.fillStyle = "#4b4f54";
  c.fillRect(0, sz.band, n, n - sz.band);
  c.fillStyle = "#8a9097";
  for (let x = 5; x < n; x += 11) {
    c.beginPath();
    c.arc(x, sz.band + 8, 3, 0, 7);
    c.fill();
  }
  // was weiter unten steht, ist näher und verdeckt den Rest
  const reihe = sz.ding.slice().sort((a, b) => a.y - b.y);
  for (const o of reihe) {
    if (o.art === "klotz") {
      c.fillStyle = o.farbe;
      c.fillRect(o.x - o.g / 2, o.y - o.g * 0.8, o.g, o.g * 0.8);
    } else {
      zeichneDing(c, o);
    }
  }
  const h = Math.round(255 * Math.min(1, sz.licht < 1 ? sz.licht : sz.licht - 1));
  c.globalCompositeOperation = sz.licht < 1 ? "multiply" : "screen";
  c.fillStyle = `rgb(${h},${h},${h})`;
  c.fillRect(0, 0, n, n);
  return l;
}

// Eingabe für das Netz: 96 × 96 × 3 Zahlen von 0 bis 255
function szeneEingabe(leinwand) {
  return verkleinern(ausLeinwand(leinwand), NETZ_N, NETZ_N);
}

function ueberlappung(a, b) {
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  const s = Math.max(0, w) * Math.max(0, h);
  return s / (a[2] * a[3] + b[2] * b[3] - s);
}

// zufällige Szene, bei gleichem Startwert immer dieselbe
function zufallsSzene(startwert) {
  const rnd = zufallsGenerator(startwert);
  const sz = { ding: [], licht: 0.65 + rnd() * 0.5, wand: 185 + rnd() * 45, band: 62 + rnd() * 16 };
  const anzahl = 1 + Math.floor(rnd() * 3.6);
  for (let v = 0; v < 40 && sz.ding.length < anzahl; v++) {
    const art = ARTEN[Math.floor(rnd() * 3)];
    const g = { krake: 24 + rnd() * 24, palette: 28 + rnd() * 26, dose: 20 + rnd() * 20 }[art];
    const o = { art, g, x: 0, y: 0 };
    const [, , w, h] = dingRahmen(o);
    o.x = w / 2 + 1 + rnd() * (NETZ_N - w - 2);
    o.y = h + 1 + rnd() * (NETZ_N - h - 2);
    if (sz.ding.every((p) => ueberlappung(dingRahmen(o), dingRahmen(p)) < 0.12)) {
      sz.ding.push(o);
    }
  }
  // Störkörper, die das Netz nicht melden darf
  if (rnd() < 0.35) {
    const f = [["#6f7f6a", "#a24a3c", "#d8c24a", "#3f6f95", "#b8b2a8"][Math.floor(rnd() * 5)]];
    const o = { art: "klotz", farbe: f[0], g: 8 + rnd() * 18, x: 10 + rnd() * 76, y: 20 + rnd() * 70 };
    const r = [o.x - o.g / 2, o.y - o.g * 0.8, o.g, o.g * 0.8];
    if (sz.ding.every((p) => ueberlappung(r, dingRahmen(p)) < 0.02)) {
      sz.ding.push(o);
    }
  }
  return sz;
}
