// =============================================================================
//  flaeche.js – gemeinsames Messfeld der Themen 1 bis 5
// =============================================================================
//  Achsen, Normalbetrieb, neues Geräusch zum Ziehen und Score-Landkarte
// =============================================================================
const R_FELD = { x: 100, y: 180, w: 640, h: 596 };
const P_FELD = { x: 24, y: 84, w: 740, h: 800, titel: "" };
const KARTE_N = 72; // Kästchen der Landkarte je Richtung

let neu = PROBEN[1].p.slice(); // neues Geräusch in Prozent des Messbereichs

function feldEbene() {
  return ebene(R_FELD, [0, 100], [0, 100]);
}

function neuesZeichen(x, y) {
  punkt(x, y, 26, FARBE.senf);
  schreibe("?", x, y + 1, 16, [255, 255, 255], { h: CENTER, fett: true });
}

function kreisRing(x, y, d, farbe, dicke) {
  noFill();
  stroke(...farbe);
  strokeWeight(dicke || 3);
  circle(x, y, d);
}

function zeichneAchsen() {
  const r = R_FELD;
  const mx = MERKMALE.laut;
  const my = MERKMALE.ton;
  feld(r);
  for (let i = 0; i <= 5; i++) {
    const x = r.x + (r.w * i) / 5;
    const y = r.y + r.h - (r.h * i) / 5;
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(x, r.y, x, r.y + r.h);
    line(r.x, y, r.x + r.w, y);
    schreibe(zahl(messwert(mx, i * 20), 0), x, r.y + r.h + 16, 13, FARBE.grau, { h: CENTER });
    schreibe(zahl(messwert(my, i * 20), 0), r.x - 10, y, 13, FARBE.grau, { h: RIGHT });
  }
  schreibe(`${mx.name} in ${mx.einheit}`, r.x + r.w / 2, r.y + r.h + 40, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText(`${my.name} in ${my.einheit}`, r, 58);
}

function normalPunkt(x, y, farbe, d) {
  stroke(...FARBE.flaeche);
  strokeWeight(1.2);
  fill(...(farbe || FARBE.blau));
  circle(x, y, d || 11);
}

function legendeFeld(teile) {
  let x = 48;
  for (const [art, s] of teile) {
    if (art === "normal") {
      normalPunkt(x + 8, 850, FARBE.blau, 12);
    } else if (art === "neu") {
      neuesZeichen(x + 8, 850);
    } else if (art === "ring") {
      kreisRing(x + 8, 850, 17, FARBE.senf, 3);
    } else if (art === "linie") {
      stroke(...FARBE.text);
      strokeWeight(3.5);
      line(x - 2, 850, x + 18, 850);
    }
    schreibe(s, x + 26, 850, 13.5, FARBE.grau);
    x += 50 + textWidth(s);
  }
}

// --- Score-Landkarte -----------------------------------------------------------
// grün = normal, gelb bis rot = auffällig; kräftige Linie = Schwelle 1
const kartenSpeicher = {};

function scoreFarbe(s) {
  if (s < 1) {
    return mische(FARBE.gruen, FARBE.senf, s * s);
  }
  return mische(FARBE.senf, FARBE.akzent, Math.min(1, (s - 1) / 1.5));
}

function landkarte(id, score) {
  const schluessel = `${id}|${dunkelModus}`;
  if (kartenSpeicher[schluessel]) {
    return kartenSpeicher[schluessel];
  }
  const n = KARTE_N;
  const G = [];
  for (let y = 0; y <= n; y++) {
    const zeile = [];
    for (let x = 0; x <= n; x++) {
      zeile.push(score(zuZ([(100 * x) / n, (100 * y) / n])));
    }
    G.push(zeile);
  }
  const bild = document.createElement("canvas");
  bild.width = n + 1;
  bild.height = n + 1;
  const ctx = bild.getContext("2d");
  const d = ctx.createImageData(n + 1, n + 1);
  for (let y = 0; y <= n; y++) {
    for (let x = 0; x <= n; x++) {
      const farbe = scoreFarbe(G[n - y][x]);
      const o = 4 * (y * (n + 1) + x);
      d.data[o] = farbe[0];
      d.data[o + 1] = farbe[1];
      d.data[o + 2] = farbe[2];
      d.data[o + 3] = 84;
    }
  }
  ctx.putImageData(d, 0, 0);
  const alle = Object.keys(kartenSpeicher);
  if (alle.length > 60) {
    delete kartenSpeicher[alle[0]];
  }
  kartenSpeicher[schluessel] = { bild, linie: hoehenlinie(G, n, 1) };
  return kartenSpeicher[schluessel];
}

// Linienstücke, auf denen das Raster den Wert annimmt (Marching Squares)
function hoehenlinie(G, n, wert) {
  const stuecke = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const e = [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]];
      const v = e.map(([x, y]) => G[y][x] - wert);
      const s = [];
      for (let q = 0; q < 4; q++) {
        const r = (q + 1) % 4;
        if (v[q] >= 0 !== v[r] >= 0) {
          const t = v[q] / (v[q] - v[r]);
          s.push([e[q][0] + (e[r][0] - e[q][0]) * t, e[q][1] + (e[r][1] - e[q][1]) * t]);
        }
      }
      for (let q = 0; q + 1 < s.length; q += 2) {
        stuecke.push([s[q], s[q + 1]]);
      }
    }
  }
  return stuecke;
}

function zeichneLandkarte(k) {
  const r = R_FELD;
  const e = feldEbene();
  const px = r.w / KARTE_N;
  const py = r.h / KARTE_N;
  const c = drawingContext;
  c.drawImage(k.bild, r.x - px / 2, r.y - py / 2, r.w + px, r.h + py);
  c.save();
  c.strokeStyle = rgb(FARBE.text, 0.9);
  c.lineWidth = 3.5;
  c.lineCap = "round";
  c.beginPath();
  for (const [p, q] of k.linie) {
    c.moveTo(...e.zu((100 * p[0]) / KARTE_N, (100 * p[1]) / KARTE_N));
    c.lineTo(...e.zu((100 * q[0]) / KARTE_N, (100 * q[1]) / KARTE_N));
  }
  c.stroke();
  c.restore();
}

// --- neues Geräusch ziehen --------------------------------------------------------
function neuGreifen(mx, my) {
  return innen(R_FELD, mx, my) ? "neu" : null;
}

function neuSetzen(mx, my) {
  neu = feldEbene().von(mx, my).map((v) => begrenzen(v, 1, 99));
}

function feldZeiger() {
  if (innen(R_FELD, mausX(), mausY())) {
    cursor("grab");
  }
}

function neuWerte() {
  return `${zahl(messwert(MERKMALE.laut, neu[0]), 0)} dB und ${zahl(messwert(MERKMALE.ton, neu[1]), 0)} Hz`;
}

// Urteil als farbige Marke
function urteil(s, x, y, ausrichtung) {
  marke(s >= 1 ? "auffällig" : "normal", x, y, s >= 1 ? FARBE.akzent : FARBE.gruen, ausrichtung);
}

// waagrechter Score-Balken 0 … 3 mit Schwelle bei 1
function scoreBalken(x, y, w, h, s) {
  noStroke();
  fill(...FARBE.flaeche2);
  rect(x, y, w, h, 4);
  fill(...scoreFarbe(s));
  rect(x, y, Math.max(3, (w * Math.min(3, s)) / 3), h, 4);
  stroke(...FARBE.text);
  strokeWeight(2);
  line(x + w / 3, y - 4, x + w / 3, y + h + 4);
}

// Verteilung der Trainingswerte als Säulen; darunter Median = 0 und 99 % = 1
function zeichneVerteilung(r, werte, v, wert, name, einheit) {
  const bis = Math.max(v.p99 * 1.5, Math.min(Math.abs(wert) * 1.08, v.p99 * 6));
  const von = 0;
  const n = 48;
  const korb = new Array(n).fill(0);
  werte.forEach((q) => {
    korb[Math.min(n - 1, Math.floor(((q - von) / (bis - von)) * n))]++;
  });
  const hoch = Math.max(...korb) * 1.1;
  const zu = (q) => r.x + ((begrenzen(q, von, bis) - von) / (bis - von)) * r.w;
  feld(r);
  noStroke();
  korb.forEach((k, i) => {
    if (k) {
      fill(...FARBE.blau, 190);
      rect(r.x + (r.w * i) / n + 0.5, r.y + r.h - (r.h * k) / hoch, r.w / n - 1, (r.h * k) / hoch);
    }
  });
  for (const [q, s] of [[v.median, "Score 0"], [v.p99, "Score 1"]]) {
    stroke(...FARBE.text);
    strokeWeight(2);
    line(zu(q), r.y, zu(q), r.y + r.h);
    schreibe(s, zu(q) + 5, r.y + (s === "Score 0" ? 12 : 30), 12.5, FARBE.text, { fett: true });
  }
  for (const t of teilstriche(von, bis, 6).liste) {
    schreibe(zahl(t, teilstriche(von, bis, 6).stellen), zu(t), r.y + r.h + 14, 12.5, FARBE.grau, { h: CENTER });
  }
  neuesZeichen(zu(wert), r.y + r.h - 16);
  schreibe(name + (einheit ? ` in ${einheit}` : ""), r.x + r.w / 2, r.y + r.h + 34, 13, FARBE.text, { h: CENTER, fett: true });
}
