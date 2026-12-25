// =============================================================================
//  bausteine.js – Zeichenteile: Texte, Pfeile, Punkte, Achsen, Kamera
// =============================================================================
const VIOLETT = [0, 0, 0];

// Farbe der 2. Hauptkomponente
function aktualisiereViolett() {
  const v = dunkelModus ? [176, 132, 214] : [122, 74, 150];
  VIOLETT.splice(0, 3, ...v);
}

function mische(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function rgb(c, alpha) {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha === undefined ? 1 : alpha})`;
}

function schreibe(s, x, y, groesse, farbe, opt) {
  const o = opt || {};
  noStroke();
  fill(...farbe);
  textFont(o.mono ? MONO : o.titel ? TITEL : SCHRIFT);
  textStyle(o.fett ? BOLD : NORMAL);
  textSize(groesse);
  textAlign(o.h || LEFT, o.v || CENTER);
  text(s, x, y);
  textStyle(NORMAL);
}

function schreibeAbsatz(s, x, y, breite, groesse, farbe, zeilen) {
  textFont(SCHRIFT);
  textStyle(NORMAL);
  textSize(groesse);
  let ty = y;
  // Tausender wie „16 000“ nicht am Zeilenende trennen
  const fest = s.replace(/(\d) (\d{3})/g, "$1\u00a0$2");
  for (const z of umbrechen(fest, breite).slice(0, zeilen || 12)) {
    schreibe(z, x, ty, groesse, farbe, { v: TOP });
    ty += groesse * 1.32;
  }
  return ty;
}

function pfeil(x1, y1, x2, y2, farbe, dicke, kopf) {
  const l = Math.hypot(x2 - x1, y2 - y1);
  if (l < 1.5) {
    return;
  }
  const k = Math.min(kopf || 11, l * 0.6);
  const ux = (x2 - x1) / l;
  const uy = (y2 - y1) / l;
  stroke(...farbe);
  strokeWeight(dicke || 3);
  line(x1, y1, x2 - ux * k * 0.7, y2 - uy * k * 0.7);
  noStroke();
  fill(...farbe);
  triangle(x2, y2, x2 - ux * k - uy * k * 0.5, y2 - uy * k + ux * k * 0.5, x2 - ux * k + uy * k * 0.5, y2 - uy * k - ux * k * 0.5);
}

function punkt(x, y, d, farbe) {
  stroke(...FARBE.flaeche);
  strokeWeight(2);
  fill(...farbe);
  circle(x, y, d);
}

function feld(r) {
  stroke(...FARBE.linie);
  strokeWeight(1);
  fill(...FARBE.papier);
  rect(r.x, r.y, r.w, r.h, 4);
}

// Umrechnung Ebene → Rechteck; gleich: gleicher Maßstab auf beiden Achsen
function ebene(r, bx, by) {
  return {
    r,
    zu: (x, y) => [r.x + ((x - bx[0]) / (bx[1] - bx[0])) * r.w, r.y + r.h - ((y - by[0]) / (by[1] - by[0])) * r.h],
    von: (px, py) => [bx[0] + ((px - r.x) / r.w) * (bx[1] - bx[0]), by[0] + ((r.y + r.h - py) / r.h) * (by[1] - by[0])],
    bx,
    by,
  };
}

function innen(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// Zeichnen auf ein Rechteck begrenzen. push/pop statt clipRechteck aus basis.js:
// p5 merkt sich sonst Farben, die drawingContext.restore() schon verworfen hat.
function ausschnitt(x, y, w, h) {
  push();
  drawingContext.beginPath();
  drawingContext.rect(x, y, w, h);
  drawingContext.clip();
}

function ausschnittEnde() {
  pop();
}

// Zahl mit Komma, ohne „−0,00“
function zahl(v, stellen) {
  return fKomma(Math.abs(v) < 0.5 * Math.pow(10, -stellen) ? 0 : v, stellen);
}

function linienzug(punkte, farbe, dicke, alpha, zu) {
  const c = drawingContext;
  c.save();
  c.strokeStyle = rgb(farbe, alpha);
  c.lineWidth = dicke;
  c.lineJoin = "round";
  c.beginPath();
  punkte.forEach((p, i) => {
    if (i === 0) {
      c.moveTo(p[0], p[1]);
    } else {
      c.lineTo(p[0], p[1]);
    }
  });
  if (zu) {
    c.closePath();
  }
  c.stroke();
  c.restore();
}

function achsenText(s, r, abstand) {
  push();
  translate(r.x - (abstand || 46), r.y + r.h / 2);
  rotate(-HALF_PI);
  schreibe(s, 0, 0, 14, FARBE.text, { h: CENTER, fett: true });
  pop();
}

// 3D-Kamera: rechnet x, y, z in Bildpunkte um
function kamera(r, bereich, hoehe, zMitte, drehung, neigung) {
  const ms = Math.min(r.w / (bereich * 2.95), r.h / (bereich * 2.2));
  const ca = Math.cos(drehung);
  const sa = Math.sin(drehung);
  const sn = Math.sin(neigung);
  const cn = Math.cos(neigung);
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  return {
    zu: (x, y, z) => [cx + ms * (x * ca - y * sa), cy - ms * (x * sa + y * ca) * sn - ms * hoehe * (z - zMitte) * cn],
    tiefe: (x, y) => x * sa + y * ca,
  };
}

// gleichmäßige, runde Teilstriche für einen Zahlenbereich
function teilstriche(von, bis, anzahl) {
  const roh = (bis - von) / anzahl;
  const zehner = Math.pow(10, Math.floor(Math.log10(roh)));
  const schritt = [1, 2, 5, 10].map((v) => v * zehner).find((v) => v >= roh);
  const liste = [];
  for (let v = Math.ceil(von / schritt) * schritt; v <= bis + schritt * 1e-6; v += schritt) {
    liste.push(v);
  }
  return { liste, stellen: Math.max(0, -Math.floor(Math.log10(schritt) + 1e-9)) };
}

// Punkte auf einer Achse wie Kugeln gestapelt: So sieht man, wie breit sie streuen
function kugelStapel(r, werte, bereich, farbe, stufe) {
  const korb = {};
  const x0 = r.x + r.w / 2;
  let hoch = 1;
  const liste = werte.map((v, i) => {
    const k = Math.round(v / stufe);
    korb[k] = (korb[k] || 0) + 1;
    hoch = Math.max(hoch, korb[k]);
    return [k, korb[k], i];
  });
  const px = (r.w / (2 * bereich)) * stufe;
  const d = Math.min(px * 0.92, r.h / hoch);
  noStroke();
  for (const [k, n, i] of liste) {
    fill(...farbe(i));
    circle(x0 + k * px, r.y + r.h - (n - 0.5) * d, d * 0.95);
  }
}

function haken(ok) {
  return ok ? "✓" : "✗";
}
