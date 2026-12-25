// =============================================================================
//  klang.js – gewähltes Geräusch, Anhören, Wellen- und Farbbild zeichnen
// =============================================================================
let klang = "klopfen";

function klangFarbe(id) {
  return { normal: FARBE.blau, unwucht: VIOLETT, klopfen: FARBE.akzent, pfeifen: FARBE.senf }[id];
}

function klangInfo(id) {
  return GERAEUSCHE.find((g) => g.id === id);
}

// -----------------------------------------------------------------------------
// Anhören (WebAudio)
// -----------------------------------------------------------------------------
let tonGeraet = null;
let tonQuelle = null;
let tonName = "";

function tonStopp() {
  if (tonQuelle) {
    tonQuelle.onended = null;
    try {
      tonQuelle.stop();
    } catch (err) {
      // war schon zu Ende
    }
  }
  tonQuelle = null;
  tonName = "";
}

// name: welcher Knopf gerade spielt; werte: Messwerte zwischen −1 und 1
function tonSpielen(name, werte, rate, laut) {
  const lief = tonName;
  tonStopp();
  if (lief === name) {
    return;
  }
  const Geraet = window.AudioContext || window.webkitAudioContext;
  if (!Geraet) {
    zeigeHinweis("Dieser Browser kann keinen Ton ausgeben.");
    return;
  }
  tonGeraet = tonGeraet || new Geraet();
  tonGeraet.resume();
  const puffer = tonGeraet.createBuffer(1, werte.length, rate);
  puffer.getChannelData(0).set(werte.map((v) => Math.max(-1, Math.min(1, v * laut))));
  tonQuelle = tonGeraet.createBufferSource();
  tonQuelle.buffer = puffer;
  tonQuelle.connect(tonGeraet.destination);
  tonQuelle.onended = () => {
    tonQuelle = null;
    tonName = "";
  };
  tonQuelle.start();
  tonName = name;
}

const langeKlaenge = {}; // drei Sekunden zum Anhören

function klangAnhoeren() {
  if (!langeKlaenge[klang]) {
    langeKlaenge[klang] = erzeugeGeraeusch(klang, 500 + GERAEUSCHE.findIndex((g) => g.id === klang), 3);
  }
  tonSpielen("klang", langeKlaenge[klang], RATE, 2);
}

function sinusAnhoeren(name, hz) {
  const n = 44100 * 1.5;
  const w = Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * i) / 44100) * Math.min(1, i / 900, (n - i) / 900));
  tonSpielen(name, w, 44100, 0.25);
}

// -----------------------------------------------------------------------------
// Wellenform: bei vielen Messwerten je Bildpunkt vom kleinsten zum größten Wert
// -----------------------------------------------------------------------------
function welle(r, x, von, bis, grenze, farbe, dicke) {
  const jePunkt = (bis - von) / r.w;
  const y = (v) => r.y + r.h / 2 - begrenzen(v / grenze, -1, 1) * (r.h / 2);
  stroke(...FARBE.linie);
  strokeWeight(1);
  line(r.x, r.y + r.h / 2, r.x + r.w, r.y + r.h / 2);
  if (jePunkt <= 1.5) {
    const p = [];
    for (let i = Math.ceil(von); i < Math.min(bis, x.length); i++) {
      p.push([r.x + (i - von) / jePunkt, y(x[i])]);
    }
    linienzug(p, farbe, dicke || 2, 1);
    return;
  }
  const c = drawingContext;
  c.save();
  c.fillStyle = rgb(farbe, 1);
  for (let px = 0; px < r.w; px++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = Math.floor(von + px * jePunkt); i < Math.min(x.length, von + (px + 1) * jePunkt); i++) {
      lo = Math.min(lo, x[i]);
      hi = Math.max(hi, x[i]);
    }
    if (hi >= lo) {
      c.fillRect(r.x + px, y(hi), 1.2, Math.max(1.2, y(lo) - y(hi)));
    }
  }
  c.restore();
}

// -----------------------------------------------------------------------------
// Farbbild: spalten[zeit][tonhöhe] → kräftig heißt laut
// -----------------------------------------------------------------------------
const bildSpeicher = {};

function hitze(t) {
  const u = begrenzen(t, 0, 1);
  return u < 0.65 ? mische(FARBE.papier, FARBE.blau, u / 0.65) : mische(FARBE.blau, FARBE.text, ((u - 0.65) / 0.35) * 0.85);
}

function farbbild(platz, schluessel, spalten, lo, hi) {
  const key = `${schluessel}|${dunkelModus}`;
  if (!bildSpeicher[platz] || bildSpeicher[platz].key !== key) {
    const c = document.createElement("canvas");
    c.width = spalten.length;
    c.height = spalten[0].length;
    const g = c.getContext("2d");
    const d = g.createImageData(c.width, c.height);
    for (let x = 0; x < c.width; x++) {
      for (let y = 0; y < c.height; y++) {
        const f = hitze((spalten[x][c.height - 1 - y] - lo) / (hi - lo));
        const i = 4 * (y * c.width + x);
        d.data[i] = f[0];
        d.data[i + 1] = f[1];
        d.data[i + 2] = f[2];
        d.data[i + 3] = 255;
      }
    }
    g.putImageData(d, 0, 0);
    bildSpeicher[platz] = { key, bild: c };
  }
  return bildSpeicher[platz].bild;
}

// anteil: wie viel vom Bild (von links) schon zu sehen ist
function zeigeFarbbild(bild, r, anteil) {
  const n = Math.round(bild.width * anteil);
  if (n < 1) {
    return;
  }
  const c = drawingContext;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(bild, 0, 0, n, bild.height, r.x, r.y, (r.w * n) / bild.width, r.h);
  c.restore();
}

function achsenUnten(r, werte, zu, beschriftung, titel, abstand) {
  werte.forEach((v, i) => {
    schreibe(beschriftung[i], zu(v), r.y + r.h + 15, 13, FARBE.grau, { h: CENTER });
  });
  if (titel) {
    schreibe(titel, r.x + r.w / 2, r.y + r.h + (abstand || 38), 14, FARBE.text, { h: CENTER, fett: true });
  }
}
