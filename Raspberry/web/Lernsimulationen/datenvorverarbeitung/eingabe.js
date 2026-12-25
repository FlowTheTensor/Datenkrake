// =============================================================================
//  eingabe.js – Video 7: was wirklich in das neuronale Netz hineingeht
// =============================================================================
const P_NZAHLEN = { x: 24, y: 84, w: 1040, h: 500, titel: "Vier mal vier Pixel auf dem Weg ins Netz" };
const P_NFORM = { x: 1080, y: 84, w: 496, h: 500, titel: "Die Form der Daten" };
const P_NSCHICHT = { x: 24, y: 600, w: 1040, h: 284, titel: "Und dann? Die erste Schicht des Netzes" };
const P_NREIN = { x: 1080, y: 600, w: 496, h: 284, titel: "Was geht hinein?" };

let nSchritt = 0; // 0 Kamera, 1 geteilt durch 255, 2 nach Farben getrennt, 3 Paket
let nT = 1;
let nPause = 0;
const nSpeicher = {};

const N_SCHRITTE = [
  { name: "Bild", form: (n) => `${n} × ${n} × 3`, text: "Zeile für Zeile, je Pixel Rot, Grün und Blau hintereinander. Ganze Zahlen von 0 bis 255." },
  { name: "Durch 255 teilen", form: (n) => `${n} × ${n} × 3`, text: "Jetzt liegt alles zwischen 0 und 1. Mit kleinen Zahlen lernt ein Netz ruhiger, die Lernrate passt besser." },
  { name: "Farben trennen", form: (n) => `3 × ${n} × ${n}`, text: "Drei Tabellen statt einer: zuerst alles Rot, dann Grün, dann Blau. So will es YOLO in PyTorch. TensorFlow Lite lässt die Farben am Ende stehen." },
  { name: "Paket packen", form: (n) => `1 × 3 × ${n} × ${n}`, text: "Vorn kommt die Anzahl der Bilder dazu, im Betrieb 1, beim Training zum Beispiel 16. Dieser Zahlenblock heißt Tensor." },
];

// Vier Beispielfilter mit je einem Gewicht pro Farbe und einem 3 × 3-Muster
const N_FILTER = [
  { name: "senkrechte Kanten", farbe: [0.33, 0.33, 0.33], k: KANTE_SENKRECHT },
  { name: "waagerechte Kanten", farbe: [0.33, 0.33, 0.33], k: KANTE_WAAGERECHT },
  { name: "Rot ohne Blau", farbe: [1, -0.5, -0.5], k: [0, 0, 0, 0, 1, 0, 0, 0, 0] },
  { name: "blaue Linien", farbe: [-1, 0, 1], k: [0, 0, 0, 0, 5, 0, 0, 0, 0] },
];

function nKarten() {
  return merke(nSpeicher, "karten", 1, () => {
    const b = verkleinern(KRAKE, 128, 128);
    return N_FILTER.map((f) => {
      const g = { w: 128, h: 128, d: new Float32Array(b.d.length) };
      for (let i = 0; i < b.d.length; i += 3) {
        g.d[i] = g.d[i + 1] = g.d[i + 2] = b.d[i] * f.farbe[0] + b.d[i + 1] * f.farbe[1] + b.d[i + 2] * f.farbe[2];
      }
      // wie im Netz: Minuszahlen werden 0 (ReLU)
      return alsLeinwand(bildUmrechnen(falten(g, f.k, 3), (v) => v));
    });
  });
}

const THEMA_EINGABE = {
  start() {
    nSchritt = 0;
    nT = 1;
    nPause = 0;
  },
  spiel() {
    if (nSchritt >= 3) {
      nSchritt = 0;
    }
    nPause = 1;
    return true;
  },
  logik(dt) {
    if (nT < 1) {
      nT = Math.min(1, nT + dt / 2);
      return;
    }
    if (nSchritt >= 3) {
      laeuft = false;
      return;
    }
    nPause += dt;
    if (nPause > 2) {
      nPause = 0;
      nSchritt++;
      nT = 0;
    }
  },
  schritt() {
    nWeiter();
  },
  greifen(mx, my) {
    for (let i = 0; i < 4; i++) {
      if (innen({ x: 1096, y: 128 + i * 66, w: 464, h: 58 }, mx, my)) {
        laeuft = false;
        nSchritt = i;
        nT = 1;
      }
    }
    return null;
  },
  zeichne: zeichneEingabe,
};

function nWeiter() {
  laeuft = false;
  nSchritt = (nSchritt + 1) % 4;
  nT = 0;
  nPause = -99; // nach diesem Schritt stehen bleiben
  if (nSchritt === 0) {
    nT = 1;
  } else {
    laeuft = true;
  }
}

function zeichneEingabe() {
  if (nPause < -90 && nT >= 1) {
    laeuft = false;
    nPause = 0;
  }
  const t = weich(nT);
  // Fortschritt der einzelnen Umformungen
  const teilen = nSchritt > 1 ? 1 : nSchritt === 1 ? t : 0;
  const trennen = nSchritt > 2 ? 1 : nSchritt === 2 ? t : 0;
  const packen = nSchritt === 3 ? t : 0;

  panel(P_NZAHLEN);
  const klein = xSpeicher.netz || (xSpeicher.netz = verkleinern(KRAKE, 32, 32));
  if (packen > 0) {
    noFill();
    stroke(...FARBE.senf, 255 * packen);
    strokeWeight(4);
    rect(40, 146, 1008, 344, 12);
    schreibe("1 Paket", 544, 516, 17, [...FARBE.senf, 255 * packen], { fett: true, h: CENTER });
  }
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      const f = [0, 1, 2].map((k) => pixelWert(klein, 11 + i, 10 + j, k));
      const zx = 176 + i * 188;
      const zy = 136 + j * 96;
      stroke(...FARBE.linie, 255 * (1 - trennen));
      strokeWeight(1);
      fill(...f, 255 * (1 - trennen));
      rect(zx - 6, zy - 6, 184, 88, 8);
      for (let k = 0; k < 3; k++) {
        const x = zx + k * 58 + (62 + k * 332 + i * 72 - zx - k * 58) * trennen;
        const y = zy + 14 + (196 + j * 68 - zy - 14) * trennen;
        const w = 54 + 14 * trennen;
        const h = 48 + 14 * trennen;
        noStroke();
        fill(...FARBE.flaeche);
        rect(x, y, w, h, 5);
        const v = f[k];
        fill(...kanalFarbe(k), 40 + v * 0.7);
        rect(x, y, w, h, 5);
        const text = teilen < 0.5 ? String(v) : zahl(v / 255, 2);
        schreibe(text, x + w / 2, y + h / 2, 15 + 2 * trennen, FARBE.text, { mono: true, fett: true, h: CENTER });
      }
    }
  }
  if (trennen > 0.5) {
    KANAL_NAMEN.forEach((n, k) => {
      schreibe(n, 62 + k * 332 + 142, 170, 16, kanalFarbe(k), { fett: true, h: CENTER });
    });
  }
  schreibe(["Ausschnitt am Auge der Krake: 16 Pixel, 48 Zahlen", "Dieselben 48 Zahlen, nur kleiner", "Dieselben 48 Zahlen, nur anders sortiert", "Fertig: So sieht das Netz die Krake"][nSchritt], 544, 554, 16, FARBE.text, { h: CENTER, fett: true });

  panel(P_NFORM);
  N_SCHRITTE.forEach((s, i) => {
    const y = 128 + i * 66;
    const an = i === nSchritt;
    stroke(...(an ? FARBE.senf : FARBE.linie));
    strokeWeight(an ? 3 : 1);
    fill(...FARBE.papier);
    rect(1096, y, 464, 58, 8);
    schreibe(`${i + 1}  ${s.name}`, 1112, y + 29, 15.5, an ? FARBE.text : FARBE.grau, { fett: an });
    schreibe(s.form(gN), 1546, y + 29, 16, an ? FARBE.text : FARBE.grau, { mono: true, fett: true, h: RIGHT });
  });
  schreibeAbsatz(N_SCHRITTE[nSchritt].text, 1104, 404, 450, 16, FARBE.text);
  schreibe("Anzahl der Zahlen, in jedem Schritt gleich", 1104, 522, 14.5, FARBE.grau);
  schreibe(tausender(gN * gN * 3), 1104, 552, 21, FARBE.akzent, { mono: true, fett: true });
  schreibe("Größe aus Thema 5", 1552, 552, 13.5, FARBE.grau, { h: RIGHT });

  panel(P_NSCHICHT);
  const bilder = [[KRAKE_GROSS, "Eingabe"], ...nKarten().map((l, i) => [l, N_FILTER[i].name])];
  bilder.forEach(([l, name], i) => {
    const x = 44 + i * 206 + (i > 0 ? 24 : 0);
    zeigeBild(l, { x, y: 646, w: 150, h: 150 });
    schreibe(name, x + 75, 814, 13.5, FARBE.text, { h: CENTER, fett: true });
  });
  pfeil(202, 721, 266, 721, FARBE.senf, 4, 14);
  schreibeAbsatz("Jeder Filter schaut auf alle drei Farben zugleich und liefert ein neues Bild. Diese vier sind hier von Hand gewählt. In einem CNN fangen sie mit Zufallszahlen an und werden beim Training immer nützlicher.", 44, 836, 1000, 15, FARBE.text);

  panel(P_NREIN);
  const liste = [
    [true, "nur die Farbwerte der Pixel, 0 bis 1"],
    [true, "immer dieselbe Bildgröße"],
    [false, "kein fertiges Kantenbild, das macht es selbst"],
    [false, "kein Name wie „Krake“. Den gibt es nur beim Training als richtige Antwort"],
  ];
  let y = 652;
  for (const [ja, text] of liste) {
    schreibe(haken(ja), 1104, y + 9, 20, ja ? FARBE.gruen : FARBE.akzent, { fett: true });
    y = schreibeAbsatz(text, 1134, y, 420, 15.5, FARBE.text) + 12;
  }
  schreibeAbsatz("Wie daraus Rahmen und Namen werden, zeigt die nächste Lernsituation.", 1104, y + 4, 450, 14.5, FARBE.grau);
}
