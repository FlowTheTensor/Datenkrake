// =============================================================================
//  yolo.js – Thema 10: Rahmen vorschlagen und doppelte aussortieren
// =============================================================================
const P_YBILD = { x: 24, y: 84, w: 560, h: 560, titel: "Kamerabild mit Rahmen" };
const P_YTEIL = { x: 24, y: 660, w: 560, h: 224, titel: "Band bestücken" };
const P_YFELD = { x: 600, y: 84, w: 480, h: 440, titel: "Was ein einziges Feld antwortet" };
const P_YLISTE = { x: 1096, y: 84, w: 480, h: 440, titel: "Alle Vorschläge, der sicherste zuerst" };
const P_YREGLER = { x: 600, y: 540, w: 480, h: 344, titel: "Aussortieren" };
const P_YTEXT = { x: 1096, y: 540, w: 480, h: 344, titel: "Doppelte weg (NMS)" };
const R_YBILD = { x: 52, y: 130, w: 502, h: 502 };

let ySchwelle = 0.4;
let yGrenze = 0.45;
let ySchritt = 99; // so viele Durchgänge sind fertig, 99 = alle
let yT = 0;
let yFeld = null; // gewähltes Rasterfeld

function yStand() {
  const alle = yoloVorschlaege(szeneNetz().r);
  const liste = alle.filter((v) => v.p >= ySchwelle);
  const erg = doppelteWeg(liste, yGrenze);
  const n = Math.min(ySchritt, erg.schritte.length);
  const weg = new Set();
  const behalten = [];
  for (let i = 0; i < n; i++) {
    behalten.push(erg.schritte[i].b);
    erg.schritte[i].weg.forEach((v) => weg.add(v));
  }
  return { alle, liste, schritte: erg.schritte, n, weg, behalten, jetzt: n > 0 && n < erg.schritte.length + 1 && ySchritt !== 99 ? erg.schritte[n - 1] : null };
}

const THEMA_YOLO = {
  start() {
    szeneStart();
    ySchwelle = 0.4;
    yGrenze = 0.45;
    ySchritt = 99;
    yFeld = null;
  },
  spiel() {
    ySchritt = 0;
    yT = 0;
    return true;
  },
  logik(dt) {
    yT += dt;
    if (yT > 1.8) {
      yT = 0;
      ySchritt++;
      if (ySchritt > yStand().schritte.length) {
        ySchritt = 99;
        laeuft = false;
      }
    }
  },
  schritt() {
    laeuft = false;
    ySchritt = ySchritt === 99 ? 0 : ySchritt + 1;
    if (ySchritt > yStand().schritte.length) {
      ySchritt = 99;
    }
  },
  greifen(mx, my) {
    if (!innen(R_YBILD, mx, my)) {
      return null;
    }
    yFeld = Math.floor(((my - R_YBILD.y) / R_YBILD.h) * RASTER) * RASTER + Math.floor(((mx - R_YBILD.x) / R_YBILD.w) * RASTER);
    return greifeDing(R_YBILD, mx, my);
  },
  ziehen(mx, my) {
    yFeld = null;
    schiebeDing(mx, my);
  },
  zeichne: zeichneYolo,
};

function zeichneYolo() {
  const s = yStand();
  const r = R_YBILD;
  panel(P_YBILD);
  zeigeSzene(r, true);
  ausschnitt(r.x, r.y, r.w, r.h);
  for (const v of s.liste) {
    if (!s.weg.has(v) && !s.behalten.includes(v)) {
      rahmenIn(r, v.r, artFarbe(v.art), 2, 170);
    }
  }
  if (s.jetzt) {
    gestrichelt(true);
    for (const v of s.jetzt.weg) {
      rahmenIn(r, v.r, FARBE.neutral, 2);
    }
    gestrichelt(false);
  }
  ausschnittEnde();
  for (const v of s.behalten) {
    rahmenIn(r, v.r, artFarbe(v.art), 4, 255, `${ART_NAME[v.art]} ${prozent(v.p, 0)}`);
  }

  // ein Feld genauer: ohne Auswahl das sicherste
  const v = yFeld === null ? s.alle[0] : s.alle.find((q) => q.feld === yFeld);
  const z = r.w / RASTER;
  const fx = v.feld % RASTER;
  const fy = Math.floor(v.feld / RASTER);
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(4);
  rect(r.x + fx * z, r.y + fy * z, z, z);

  panel(P_YTEIL);
  zeichneBestuecken(660);

  panel(P_YFELD);
  const y = szeneNetz().r.yolo;
  const k = weichMax(y, v.feld * 8 + 5, 3);
  const da = 1 / (1 + Math.exp(-y[v.feld * 8]));
  schreibe(`Feld in Spalte ${fx + 1}, Zeile ${fy + 1}`, 624, 142, 16, FARBE.text, { fett: true });
  schreibe("im Bild gelb, anderes Feld anklicken", 1056, 142, 13, FARBE.grau, { h: RIGHT });
  const zeilen = [
    ["Ist hier etwas?", prozent(da, 0), da, FARBE.senf],
    ["Krake", prozent(k[0], 0), k[0], artFarbe("krake")],
    ["Palette", prozent(k[1], 0), k[1], artFarbe("palette")],
    ["Dose", prozent(k[2], 0), k[2], artFarbe("dose")],
  ];
  zeilen.forEach(([n, w, b, f], i) => {
    const yy = 184 + i * 36;
    schreibe(n, 624, yy, 15, FARBE.text);
    noStroke();
    fill(...FARBE.flaeche2);
    rect(760, yy - 10, 220, 20, 4);
    fill(...f);
    rect(760, yy - 10, 220 * b, 20, 4);
    schreibe(w, 1056, yy, 16, FARBE.text, { mono: true, fett: true, h: RIGHT });
  });
  schreibe(`Mitte des Rahmens: x ${zahl(v.r[0] + v.r[2] / 2, 1)}   y ${zahl(v.r[1] + v.r[3] / 2, 1)}`, 624, 340, 15.5, FARBE.text, { mono: true });
  schreibe(`Breite ${zahl(v.r[2], 1)}   Höhe ${zahl(v.r[3], 1)} Pixel`, 624, 368, 15.5, FARBE.text, { mono: true });
  schreibe(`Sicherheit: ${prozent(da, 0)} · ${prozent(Math.max(...k), 0)} = ${prozent(v.p, 0)}`, 624, 408, 16, FARBE.text, { fett: true });
  schreibeAbsatz(da < 0.3 ? "Hier ist sich das Netz sicher, dass nichts in der Nähe liegt. Rahmen und Art sind dann bedeutungslos." : "Acht Zahlen je Feld, also 1152 für das ganze Bild. Alle kommen in einem einzigen Durchlauf heraus: You Only Look Once.", 624, 434, 432, 15.5, FARBE.text);

  panel(P_YLISTE);
  if (s.liste.length === 0) {
    leerText(P_YLISTE, "Kein Vorschlag über der Schwelle");
  }
  s.liste.slice(0, 13).forEach((q, i) => {
    const yy = 140 + i * 28;
    const raus = s.weg.has(q);
    const bleibt = s.behalten.includes(q);
    if (s.jetzt && s.jetzt.b === q) {
      noStroke();
      fill(...FARBE.gruenFlaeche);
      rect(1112, yy - 13, 448, 26, 5);
    } else if (s.jetzt && s.jetzt.weg.includes(q)) {
      noStroke();
      fill(...FARBE.rotFlaeche);
      rect(1112, yy - 13, 448, 26, 5);
    }
    noStroke();
    fill(...artFarbe(q.art), raus ? 90 : 255);
    circle(1130, yy, 13);
    schreibe(ART_NAME[q.art], 1146, yy, 15, raus ? FARBE.blass : FARBE.text, { fett: bleibt });
    schreibe(prozent(q.p, 0), 1300, yy, 15, raus ? FARBE.blass : FARBE.text, { mono: true, h: RIGHT, fett: bleibt });
    schreibe(raus ? "✗ doppelt" : bleibt ? "✓ bleibt" : "wartet", 1550, yy, 14.5, raus ? FARBE.akzent : bleibt ? FARBE.gruen : FARBE.grau, { h: RIGHT, fett: bleibt });
  });
  if (s.liste.length > 13) {
    schreibe(`und ${s.liste.length - 13} weitere`, 1112, 508, 13.5, FARBE.grau);
  }

  panel(P_YREGLER);
  reglerText("Schwelle für die Sicherheit", prozent(ySchwelle, 0), 624, 600, 1056);
  reglerText("Erlaubte Überlappung", prozent(yGrenze, 0), 624, 676, 1056);
  const soll = szene.ding.length;
  const ist = s.behalten.length;
  schreibe(`${s.liste.length} Vorschläge, ${ist} ${ist === 1 ? "bleibt" : "bleiben"}, ${soll} auf dem Band`, 624, 754, 17, ySchritt === 99 && ist === soll ? FARBE.gruen : FARBE.text, { titel: true, fett: true });
  schreibeAbsatz(ySchritt !== 99
    ? ySchritt === 0 ? "Noch steht jeder Vorschlag da. Gleich wird aufgeräumt." : "Grün bleibt. Gestrichelte Rahmen derselben Art überlappen ihn zu stark und fliegen raus."
    : ist > soll
      ? yGrenze > 0.6 ? "Zu viel Überlappung erlaubt: Mehrere Rahmen um dasselbe Ding bleiben stehen." : "Mehr Rahmen als Dinge. Eine höhere Schwelle wirft unsichere Vorschläge hinaus."
      : ist < soll
        ? "Weniger Rahmen als Dinge. Entweder ist die Schwelle zu hoch, oder zwei gleiche Dinge überlappen so stark, dass eines als Doppelgänger gilt."
        : "Passt genau. Verstell die beiden Regler und beobachte, was schiefgeht.", 624, 778, 432, 15.5, FARBE.text);

  panel(P_YTEXT);
  const punkte = [
    "Mehrere Felder sehen dasselbe Ding, also schlagen mehrere fast denselben Rahmen vor.",
    "Den sichersten Rahmen nehmen und behalten.",
    "Alle Rahmen derselben Art löschen, die ihn stärker als erlaubt überlappen.",
    "Mit dem nächsten sichersten weitermachen, bis keiner mehr wartet.",
  ];
  let yy = 588;
  punkte.forEach((t, i) => {
    schreibe(String(i + 1), 1120, yy + 10, 16, FARBE.akzent, { mono: true, fett: true });
    yy = schreibeAbsatz(t, 1146, yy, 408, 15.5, FARBE.text) + 11;
  });
  schreibeAbsatz("Große YOLO-Netze nutzen mehrere Raster gleichzeitig, ein feines für kleine und ein grobes für große Dinge. Einige neuere kommen ohne Aussortieren aus.", 1120, yy + 4, 434, 14, FARBE.grau);
}
