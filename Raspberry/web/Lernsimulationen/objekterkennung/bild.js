// =============================================================================
//  bild.js – Rechnen mit Bildern: verkleinern, filtern, Histogramm
// =============================================================================
//  Ein Bild ist hier immer { w, h, d }: Breite, Höhe und eine lange Liste mit
//  Zahlen von 0 bis 255, je Pixel Rot, Grün, Blau (zeilenweise).
// =============================================================================
let KRAKE = null; // 256 × 256 Pixel
let KRAKE_GROSS = null; // Leinwand mit 512 × 512 Pixeln, nur zum Anzeigen

const KANAL_NAMEN = ["Rot", "Grün", "Blau"];

function kanalFarbe(k) {
  return [FARBE.akzent, FARBE.gruen, FARBE.blau][k];
}

function ladeKrake(fertig) {
  const bild = new Image();
  bild.onload = () => {
    KRAKE_GROSS = neueLeinwand(512, 512);
    KRAKE_GROSS.getContext("2d").drawImage(bild, 0, 0);
    KRAKE = verkleinern(ausLeinwand(KRAKE_GROSS), 256, 256);
    fertig();
  };
  bild.src = KRAKE_DATEN;
}

function neueLeinwand(w, h) {
  const l = document.createElement("canvas");
  l.width = w;
  l.height = h;
  return l;
}

function ausLeinwand(l) {
  const p = l.getContext("2d").getImageData(0, 0, l.width, l.height).data;
  const d = new Float32Array(l.width * l.height * 3);
  for (let i = 0, j = 0; i < p.length; i += 4) {
    d[j++] = p[i];
    d[j++] = p[i + 1];
    d[j++] = p[i + 2];
  }
  return { w: l.width, h: l.height, d };
}

// farbe(r, g, b) darf die drei Zahlen vor dem Anzeigen umrechnen
function alsLeinwand(b, farbe) {
  const l = neueLeinwand(b.w, b.h);
  const c = l.getContext("2d");
  const p = c.createImageData(b.w, b.h);
  for (let i = 0, j = 0; i < p.data.length; i += 4, j += 3) {
    const f = farbe ? farbe(b.d[j], b.d[j + 1], b.d[j + 2]) : [b.d[j], b.d[j + 1], b.d[j + 2]];
    p.data[i] = f[0];
    p.data[i + 1] = f[1];
    p.data[i + 2] = f[2];
    p.data[i + 3] = 255;
  }
  c.putImageData(p, 0, 0);
  return l;
}

// ein Farbkanal allein: schwarz bis volle Farbe
function kanalLeinwand(b, k) {
  return alsLeinwand(b, (r, g, bl) => {
    const v = [r, g, bl][k];
    return [k === 0 ? v : 0, k === 1 ? v : 0, k === 2 ? v : 0];
  });
}

// jedes neue Pixel ist der Mittelwert der alten Pixel darunter
function verkleinern(b, w, h) {
  const d = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * b.h) / h);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * b.h) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * b.w) / w);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * b.w) / w));
      for (let k = 0; k < 3; k++) {
        let s = 0;
        for (let yy = y0; yy < y1; yy++) {
          for (let xx = x0; xx < x1; xx++) {
            s += b.d[(yy * b.w + xx) * 3 + k];
          }
        }
        d[(y * w + x) * 3 + k] = Math.round(s / ((y1 - y0) * (x1 - x0)));
      }
    }
  }
  return { w, h, d };
}

function pixelWert(b, x, y, k) {
  const xx = begrenzen(x, 0, b.w - 1);
  const yy = begrenzen(y, 0, b.h - 1);
  return b.d[(yy * b.w + xx) * 3 + k];
}

// Grün zählt am meisten, weil das Auge dafür am empfindlichsten ist
function grauWert(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function alsGrau(b) {
  const d = new Float32Array(b.d.length);
  for (let i = 0; i < d.length; i += 3) {
    d[i] = d[i + 1] = d[i + 2] = Math.round(grauWert(b.d[i], b.d[i + 1], b.d[i + 2]));
  }
  return { w: b.w, h: b.h, d };
}

function bildUmrechnen(b, f) {
  return { w: b.w, h: b.h, d: b.d.map((v) => begrenzen(Math.round(f(v)), 0, 255)) };
}

// Kernel über das ganze Bild schieben; n = Kantenlänge (3, 5, 7 …), Rand wird wiederholt
function falten(b, kernel, n) {
  const m = (n - 1) / 2;
  const d = new Float32Array(b.d.length);
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      for (let k = 0; k < 3; k++) {
        let s = 0;
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < n; i++) {
            s += kernel[j * n + i] * pixelWert(b, x + i - m, y + j - m, k);
          }
        }
        d[(y * b.w + x) * 3 + k] = s;
      }
    }
  }
  return { w: b.w, h: b.h, d };
}

function betrag(b) {
  return { w: b.w, h: b.h, d: b.d.map((v) => Math.min(255, Math.abs(v))) };
}

function mittelKernel(n) {
  return new Array(n * n).fill(1 / (n * n));
}

function gaussKernel(n) {
  const m = (n - 1) / 2;
  const s = n / 5;
  const k = [];
  for (let j = -m; j <= m; j++) {
    for (let i = -m; i <= m; i++) {
      k.push(Math.exp(-(i * i + j * j) / (2 * s * s)));
    }
  }
  const summe = k.reduce((a, v) => a + v, 0);
  return k.map((v) => v / summe);
}

// Median: die Nachbarn der Größe nach sortieren und den mittleren nehmen.
// Statt zu sortieren wird mitgezählt, wie oft jeder Wert unter dem Fenster liegt.
function median(b, n) {
  const m = (n - 1) / 2;
  const d = new Float32Array(b.d.length);
  const haelfte = (n * n + 1) / 2;
  const zaehler = new Uint16Array(256);
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < b.h; y++) {
      zaehler.fill(0);
      for (let j = -m; j <= m; j++) {
        for (let i = -m; i <= m; i++) {
          zaehler[pixelWert(b, i, y + j, k)]++;
        }
      }
      for (let x = 0; x < b.w; x++) {
        if (x > 0) {
          for (let j = -m; j <= m; j++) {
            zaehler[pixelWert(b, x - m - 1, y + j, k)]--;
            zaehler[pixelWert(b, x + m, y + j, k)]++;
          }
        }
        let bisher = 0;
        let v = -1;
        while (bisher < haelfte) {
          v++;
          bisher += zaehler[v];
        }
        d[(y * b.w + x) * 3 + k] = v;
      }
    }
  }
  return { w: b.w, h: b.h, d };
}

const KANTE_SENKRECHT = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
const KANTE_WAAGERECHT = [-1, -2, -1, 0, 0, 0, 1, 2, 1];

// beide Kantenrichtungen zusammen (Sobel)
function kantenBild(b) {
  const g = alsGrau(b);
  const sx = falten(g, KANTE_SENKRECHT, 3).d;
  const sy = falten(g, KANTE_WAAGERECHT, 3).d;
  return { w: b.w, h: b.h, d: sx.map((v, i) => Math.min(255, Math.hypot(v, sy[i]) / 2)) };
}

function mittlererFehler(a, b) {
  let s = 0;
  for (let i = 0; i < a.d.length; i++) {
    s += Math.abs(a.d[i] - b.d[i]);
  }
  return s / a.d.length;
}

function histogramm(b) {
  const z = new Array(256).fill(0);
  for (let i = 0; i < b.d.length; i += 3) {
    z[Math.round(grauWert(b.d[i], b.d[i + 1], b.d[i + 2]))]++;
  }
  return z;
}

// =============================================================================
// Anzeigen
// =============================================================================
// scharf: Pixel bleiben als Kästchen sichtbar
function zeigeBild(leinwand, r, scharf) {
  const c = drawingContext;
  c.save();
  c.imageSmoothingEnabled = !scharf;
  c.imageSmoothingQuality = "high";
  c.drawImage(leinwand, r.x, r.y, r.w, r.h);
  c.restore();
  noFill();
  stroke(...FARBE.linie);
  strokeWeight(1);
  rect(r.x, r.y, r.w, r.h);
}

// Wert mit fetter Beschriftung links und Zahl rechts, passend über einem Regler
function reglerText(name, wert, x, y, rechts) {
  schreibe(name, x, y, 14.5, FARBE.text, { fett: true });
  schreibe(wert, rechts, y, 16, FARBE.text, { mono: true, fett: true, h: RIGHT });
}

// Schrift, die auf einer Fläche mit dieser Helligkeit lesbar ist
function schriftAuf(hell) {
  return hell > 140 ? [29, 29, 28] : [255, 255, 255];
}

function rahmenUm(x, y, w, h, farbe, text) {
  noFill();
  stroke(...farbe);
  strokeWeight(3);
  rect(x, y, w, h, 2);
  if (text) {
    marke(text, x, y - 12, farbe);
  }
}
