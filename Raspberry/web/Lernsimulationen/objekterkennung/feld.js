// =============================================================================
//  feld.js – die gemeinsame Szene: zeigen, Dinge schieben, Netz rechnen lassen
// =============================================================================
let szene = null;
let dingNr = 0; // gewähltes Ding
let themaNeu = false; // gerade das Thema gewechselt?
const feldSpeicher = {};

// letztes Ergebnis merken, neu gerechnet wird nur bei anderem Schlüssel
function merke(speicher, name, schluessel, rechne) {
  if (!speicher[name] || speicher[name].schluessel !== schluessel) {
    speicher[name] = { schluessel, wert: rechne() };
  }
  return speicher[name].wert;
}

function neueSzene(ding) {
  szene = { ding: ding.map(([art, x, y, g]) => ({ art, x, y, g })), licht: 0.95, wand: 205, band: 72 };
  dingNr = 0;
}

const SZENE_START = [["krake", 28, 74, 40], ["palette", 68, 82, 44], ["dose", 70, 71, 30]];

// Beim Wechsel des Themas bleibt die Szene stehen, „Von vorne“ stellt die erste wieder her
function szeneStart() {
  if (!szene || !themaNeu) {
    neueSzene(SZENE_START);
  }
}

function szeneSchluessel() {
  return JSON.stringify(szene);
}

function szeneBild() {
  return merke(feldSpeicher, "bild", szeneSchluessel(), () => szeneZeichnen(szene));
}

function szeneNetz() {
  return merke(feldSpeicher, "netz", szeneSchluessel(), () => {
    const b = szeneEingabe(szeneBild());
    return { b, l: alsLeinwand(b), r: netzRechnen(b) };
  });
}

function dingDazu(art) {
  laeuft = false;
  if (szene.ding.length >= 6) {
    zeigeHinweis("Mehr als sechs Dinge passen nicht aufs Band.");
    return;
  }
  // freien Platz suchen
  const g = { krake: 32, palette: 40, dose: 28 }[art];
  let best = null;
  for (let y = 36; y <= 92; y += 8) {
    for (let x = 20; x <= 76; x += 7) {
      const o = { art, x, y, g };
      const s = szene.ding.reduce((a, p) => a + ueberlappung(dingRahmen(o), dingRahmen(p)), 0) + Math.abs(y - 78) / 2000;
      if (!best || s < best.s) {
        best = { s, o };
      }
    }
  }
  szene.ding.push(best.o);
  dingNr = szene.ding.length - 1;
}

function dingWeg() {
  laeuft = false;
  if (szene.ding.length > 0) {
    szene.ding.splice(dingNr, 1);
    dingNr = Math.max(0, szene.ding.length - 1);
  }
}

function szeneWuerfeln() {
  laeuft = false;
  szene = zufallsSzene(Math.floor(Math.random() * 1e6) + 100000);
  szene.ding = szene.ding.filter((o) => o.art !== "klotz");
  dingNr = 0;
}

// Ding unter der Maus, das vorderste zuerst
function greifeDing(r, mx, my) {
  if (!innen(r, mx, my)) {
    return null;
  }
  const x = ((mx - r.x) / r.w) * NETZ_N;
  const y = ((my - r.y) / r.h) * NETZ_N;
  let treffer = -1;
  szene.ding.forEach((o, i) => {
    const b = dingRahmen(o);
    if (x >= b[0] - 1 && x <= b[0] + b[2] + 1 && y >= b[1] - 1 && y <= b[1] + b[3] + 1 && (treffer < 0 || o.y >= szene.ding[treffer].y)) {
      treffer = i;
    }
  });
  if (treffer < 0) {
    return null;
  }
  laeuft = false;
  dingNr = treffer;
  const o = szene.ding[treffer];
  return { r, dx: o.x - x, dy: o.y - y };
}

function schiebeDing(mx, my) {
  const o = szene.ding[dingNr];
  if (!o) {
    return;
  }
  o.x = ((mx - zieht.r.x) / zieht.r.w) * NETZ_N + zieht.dx;
  o.y = ((my - zieht.r.y) / zieht.r.h) * NETZ_N + zieht.dy;
  dingInsBild(o);
}

function dingInsBild(o) {
  const [, , w, h] = dingRahmen(o);
  o.x = begrenzen(o.x, w / 2, NETZ_N - w / 2);
  o.y = begrenzen(o.y, h, NETZ_N);
}

function dingGroesse() {
  const o = szene && szene.ding[dingNr];
  return o ? Math.round(o.g) : 32;
}

function dingGroesseSetzen(v) {
  const o = szene.ding[dingNr];
  if (o) {
    laeuft = false;
    o.g = v;
    dingInsBild(o);
  }
}

// Szene im Rechteck r zeigen; pixelig: so wie das Netz sie bekommt
function zeigeSzene(r, pixelig) {
  zeigeBild(pixelig ? szeneNetz().l : szeneBild(), r, pixelig);
}

function rahmenIn(r, b, farbe, dicke, alpha, text) {
  const f = r.w / NETZ_N;
  noFill();
  stroke(...farbe, alpha === undefined ? 255 : alpha);
  strokeWeight(dicke);
  rect(r.x + b[0] * f, r.y + b[1] * f, b[2] * f, b[3] * f, 2);
  if (text) {
    marke(text, begrenzen(r.x + b[0] * f, r.x + 2, r.x + r.w - 110), Math.max(r.y + 12, r.y + b[1] * f - 12), farbe);
  }
}

function rasterLinien(r, n) {
  stroke(...FARBE.dunkelFlaeche, 70);
  strokeWeight(1);
  for (let i = 1; i < n; i++) {
    line(r.x + (i * r.w) / n, r.y, r.x + (i * r.w) / n, r.y + r.h);
    line(r.x, r.y + (i * r.h) / n, r.x + r.w, r.y + (i * r.h) / n);
  }
}

// Zahlenkarte als Bild: 0 dunkel, größter Wert hell. farbe: Zielfarbe oder weiß
function kartenLeinwand(d, n, k, kanal, hoch, farbe) {
  const l = neueLeinwand(n, n);
  const c = l.getContext("2d");
  const p = c.createImageData(n, n);
  const f = farbe || [255, 255, 255];
  for (let i = 0; i < n * n; i++) {
    const v = begrenzen(d[i * k + kanal] / hoch, 0, 1);
    p.data[i * 4] = f[0] * v;
    p.data[i * 4 + 1] = f[1] * v;
    p.data[i * 4 + 2] = f[2] * v;
    p.data[i * 4 + 3] = 255;
  }
  c.putImageData(p, 0, 0);
  return l;
}
