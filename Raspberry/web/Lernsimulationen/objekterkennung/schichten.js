// =============================================================================
//  schichten.js – Thema 6: ein echtes CNN Schicht für Schicht
// =============================================================================
const P_SBILD = { x: 24, y: 84, w: 420, h: 440, titel: "Eingabe: 96 × 96 Pixel" };
const P_SKARTEN = { x: 460, y: 84, w: 700, h: 560, titel: "Karten: eine je Filter" };
const P_SGROSS = { x: 1176, y: 84, w: 400, h: 560, titel: "Eine Karte genauer" };
const P_SINFO = { x: 24, y: 540, w: 420, h: 344, titel: "Diese Schicht" };
const P_SWEG = { x: 460, y: 660, w: 1116, h: 224, titel: "Der Weg durch das Netz" };
const R_SBILD = { x: 50, y: 136, w: 368, h: 368 };
const R_SGROSS = { x: 1206, y: 134, w: 340, h: 340 };
// so viele Pixel der Eingabe überblickt ein Feld der Schicht, und so viele liegen zwischen zwei Feldern
const S_SICHT = [[4, 2], [10, 4], [22, 8], [38, 8], [54, 8]];
const S_TEXT = [
  "Die ersten Filter reagieren auf Einfaches: Farben, helle und dunkle Kanten. Man erkennt das Bild noch gut.",
  "Aus Kanten und Farben werden Muster, zum Beispiel Streifen, Ecken oder Farbflächen.",
  "Nur noch 12 × 12 Felder. Die Karten zeigen, wo etwas Auffälliges ist, nicht mehr, wie es aussieht.",
  "Einzelne Filter reagieren jetzt vor allem auf eine Art: Filter 9 auf die Palette, Filter 25 auf die Dose.",
  "Filter 15 findet die Krake, Filter 8 und 28 finden die Palette. Aus allen 32 Karten zusammen liest das Netz seine Antwort ab. Jedes Feld überblickt etwa ein Drittel des Bildes.",
];

let sSchicht = 0;
let sFilter = 0;
let sFeld = null; // gewähltes Feld in der Karte
let sGelernt = true;
let sT = 0;
const sSpeicher = {};

function sErgebnis() {
  if (sGelernt) {
    return szeneNetz().r;
  }
  return merke(sSpeicher, "zufall", szeneSchluessel(), () => netzRechnen(szeneNetz().b, ZUFALLSNETZ));
}

// alle Karten einer Schicht als Bilder, gleicher Maßstab je Karte
function sBilder() {
  return merke(sSpeicher, `bilder${sSchicht}`, `${sGelernt}/${szeneSchluessel()}`, () => {
    const k = sErgebnis().karten[sSchicht];
    return Array.from({ length: k.k }, (_, f) => {
      let hoch = 0;
      let summe = 0;
      for (let i = f; i < k.d.length; i += k.k) {
        hoch = Math.max(hoch, k.d[i]);
        summe += k.d[i];
      }
      // deutlich: ein paar Felder leuchten, der Rest bleibt dunkel
      return { deutlich: hoch - (3 * summe) / (k.n * k.n), l: kartenLeinwand(k.d, k.n, k.k, f, hoch || 1) };
    });
  });
}

function sStaerkster() {
  const b = sBilder();
  return b.reduce((a, q, i) => (q.deutlich > b[a].deutlich ? i : a), 0);
}

// hellstes Feld der gewählten Karte
function sHellstes() {
  const k = sErgebnis().karten[sSchicht];
  const rand = k.n > 12 ? 1 : 0; // am Bildrand rechnet der Filter mit Nullen, das täuscht
  let best = rand * (k.n + 1);
  for (let i = 0; i < k.n * k.n; i++) {
    const x = i % k.n;
    const y = Math.floor(i / k.n);
    if (Math.min(x, y, k.n - 1 - x, k.n - 1 - y) >= rand && k.d[i * k.k + sFilter] > k.d[best * k.k + sFilter]) {
      best = i;
    }
  }
  return [best % k.n, Math.floor(best / k.n)];
}

function sGehe(i) {
  sSchicht = i;
  sFilter = sGelernt && i === 3 ? 8 : sGelernt && i === 4 ? 14 : sStaerkster();
  sFeld = null;
}

function sPlatz(f) {
  const n = KANAELE[sSchicht + 1];
  const sp = n <= 8 ? 4 : n <= 16 ? 5 : n <= 24 ? 6 : 7;
  const g = Math.min((664 - (sp - 1) * 8) / sp, (492 - (Math.ceil(n / sp) - 1) * 8) / Math.ceil(n / sp));
  const x0 = 810 - (sp * (g + 8) - 8) / 2;
  const y0 = 136 + (492 - Math.ceil(n / sp) * (g + 8) + 8) / 2;
  return { x: x0 + (f % sp) * (g + 8), y: y0 + Math.floor(f / sp) * (g + 8), w: g, h: g };
}

const THEMA_SCHICHTEN = {
  start() {
    szeneStart();
    sGelernt = true;
    sGehe(0);
  },
  spiel() {
    sGehe(0);
    sT = 0;
    return true;
  },
  logik(dt) {
    sT += dt;
    if (sT > 2.4) {
      sT = 0;
      if (sSchicht >= 4) {
        laeuft = false;
      } else {
        sGehe(sSchicht + 1);
      }
    }
  },
  schritt() {
    laeuft = false;
    sGehe((sSchicht + 1) % 5);
  },
  greifen(mx, my) {
    for (let f = 0; f < KANAELE[sSchicht + 1]; f++) {
      if (innen(sPlatz(f), mx, my)) {
        laeuft = false;
        sFilter = f;
        sFeld = null;
        return null;
      }
    }
    for (let i = 0; i < 5; i++) {
      if (innen({ x: 640 + i * 150, y: 700, w: 130, h: 170 }, mx, my)) {
        laeuft = false;
        sGehe(i);
        return null;
      }
    }
    if (innen(R_SGROSS, mx, my)) {
      laeuft = false;
      return "feld";
    }
    return greifeDing(R_SBILD, mx, my);
  },
  ziehen(mx, my) {
    if (zieht === "feld") {
      const n = sErgebnis().karten[sSchicht].n;
      sFeld = [begrenzen(Math.floor(((mx - R_SGROSS.x) / R_SGROSS.w) * n), 0, n - 1), begrenzen(Math.floor(((my - R_SGROSS.y) / R_SGROSS.h) * n), 0, n - 1)];
    } else {
      schiebeDing(mx, my);
    }
  },
  zeichne: zeichneSchichten,
};

function zeichneSchichten() {
  const k = sErgebnis().karten[sSchicht];
  const b = sBilder();
  const [fx, fy] = sFeld || sHellstes();
  const [sicht, abstand] = S_SICHT[sSchicht];

  panel(P_SBILD);
  zeigeSzene(R_SBILD, true);
  // Ausschnitt, den das gewählte Feld überblickt
  const ms = R_SBILD.w / NETZ_N;
  const mitte = [(fx + 0.5) * abstand, (fy + 0.5) * abstand];
  ausschnitt(R_SBILD.x, R_SBILD.y, R_SBILD.w, R_SBILD.h);
  noStroke();
  fill(...FARBE.senf, 40);
  stroke(...FARBE.senf);
  strokeWeight(3);
  rect(R_SBILD.x + (mitte[0] - sicht / 2) * ms, R_SBILD.y + (mitte[1] - sicht / 2) * ms, sicht * ms, sicht * ms);
  ausschnittEnde();

  panel(P_SKARTEN);
  b.forEach((q, f) => {
    const p = sPlatz(f);
    zeigeBild(q.l, p, true);
    if (f === sFilter) {
      noFill();
      stroke(...FARBE.senf);
      strokeWeight(4);
      rect(p.x - 2, p.y - 2, p.w + 4, p.h + 4, 3);
    }
  });

  panel(P_SGROSS);
  zeigeBild(b[sFilter].l, R_SGROSS, true);
  const z = R_SGROSS.w / k.n;
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(3);
  rect(R_SGROSS.x + fx * z - 1, R_SGROSS.y + fy * z - 1, z + 2, z + 2);
  schreibe(`Schicht ${sSchicht + 1}, Filter ${sFilter + 1} von ${k.k}`, 1206, 500, 16, FARBE.text, { fett: true });
  schreibe(`Wert im Feld: ${zahl(k.d[(fy * k.n + fx) * k.k + sFilter], 2)}`, 1206, 528, 15, FARBE.text, { mono: true });
  schreibeAbsatz(`Das gelb umrandete Feld überblickt ${sicht} × ${sicht} Pixel der Eingabe, links gelb markiert. Feld anklicken oder ziehen.`, 1206, 550, 340, 15, FARBE.text);

  panel(P_SINFO);
  const g = GEWICHTE[sSchicht];
  const zeilen = [
    ["Filter", String(g.aus)],
    ["Größe je Filter", `3 × 3 × ${g.ein}`],
    ["gelernte Zahlen", tausender(g.w.length + g.b.length)],
    ["Ergebnis", `${k.n} × ${k.n} × ${k.k}`],
  ];
  zeilen.forEach(([n, w], i) => {
    schreibe(n, 48, 596 + i * 28, 15, FARBE.text);
    schreibe(w, 420, 596 + i * 28, 16, FARBE.text, { mono: true, fett: true, h: RIGHT });
  });
  schreibeAbsatz(sGelernt ? S_TEXT[sSchicht] : "Vor dem Training stehen in den Filtern nur Zufallszahlen. Die Karten sehen beliebig aus, das Netz kann noch nichts unterscheiden.", 48, 712, 372, 15.5, sGelernt ? FARBE.text : FARBE.akzent);

  panel(P_SWEG);
  const summe = GEWICHTE.reduce((a, s) => a + s.w.length + s.b.length, 0);
  zeichneBlock(545, 96, 3, "Bild", false);
  for (let i = 0; i < 5; i++) {
    pfeil(640 + i * 150 - 34, 766, 640 + i * 150 - 4, 766, FARBE.neutral, 3, 11);
    zeichneBlock(695 + i * 150, sErgebnis().karten[i].n, KANAELE[i + 1], `Schicht ${i + 1}`, i === sSchicht);
  }
  schreibe("Zusammen", 1410, 726, 14, FARBE.grau);
  schreibe(tausender(summe), 1410, 752, 22, FARBE.akzent, { mono: true, fett: true });
  schreibeAbsatz("gelernte Zahlen. Vorn große Karten, hinten kleine, aber mehr davon.", 1410, 772, 152, 13.5, FARBE.text);
}

// Block aus Karten: Höhe wie Auflösung, Breite wie Anzahl der Karten
function zeichneBlock(cx, n, kanaele, name, an) {
  const h = 30 + n * 0.75;
  const w = 18 + kanaele * 1.5;
  const t = Math.min(16, 6 + n / 8);
  const x = cx - w / 2 - t / 2;
  const y = 766 - h / 2 + t / 2;
  const f = an ? FARBE.senf : FARBE.blau;
  stroke(...FARBE.flaeche);
  strokeWeight(1.5);
  fill(...f, 130);
  quad(x, y, x + t, y - t, x + w + t, y - t, x + w, y);
  fill(...f, 170);
  quad(x + w, y, x + w + t, y - t, x + w + t, y + h - t, x + w, y + h);
  fill(...f, 230);
  rect(x, y, w, h);
  schreibe(`${n} × ${n} × ${kanaele}`, cx, 838, 13, FARBE.text, { mono: true, h: CENTER, fett: an });
  schreibe(name, cx, 860, 13.5, an ? FARBE.text : FARBE.grau, { h: CENTER, fett: an });
}
