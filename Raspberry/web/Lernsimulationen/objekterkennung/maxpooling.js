// =============================================================================
//  maxpooling.js – Thema 4: Max-Pooling am ganzen Bild
// =============================================================================
const P_OVOR = { x: 24, y: 84, w: 540, h: 500, titel: "Vorher" };
const P_ONACH = { x: 580, y: 84, w: 540, h: 500, titel: "Nachher" };
const P_OEIN = { x: 1136, y: 84, w: 440, h: 500, titel: "Einstellungen" };
const P_OLUPE = { x: 24, y: 600, w: 1096, h: 284, titel: "Ein Quadrat genauer" };
const P_OTEXT = { x: 1136, y: 600, w: 440, h: 284, titel: "Was passiert hier?" };
const R_OVOR = { x: 82, y: 130, w: 424, h: 424 };
const R_ONACH = { x: 638, y: 130, w: 424, h: 424 };
const O_N = 64;

const O_QUELLEN = {
  krake: { name: "Krake", text: "Helles gewinnt. Dünne dunkle Arme verblassen im weißen Hintergrund, bei größeren Quadraten verschwinden sie ganz." },
  mittel: { name: "Mittelwert", text: "Nach dem Mittelwertfilter sind Nachbarn ähnlich, das Pooling ändert den Eindruck wenig." },
  kanten: { name: "Alle Kanten", text: "Kanten sind hell und gewinnen in ihrem Quadrat. Sie bleiben erhalten, obwohl das Bild viel kleiner wird." },
  eigen: { name: "Filter aus 3", text: "Hier kommt das Bild an, das du in Thema 3 mit deinem Filterkern erzeugt hast." },
};
const O_ARTEN = {
  max: { name: "Maximum", wort: "der hellste", kurz: "Max" },
  mittel: { name: "Durchschnitt", wort: "der Durchschnitt", kurz: "Mittel" },
  min: { name: "Minimum", wort: "der dunkelste", kurz: "Min" },
};
const O_EINS = 4.6; // Sekunden für das erste Quadrat
const O_ENDE = O_EINS + 7; // danach ist das ganze Bild fertig

let oQuelle = "krake";
let oArt = "max";
let oGroesse = 2;
let oSchritt = 2;
let oX = 11; // gewähltes Feld im Ergebnis
let oY = 11;
let oT = O_ENDE;
let oNurEins = false;
let oSieger = false;
let oEcht = false;
const oSpeicher = {};

// Bild, das ins Pooling hineingeht; am Rand wird der äußerste Pixel wiederholt
function oVorher() {
  const kern = { krake: Q_KERNE.gleich, mittel: Q_KERNE.mittel, kanten: Q_KERNE.alle, eigen: { k: qKern, t: qTeiler } }[oQuelle];
  return merke(oSpeicher, "vorher", `${kern.k}/${kern.t}`, () => {
    const b = qBild().d;
    const d = new Float32Array(O_N * O_N);
    for (let y = 0; y < O_N; y++) {
      for (let x = 0; x < O_N; x++) {
        let s = 0;
        for (let i = 0; i < 9; i++) {
          const xx = begrenzen(x + (i % 3) - 1, 0, O_N - 1);
          const yy = begrenzen(y + Math.floor(i / 3) - 1, 0, O_N - 1);
          s += b[yy * O_N + xx] * kern.k[i];
        }
        d[y * O_N + x] = begrenzen(Math.round(s / kern.t), 0, 255);
      }
    }
    return { d, l: kartenLeinwand(d, O_N, 1, 0, 255) };
  });
}

function oBreite() {
  return Math.floor((O_N - oGroesse) / oSchritt) + 1;
}

function oQuadrat(x, y) {
  const d = oVorher().d;
  return Array.from({ length: oGroesse * oGroesse }, (_, i) => d[(y * oSchritt + Math.floor(i / oGroesse)) * O_N + x * oSchritt + (i % oGroesse)]);
}

function oWert(werte) {
  return oArt === "max" ? Math.max(...werte) : oArt === "min" ? Math.min(...werte) : Math.round(werte.reduce((a, v) => a + v, 0) / werte.length);
}

function oNachher() {
  const vor = oVorher();
  return merke(oSpeicher, "nachher", `${oArt}/${oGroesse}/${oSchritt}/${oQuelle}/${qKern}/${qTeiler}`, () => {
    const n = oBreite();
    const d = new Float32Array(n * n);
    const gewinnt = new Float32Array(O_N * O_N);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const q = oQuadrat(x, y);
        d[y * n + x] = oWert(q);
        const i = q.indexOf(d[y * n + x]);
        if (oArt !== "mittel") {
          gewinnt[(y * oSchritt + Math.floor(i / oGroesse)) * O_N + x * oSchritt + (i % oGroesse)] = 1;
        }
      }
    }
    // Sieger bleiben, alles andere wird bläulich abgedunkelt
    const l = neueLeinwand(O_N, O_N);
    const c = l.getContext("2d");
    const p = c.createImageData(O_N, O_N);
    for (let i = 0; i < O_N * O_N; i++) {
      const v = vor.d[i];
      p.data.set(gewinnt[i] ? [v, v, v, 255] : [30 + v * 0.12, 50 + v * 0.16, 90 + v * 0.22, 255], i * 4);
    }
    c.putImageData(p, 0, 0);
    return { n, d, l: kartenLeinwand(d, n, 1, 0, 255), sieger: l };
  });
}

function oEinstellen(name, wert) {
  laeuft = false;
  oT = O_ENDE;
  if (name === "groesse") {
    oGroesse = wert;
    oSchritt = wert; // üblich: Quadrate liegen lückenlos nebeneinander
  } else if (name === "schritt") {
    oSchritt = wert;
  } else if (name === "art") {
    oArt = wert;
  } else {
    oQuelle = wert;
  }
  oX = Math.min(oX, oBreite() - 1);
  oY = Math.min(oY, oBreite() - 1);
}

function oVorrechnen() {
  oT = 0;
  oNurEins = true;
  laeuft = true;
}

const THEMA_MAXPOOLING = {
  start() {
    oQuelle = "krake";
    oArt = "max";
    oGroesse = 2;
    oSchritt = 2;
    oX = 11;
    oY = 11;
    oT = O_ENDE;
    oSieger = false;
    oEcht = false;
  },
  spiel() {
    if (oT >= O_ENDE) {
      oT = 0;
      oNurEins = false;
    }
    return true;
  },
  logik(dt) {
    oT += dt;
    if (oT >= O_ENDE || (oNurEins && oT >= O_EINS)) {
      oT = O_ENDE;
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    oNurEins = false;
    const k = oGroesse * oGroesse;
    const marken = [...Array.from({ length: k }, (_, i) => ((i + 0.9) / k) * (O_EINS - 1.4)), O_EINS - 0.01, O_ENDE];
    const naechste = marken.find((m) => m > oT + 0.001);
    oT = naechste === undefined ? marken[0] : naechste;
  },
  greifen: (mx, my) => (innen(R_OVOR, mx, my) ? "vorher" : innen(oNachherRahmen(), mx, my) ? "nachher" : null),
  ziehen(mx, my) {
    laeuft = false;
    oT = O_ENDE;
    const n = oBreite();
    const r = zieht === "vorher" ? R_OVOR : oNachherRahmen();
    const f = (v) => (zieht === "vorher" ? Math.floor((v * O_N) / oSchritt) : Math.floor(v * n));
    oX = begrenzen(f((mx - r.x) / r.w), 0, n - 1);
    oY = begrenzen(f((my - r.y) / r.h), 0, n - 1);
  },
  zeichne: zeichneMaxPooling,
};

// wahre Größe: ein Pixel ist nachher so groß wie vorher
function oNachherRahmen() {
  if (!oEcht) {
    return R_ONACH;
  }
  const w = (R_ONACH.w * oBreite()) / O_N;
  return { x: R_ONACH.x + (R_ONACH.w - w) / 2, y: R_ONACH.y + (R_ONACH.h - w) / 2, w, h: w };
}

function zeichneMaxPooling() {
  const vor = oVorher();
  const nach = oNachher();
  const n = nach.n;
  const fertig = Math.floor(begrenzen((oT - O_EINS) / (O_ENDE - O_EINS), 0, 1) * n * n);
  const wandert = oT >= O_EINS && oT < O_ENDE;
  const x = wandert ? fertig % n : oX;
  const y = wandert ? Math.min(n - 1, Math.floor(fertig / n)) : oY;
  const g = R_OVOR.w / O_N;

  panel(P_OVOR);
  zeigeBild(oSieger && oArt !== "mittel" ? nach.sieger : vor.l, R_OVOR, true);
  // Raster der Quadrate, solange sie lückenlos liegen
  if (oSchritt === oGroesse && !oSieger) {
    stroke(...FARBE.blau, 70);
    strokeWeight(1);
    for (let i = 1; i < n; i++) {
      const p = i * oSchritt * g;
      line(R_OVOR.x + p, R_OVOR.y, R_OVOR.x + p, R_OVOR.y + n * oSchritt * g);
      line(R_OVOR.x, R_OVOR.y + p, R_OVOR.x + n * oSchritt * g, R_OVOR.y + p);
    }
  }
  schreibe(`${O_N} × ${O_N} = ${tausender(O_N * O_N)} Pixel`, 294, 570, 14.5, FARBE.text, { h: CENTER, fett: true });

  panel(P_ONACH);
  const r = oNachherRahmen();
  qTeilbild(nach.l, r, n, fertig);
  if (oT >= O_EINS - 1.4 && oT < O_EINS) {
    const z = r.w / n;
    const h = nach.d[oY * n + oX];
    noStroke();
    fill(h, h, h);
    rect(r.x + oX * z, r.y + oY * z, z, z);
  }
  schreibe(`${n} × ${n} = ${tausender(n * n)} Pixel${oEcht ? "" : ", größer gezeichnet"}`, 850, 570, 14.5, FARBE.text, { h: CENTER, fett: true });
  qRahmen(R_OVOR, O_N, x * oSchritt, y * oSchritt, oGroesse);
  qRahmen(r, n, x, y, 1);

  panel(P_OEIN);
  schreibe("Welches Bild kommt hinein?", 1160, 138, 14.5, FARBE.text, { fett: true });
  schreibe("Was bleibt vom Quadrat übrig?", 1160, 250, 14.5, FARBE.text, { fett: true });
  reglerText("Größe des Quadrats", `${oGroesse} × ${oGroesse}`, 1160, 334, 1552);
  reglerText("Schrittweite", oSchritt === 1 ? "1 Pixel" : `${oSchritt} Pixel`, 1160, 404, 1552);
  if (oSchritt < oGroesse) {
    schreibe("Quadrate überlappen sich", 1160, 448, 13.5, FARBE.grau);
  } else if (oSchritt > oGroesse) {
    schreibe("Zwischen den Quadraten gehen Pixel verloren", 1160, 448, 13.5, FARBE.akzent);
  } else {
    schreibe("Quadrate liegen genau nebeneinander, das ist üblich", 1160, 448, 13.5, FARBE.grau);
  }

  if (oSieger && oArt === "mittel") {
    schreibe("Beim Durchschnitt gibt es keinen Sieger", 1160, 556, 13.5, FARBE.akzent);
  }

  panel(P_OLUPE);
  zeichneOLupe(x, y);

  panel(P_OTEXT);
  const anteil = (n * n) / (O_N * O_N);
  schreibe(`Übrig bleiben ${prozent(anteil, anteil < 0.1 ? 1 : 0)} der Pixel`, 1160, 652, 18, FARBE.akzent, { titel: true, fett: true });
  let ende = schreibeAbsatz(oArt === "max" ? O_QUELLEN[oQuelle].text : oArt === "min" ? "Jetzt gewinnt das Dunkelste. Dunkle Linien werden dicker, helle Kanten verschwinden." : "Alle Pixel zählen gleich viel. Das Bild wird weicher, starke Einzelwerte gehen unter.", 1160, 670, 392, 15, FARBE.text);
  ende = schreibeAbsatz("Ein CNN merkt sich so: „Irgendwo in diesem Quadrat war das Muster.“ Wo genau, ist nicht mehr wichtig. Die nächste Schicht hat viel weniger zu rechnen.", 1160, ende + 10, 392, 15, FARBE.text);
  schreibe("Gelernt wird beim Pooling nichts.", 1160, Math.max(862, ende + 14), 14.5, FARBE.text, { fett: true });
}

function zeichneOLupe(x, y) {
  const werte = oQuadrat(x, y);
  const anzahl = werte.length;
  const langsam = oT < O_EINS;
  const nr = langsam ? Math.min(anzahl - 1, Math.floor((oT / (O_EINS - 1.4)) * anzahl)) : anzahl - 1;
  const alle = !langsam || oT >= O_EINS - 1.4;
  const bisher = oWert(werte.slice(0, nr + 1));
  const sieger = oArt === "mittel" ? -1 : werte.indexOf(bisher);
  const b = 208;
  const g = b / oGroesse;
  const x0 = 60;
  const y0 = 656;
  schreibe(`${anzahl} Pixel aus dem Quadrat`, x0 + b / 2, 645, 13.5, FARBE.grau, { h: CENTER });
  feld({ x: x0, y: y0, w: b, h: b });
  werte.forEach((v, i) => {
    const kx = x0 + (i % oGroesse) * g;
    const ky = y0 + Math.floor(i / oGroesse) * g;
    qKachel(kx, ky, g, String(v), qGrau(v), Math.min(28, g * 0.4));
    if (i > nr) {
      noStroke();
      fill(...FARBE.flaeche, 190);
      rect(kx, ky, g, g);
    }
  });
  noFill();
  strokeWeight(3);
  stroke(...FARBE.neutral);
  if (langsam && !alle) {
    rect(x0 + (nr % oGroesse) * g, y0 + Math.floor(nr / oGroesse) * g, g, g, 4);
  }
  if (sieger >= 0) {
    stroke(...FARBE.senf);
    strokeWeight(5);
    rect(x0 + (sieger % oGroesse) * g, y0 + Math.floor(sieger / oGroesse) * g, g, g, 4);
  }
  pfeil(300, 760, 372, 760, FARBE.senf, 5, 16);
  schreibe(alle ? O_ARTEN[oArt].wort : `bisher ${O_ARTEN[oArt].wort}`, 456, 684, 14, FARBE.grau, { h: CENTER });
  qKachel(400, 704, 112, String(bisher), qGrau(bisher), 34);
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(3);
  rect(400, 704, 112, 112, 5);
  schreibe("ein Pixel im neuen Bild", 456, 836, 13.5, FARBE.grau, { h: CENTER });

  const kurz = anzahl <= 4 ? werte.join(", ") : `${werte.slice(0, 3).join(", ")}, … ${werte[anzahl - 1]}`;
  schreibe(`${O_ARTEN[oArt].kurz}(${kurz}) = ${oWert(werte)}`, 580, 676, 21, FARBE.text, { mono: true, fett: true });
  const satz = oArt === "max"
    ? "Alle Pixel im Quadrat vergleichen und nur den größten Wert behalten. Die anderen werden weggeworfen."
    : oArt === "min"
      ? "Alle Pixel im Quadrat vergleichen und nur den kleinsten Wert behalten. Im CNN ist das unüblich."
      : "Alle Pixel im Quadrat addieren und durch ihre Anzahl teilen. Das heißt Average-Pooling und kommt oft am Ende eines CNN vor.";
  const ende = schreibeAbsatz(satz, 580, 702, 512, 16, FARBE.text);
  schreibeAbsatz(oSchritt === 1 ? "Danach rückt das Quadrat nur einen Pixel weiter. Das Bild bleibt fast so groß wie vorher." : `Danach springt das Quadrat um ${oSchritt} Pixel weiter. Deshalb wird das Bild in jeder Richtung etwa ${oSchritt}-mal kleiner.`, 580, ende + 10, 512, 16, FARBE.text);
}
