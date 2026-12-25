// =============================================================================
//  faltung.js – Thema 3: Faltung am Bild der Datenkrake
// =============================================================================
const P_QBILD = { x: 24, y: 84, w: 540, h: 440, titel: "Vorher: Datenkrake in Grau, 64 × 64 Pixel" };
const P_QFALT = { x: 580, y: 84, w: 540, h: 440, titel: "Nachher: die Karte dieses Filters, 62 × 62" };
const P_QKERN = { x: 1136, y: 84, w: 440, h: 440, titel: "Filterkern wählen oder selbst eintragen" };
const P_QRECHNEN = { x: 24, y: 540, w: 1096, h: 344, titel: "So entsteht ein einziger Pixel" };
const P_QTEXT = { x: 1136, y: 540, w: 440, h: 344, titel: "Faltung und Karte" };
const R_QBILD = { x: 111, y: 128, w: 366, h: 366 };
const R_QFALT = { x: 667, y: 128, w: 366, h: 366 };
const Q_N = 64;
const Q_F = 62; // ohne Rand: Der Filter muss ganz ins Bild passen

const Q_KERNE = {
  mittel: { name: "Mittelwert", k: [1, 1, 1, 1, 1, 1, 1, 1, 1], t: 9, text: "Durchschnitt aus neun Pixeln. Das Bild wird unscharf, kleine Störungen verschwinden." },
  gauss: { name: "Gauß", k: [1, 2, 1, 2, 4, 2, 1, 2, 1], t: 16, text: "Auch ein Durchschnitt, aber die Mitte zählt am meisten. Das Bild wird sanfter unscharf." },
  senkrecht: { name: "Kanten |", k: KANTE_SENKRECHT, t: 1, text: "Rechts minus links. Auf glatten Flächen kommt 0 heraus, an senkrechten Kanten viel." },
  waagerecht: { name: "Kanten —", k: KANTE_WAAGERECHT, t: 1, text: "Unten minus oben. Jetzt leuchten die waagerechten Kanten auf." },
  alle: { name: "Alle Kanten", k: [-1, -1, -1, -1, 8, -1, -1, -1, -1], t: 1, text: "Achtmal die Mitte minus alle Nachbarn. Kanten in jeder Richtung leuchten auf." },
  scharf: { name: "Schärfen", k: [0, -1, 0, -1, 5, -1, 0, -1, 0], t: 1, text: "Unterschiede zu den Nachbarn werden größer, das Bild wirkt schärfer." },
  gleich: { name: "Unverändert", k: [0, 0, 0, 0, 1, 0, 0, 0, 0], t: 1, text: "Nur die Mitte zählt. Ein guter Startpunkt für eigene Zahlen." },
  eigen: { name: "Eigener", k: null, t: 1, text: "Dein eigener Filter. Bild zu hell? Dann größer teilen. Ein CNN findet solche Zahlen beim Training selbst." },
};

// Ablauf in Sekunden: neun Summanden, Ergebnis, dann das ganze Bild
const Q_TAKT = 0.95;
const Q_SUMME = 9 * Q_TAKT;
const Q_EINER = Q_SUMME + 2.4;
const Q_ENDE = Q_EINER + 8;

let qArt = "mittel";
let qKern = Q_KERNE.mittel.k.slice();
let qTeiler = 9;
let qX = 26; // gewählte Stelle, linke obere Ecke des Fensters
let qY = 22;
let qT = Q_ENDE;
let qNurEins = false; // nur die gewählte Stelle vorrechnen
const qSpeicher = {};

function qBild() {
  return merke(qSpeicher, "bild", 1, () => {
    const b = alsGrau(verkleinern(KRAKE, Q_N, Q_N));
    const d = Float32Array.from({ length: Q_N * Q_N }, (_, i) => Math.round(b.d[i * 3]));
    return { d, l: kartenLeinwand(d, Q_N, 1, 0, 255) };
  });
}

function qNeun(x, y) {
  const d = qBild().d;
  return Array.from({ length: 9 }, (_, i) => d[(y + Math.floor(i / 3)) * Q_N + x + (i % 3)]);
}

function qErgebnis() {
  return merke(qSpeicher, "ergebnis", `${qKern}/${qTeiler}`, () => {
    const d = new Float32Array(Q_F * Q_F);
    for (let y = 0; y < Q_F; y++) {
      for (let x = 0; x < Q_F; x++) {
        const s = qNeun(x, y).reduce((a, v, i) => a + v * qKern[i], 0) / qTeiler;
        d[y * Q_F + x] = begrenzen(Math.round(s), 0, 255);
      }
    }
    return { d, l: kartenLeinwand(d, Q_F, 1, 0, 255) };
  });
}

function qKernWaehlen(id) {
  laeuft = false;
  qArt = id;
  if (Q_KERNE[id].k) {
    qKern = Q_KERNE[id].k.slice();
    qTeiler = Q_KERNE[id].t;
  }
  qT = Q_ENDE;
}

// Zahl aus einem Eingabefeld; auch mit Komma, leer zählt als 0
function qEintragen(i, text) {
  const v = Number(String(text).replace(",", "."));
  if (!Number.isFinite(v)) {
    return;
  }
  laeuft = false;
  qT = Q_ENDE;
  qArt = "eigen";
  if (i < 9) {
    qKern[i] = begrenzen(v, -99, 99);
  } else {
    qTeiler = v === 0 ? 1 : begrenzen(v, -999, 999);
  }
}

function qVorrechnen() {
  qT = 0;
  qNurEins = true;
  laeuft = true;
}

const THEMA_FALTUNG = {
  start() {
    qKernWaehlen("mittel");
    qX = 26;
    qY = 22;
  },
  spiel() {
    if (qT >= Q_ENDE) {
      qT = 0;
      qNurEins = false;
    }
    return true;
  },
  logik(dt) {
    qT += dt;
    if (qT >= Q_ENDE || (qNurEins && qT >= Q_EINER)) {
      qT = Q_ENDE;
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    qNurEins = false;
    const marken = [...Array.from({ length: 9 }, (_, i) => (i + 0.99) * Q_TAKT), Q_EINER - 0.01, Q_ENDE];
    const naechste = marken.find((m) => m > qT + 0.02);
    qT = naechste === undefined ? marken[0] : naechste;
  },
  greifen: (mx, my) => (innen(R_QBILD, mx, my) ? "bild" : innen(R_QFALT, mx, my) ? "falten" : null),
  ziehen(mx, my) {
    laeuft = false;
    qT = Q_ENDE;
    const vorher = zieht === "bild";
    const r = vorher ? R_QBILD : R_QFALT;
    const n = vorher ? Q_N : Q_F;
    const mitte = vorher ? 1 : 0; // im Bild zeigt die Maus auf die Mitte des Fensters
    qX = begrenzen(Math.floor(((mx - r.x) / r.w) * n) - mitte, 0, Q_F - 1);
    qY = begrenzen(Math.floor(((my - r.y) / r.h) * n) - mitte, 0, Q_F - 1);
  },
  zeichne: zeichneFaltung,
};

function qText(v) {
  return Number.isInteger(v) ? String(v) : zahl(v, 1);
}

function qGrau(v) {
  const h = begrenzen(v, 0, 255);
  return [[h, h, h], schriftAuf(h)];
}

// die ersten „fertig“ Felder eines Ergebnisbildes zeigen, Zeile für Zeile
function qTeilbild(l, r, n, fertig) {
  feld(r);
  const zeile = Math.floor(fertig / n);
  const g = r.w / n;
  for (const [y, h, w] of [[0, zeile * g, r.w], [zeile * g, g, (fertig % n) * g]]) {
    if (h > 0 && w > 0) {
      ausschnitt(r.x, r.y + y, w, h);
      zeigeBild(l, r, true);
      ausschnittEnde();
    }
  }
}

function qRahmen(r, n, x, y, w) {
  const g = r.w / n;
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(4);
  rect(r.x + x * g - 2, r.y + y * g - 2, w * g + 4, w * g + 4, 3);
}

function qKachel(x, y, g, text, farben, groesse) {
  noStroke();
  fill(...farben[0]);
  rect(x + 1, y + 1, g - 2, g - 2, 4);
  schreibe(text, x + g / 2, y + g / 2, groesse, farben[1], { mono: true, fett: true, h: CENTER });
}

function zeichneFaltung() {
  const e = qErgebnis();
  // Wo steht das Fenster gerade, und wie viel ist schon fertig?
  const falten = Math.floor(begrenzen((qT - Q_EINER) / (Q_ENDE - Q_EINER), 0, 1) * Q_F * Q_F);
  const wandert = qT >= Q_EINER && qT < Q_ENDE;
  const x = wandert ? falten % Q_F : qX;
  const y = wandert ? Math.min(Q_F - 1, Math.floor(falten / Q_F)) : qY;

  panel(P_QBILD);
  zeigeBild(qBild().l, R_QBILD, true);
  panel(P_QFALT);
  qTeilbild(e.l, R_QFALT, Q_F, falten);
  if (qT >= Q_SUMME && qT < Q_ENDE) {
    const g = R_QFALT.w / Q_F;
    const h = e.d[qY * Q_F + qX];
    noStroke();
    fill(h, h, h);
    rect(R_QFALT.x + qX * g, R_QFALT.y + qY * g, g, g);
  }
  qRahmen(R_QBILD, Q_N, x, y, 3);
  qRahmen(R_QFALT, Q_F, x, y, 1);
  schreibe("Fenster mit der Maus verschieben", 294, 509, 13.5, FARBE.grau, { h: CENTER });
  schreibe("Pixel anklicken, unten steht die Rechnung", 850, 509, 13.5, FARBE.grau, { h: CENTER });

  panel(P_QRECHNEN);
  zeichneSumme(e, x, y);

  panel(P_QKERN);
  schreibe("geteilt durch", 1160, 460, 14.5, FARBE.text, { fett: true });
  schreibe(Q_KERNE[qArt].name, 1380, 306, 17, FARBE.text, { titel: true, fett: true });
  schreibeAbsatz(Q_KERNE[qArt].text, 1380, 322, 176, 14.5, FARBE.text);

  panel(P_QTEXT);
  let ende = schreibeAbsatz("Faltung heißt: Der Filterkern wandert Pixel für Pixel über das Bild und rechnet überall dasselbe.", 1160, 586, 392, 15.5, FARBE.text);
  schreibe("Was ist eine Karte?", 1160, ende + 24, 16, FARBE.akzent, { fett: true });
  ende = schreibeAbsatz("Das Ergebnisbild eines Filters. Sie zeigt wie eine Landkarte, wo im Bild sein Muster vorkommt. Englisch: Feature Map.", 1160, ende + 38, 392, 15.5, FARBE.text);
  schreibeAbsatz("In einem CNN arbeiten viele Filter nebeneinander: 8 Filter ergeben 8 Karten.", 1160, ende + 12, 392, 15.5, FARBE.text);
}

function zeichneSumme(e, x, y) {
  const neun = qNeun(x, y);
  const produkte = neun.map((v, i) => v * qKern[i]);
  // Beim Vorrechnen leuchtet ein Wert nach dem anderen auf, sonst sind alle da
  const langsam = qT < Q_SUMME;
  const nr = langsam ? Math.floor(qT / Q_TAKT) : 9;
  const t = langsam ? (qT / Q_TAKT) % 1 : 1;
  const flug = weich(begrenzen((t - 0.3) / 0.5, 0, 1)); // Produkt wandert nach unten in die Summe
  const da = langsam ? nr + (t >= 0.8 ? 1 : 0) : 9; // so viele Werte sind schon addiert
  const summe = produkte.slice(0, da).reduce((a, v) => a + v, 0);
  const g = 52;

  schreibe("neun Pixel", 126, 594, 14, FARBE.grau, { h: CENTER });
  schreibe("Filterkern", 338, 594, 14, FARBE.grau, { h: CENTER });
  feld({ x: 48, y: 608, w: 3 * g, h: 3 * g });
  schreibe("×", 232, 686, 28, FARBE.text, { fett: true, h: CENTER });
  for (let i = 0; i < 9; i++) {
    const kx = (i % 3) * g;
    const ky = Math.floor(i / 3) * g;
    qKachel(48 + kx, 608 + ky, g, qText(neun[i]), qGrau(neun[i]), 17);
    const f = qKern[i] < 0 ? FARBE.akzent : FARBE.senf;
    qKachel(260 + kx, 608 + ky, g, qText(qKern[i]), [[...f, qKern[i] === 0 ? 20 : 70], FARBE.text], 17);
    if (langsam && i !== nr) {
      // alles außer dem aktuellen Paar tritt zurück
      noStroke();
      fill(...FARBE.flaeche, i < nr ? 120 : 185);
      rect(48 + kx, 608 + ky, g, g);
      rect(260 + kx, 608 + ky, g, g);
    }
  }
  if (langsam) {
    for (const px of [48, 260]) {
      noFill();
      stroke(...FARBE.senf);
      strokeWeight(5);
      rect(px + (nr % 3) * g, 608 + Math.floor(nr / 3) * g, g, g, 5);
    }
  }

  // rechts daneben: das aktuelle Produkt groß
  if (langsam) {
    schreibe(`${nr + 1}. Paar`, 470, 622, 15, FARBE.grau);
    schreibe(`${qText(neun[nr])} × ${qText(qKern[nr])} = ${qText(produkte[nr])}`, 470, 658, 28, FARBE.text, { mono: true, fett: true });
    schreibe("Summe bis jetzt", 830, 622, 15, FARBE.grau);
    schreibe(qText(summe), 830, 658, 28, FARBE.akzent, { mono: true, fett: true });
  } else {
    schreibe("Jeder Pixel wird mit der Zahl multipliziert,", 470, 622, 15.5, FARBE.text);
    schreibe("die im Filterkern an derselben Stelle steht.", 470, 644, 15.5, FARBE.text);
    schreibe("Alle neun Produkte zusammenzählen, fertig.", 470, 672, 15.5, FARBE.text);
    schreibe("Dann rückt das Fenster einen Pixel weiter und alles", 470, 706, 15.5, FARBE.text);
    schreibe("beginnt von vorn. Dieses Wandern heißt Faltung.", 470, 728, 15.5, FARBE.text);
  }

  // Summe: neun Plätze mit Plus dazwischen
  const b = 116;
  for (let i = 0; i < 9; i++) {
    const sx = 48 + i * b;
    const jetzt = langsam && i === nr;
    stroke(...(jetzt ? FARBE.senf : FARBE.linie));
    strokeWeight(jetzt ? 3.5 : 1);
    fill(...FARBE.papier);
    rect(sx, 776, b - 28, 38, 7);
    if (i < da) {
      schreibe(qText(produkte[i]), sx + (b - 28) / 2, 795, 18, produkte[i] < 0 ? FARBE.akzent : FARBE.text, { mono: true, fett: true, h: CENTER });
    }
    if (i > 0) {
      schreibe("+", sx - 14, 795, 22, i < da ? FARBE.senf : FARBE.linie, { fett: true, h: CENTER });
    }
  }
  if (langsam && t >= 0.3 && t < 0.8) {
    const ziel = 48 + nr * b + (b - 28) / 2;
    schreibe(qText(produkte[nr]), 690 + (ziel - 690) * flug, 658 + (795 - 658) * flug, 24, FARBE.senf, { mono: true, fett: true, h: CENTER });
  }

  if (da === 9) {
    const roh = Math.round((summe / qTeiler) * 10) / 10;
    const wert = e.d[y * Q_F + x];
    const teil = qTeiler === 1 ? "" : ` : ${qText(qTeiler)} = ${qText(roh)}`;
    const zeile = `Summe ${qText(Math.round(summe * 10) / 10)}${teil}`;
    schreibe(zeile, 48, 848, 22, FARBE.akzent, { mono: true, fett: true });
    const zx = 48 + zeile.length * 13.4 + 20;
    pfeil(zx, 848, zx + 44, 848, FARBE.senf, 4, 13);
    qKachel(zx + 58, 824, 48, String(wert), qGrau(wert), 17);
    noFill();
    stroke(...FARBE.senf);
    strokeWeight(3);
    rect(zx + 58, 824, 48, 48, 4);
    const grund = roh < 0 ? "Unter 0 gibt es kein Grau, also schwarz" : roh > 255 ? "Heller als 255 geht nicht, also weiß" : Number.isInteger(roh) ? "neuer Pixel rechts oben" : "gerundet, das ist der neue Pixel rechts oben";
    schreibe(grund, zx + 122, 848, 15, FARBE.text);
  }
}
