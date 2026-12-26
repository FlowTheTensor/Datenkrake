// =============================================================================
//  ueberblick.js – Thema 2: das große Ganze, vom Bild bis zur Antwort
// =============================================================================
const P_UWEG = { x: 24, y: 84, w: 1552, h: 330, titel: "Vom Kamerabild zur Antwort: das ganze Netz" };
const P_UVOR = { x: 24, y: 430, w: 380, h: 454, titel: "Vorher" };
const P_UNACH = { x: 420, y: 430, w: 380, h: 454, titel: "Nachher" };
const P_UWAS = { x: 816, y: 430, w: 370, h: 454, titel: "Was passiert hier?" };
const P_UWOZU = { x: 1202, y: 430, w: 374, h: 454, titel: "Wofür braucht man das?" };

const U_ART = {
  bild: { name: "Bild", farbe: () => FARBE.neutral },
  faltung: { name: "Faltung", farbe: () => FARBE.blau },
  relu: { name: "ReLU", farbe: () => FARBE.akzent },
  pooling: { name: "Pooling", farbe: () => FARBE.gruen },
  antwort: { name: "Antwort", farbe: () => FARBE.senf },
};
// alle Stationen der Reihe nach: Art und Schicht (0 bis 4)
const U_WEG = [
  ["bild", -1],
  ["faltung", 0], ["relu", 0], ["pooling", 0],
  ["faltung", 1], ["relu", 1], ["pooling", 1],
  ["faltung", 2], ["relu", 2], ["pooling", 2],
  ["faltung", 3], ["relu", 3],
  ["faltung", 4], ["relu", 4],
  ["antwort", 4],
];

let uNr = 1;
let uT = 0;
const uSpeicher = {};

// alle Zwischenbilder, auch die vor dem ReLU. Je Schicht wird ein Filter gezeigt.
function uStationen() {
  return merke(uSpeicher, "weg", szeneSchluessel(), () => {
    const { b, l, r } = szeneNetz();
    const liste = [{ l, n: NETZ_N, k: 3 }];
    let ein = b.d.map((v) => v / 255);
    let n = NETZ_N;
    for (let s = 0; s < 5; s++) {
      const roh = schichtRechnen(ein, n, GEWICHTE[s], false);
      const relu = roh.map((v) => Math.max(0, v));
      const k = GEWICHTE[s].aus;
      const f = s === 3 ? 11 : s === 4 ? 5 : uDeutlich(relu, n, k);
      let hoch = 0.01;
      for (let i = f; i < roh.length; i += k) {
        hoch = Math.max(hoch, Math.abs(roh[i]));
      }
      liste.push({ l: uMitVorzeichen(roh, n, k, f, hoch), n, k, f });
      liste.push({ l: kartenLeinwand(relu, n, k, f, hoch), n, k, f });
      ein = relu;
      if (s < 3) {
        ein = maxPooling(relu, n, k);
        n /= 2;
        liste.push({ l: kartenLeinwand(ein, n, k, f, hoch), n, k, f });
      }
    }
    const rahmen = doppelteWeg(yoloVorschlaege(r).filter((v) => v.p >= 0.5), 0.45).behalten;
    liste.push({ l, n: RASTER, k: 8, rahmen });
    return liste;
  });
}

// Filter, bei dem sich die Dinge auf dem Band klar vom leeren Hintergrund oben abheben
function uDeutlich(d, n, k) {
  let best = 0;
  let wert = -Infinity;
  for (let f = 0; f < k; f++) {
    let hoch = 0.01;
    for (let i = f; i < d.length; i += k) {
      hoch = Math.max(hoch, d[i]);
    }
    let oben = 0;
    let unten = 0;
    let quadrat = 0;
    const grenze = Math.floor(n * 0.3);
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        const v = d[(y * n + x) * k + f] / hoch;
        if (y < grenze) {
          oben += v / (grenze * n);
        } else {
          unten += v / ((n - grenze) * n);
          quadrat += (v * v) / ((n - grenze) * n);
        }
      }
    }
    const w = Math.sqrt(Math.max(0, quadrat - unten * unten)) - 2 * oben;
    if (w > wert) {
      wert = w;
      best = f;
    }
  }
  return best;
}

// Minuszahlen rot, Pluszahlen grau bis weiß
function uMitVorzeichen(d, n, k, f, hoch) {
  const l = neueLeinwand(n, n);
  const c = l.getContext("2d");
  const p = c.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = begrenzen(d[i * k + f] / hoch, -1, 1);
    p.data.set(v < 0 ? [-v * 235, -v * 40, -v * 65, 255] : [v * 255, v * 255, v * 255, 255], i * 4);
  }
  c.putImageData(p, 0, 0);
  return l;
}

const THEMA_UEBERBLICK = {
  start() {
    szeneStart();
    uNr = 1;
  },
  spiel() {
    uNr = 0;
    uT = 0;
    return true;
  },
  logik(dt) {
    uT += dt;
    if (uT > 2.6) {
      uT = 0;
      if (uNr >= U_WEG.length - 1) {
        laeuft = false;
      } else {
        uNr++;
      }
    }
  },
  schritt() {
    laeuft = false;
    uNr = (uNr + 1) % U_WEG.length;
  },
  greifen(mx, my) {
    const i = Math.floor((mx - 40) / 101.5);
    if (my > 120 && my < 410 && i >= 0 && i < U_WEG.length) {
      laeuft = false;
      uNr = i;
    }
    return null;
  },
  zeichne: zeichneUeberblick,
};

function uX(i) {
  return 40 + i * 101.5 + 50;
}

function uRahmen(r, station) {
  for (const v of station.rahmen || []) {
    rahmenIn(r, v.r, artFarbe(v.art), r.w > 150 ? 4 : 2, 255, r.w > 150 ? ART_NAME[v.art] : null);
  }
}

function zeichneUeberblick() {
  const st = uStationen();
  const [art, schicht] = U_WEG[uNr];
  panel(P_UWEG);
  // Klammern: was zu einer Schicht gehört
  for (let s = 0; s < 5; s++) {
    const von = U_WEG.findIndex((w) => w[1] === s);
    const anzahl = s < 3 ? 3 : 2;
    noStroke();
    fill(...FARBE.papier);
    rect(uX(von) - 48, 132, anzahl * 101.5 - 5, 258, 10);
    schreibe(`Schicht ${s + 1}`, uX(von) - 48 + (anzahl * 101.5 - 5) / 2, 150, 14.5, s === schicht && art !== "antwort" ? FARBE.text : FARBE.grau, { h: CENTER, fett: true });
  }
  U_WEG.forEach(([a, s], i) => {
    const cx = uX(i);
    const an = i === uNr;
    const f = U_ART[a].farbe();
    noStroke();
    fill(...f, an ? 255 : 45);
    rect(cx - 43, 170, 86, 28, 14);
    schreibe(U_ART[a].name, cx, 184, 14, an ? [255, 255, 255] : FARBE.text, { h: CENTER, fett: true });
    // Kantenlänge wächst mit der Auflösung, damit man das Schrumpfen sieht
    const n = a === "antwort" ? NETZ_N : st[i].n;
    const b = 30 + 54 * Math.sqrt(n / NETZ_N);
    const r = { x: cx - b / 2, y: 264 - b / 2, w: b, h: b };
    if (a !== "bild" && a !== "antwort") {
      // Stapel: So viele Karten liegen hier übereinander
      const lagen = Math.min(4, 1 + Math.round(st[i].k / 10));
      for (let k = lagen; k > 0; k--) {
        stroke(...FARBE.flaeche);
        strokeWeight(1);
        fill(...f, 120);
        rect(r.x + k * 3, r.y - k * 3, b, b);
      }
    }
    zeigeBild(st[i].l, r, true);
    uRahmen(r, st[i]);
    if (an) {
      noFill();
      stroke(...FARBE.senf);
      strokeWeight(4);
      rect(r.x - 3, r.y - 3, b + 6, b + 6, 4);
    }
    if (a === "antwort") {
      schreibe("Art, Ort,", cx, 334, 13, FARBE.text, { h: CENTER });
      schreibe("Größe", cx, 352, 13, FARBE.text, { h: CENTER });
    } else {
      schreibe(`${n} × ${n}`, cx, 334, 13, FARBE.text, { mono: true, h: CENTER, fett: an });
      schreibe(a === "bild" ? "3 Farben" : `${st[i].k} Karten`, cx, 352, 13, FARBE.grau, { h: CENTER });
    }
    if (s >= 0 && a === "faltung") {
      schreibe("lernt", cx, 374, 12.5, FARBE.blau, { h: CENTER, fett: true });
    }
  });

  const vor = st[Math.max(0, uNr - 1)];
  const rv = { x: 54, y: 480, w: 320, h: 320 };
  const rn = { x: 450, y: 480, w: 320, h: 320 };
  const text = (s, i) => (i === 0 ? "Kamerabild, 96 × 96 Pixel" : s.rahmen ? "Rahmen mit Art und Ort" : `Karte ${s.f + 1} von ${s.k}, ${s.n} × ${s.n} Felder`);
  panel(P_UVOR);
  if (uNr === 0) {
    leerText(P_UVOR, "Hier beginnt der Weg");
  } else {
    zeigeBild(vor.l, rv, true);
    schreibe(text(vor, uNr - 1), 214, 820, 14.5, FARBE.text, { h: CENTER, fett: true });
  }
  panel(P_UNACH);
  zeigeBild(st[uNr].l, rn, true);
  uRahmen(rn, st[uNr]);
  schreibe(text(st[uNr], uNr), 610, 820, 14.5, FARBE.text, { h: CENTER, fett: true });
  if (art === "faltung") {
    schreibe("rot: Minuszahlen, das Muster passt nicht", 610, 846, 13.5, FARBE.akzent, { h: CENTER });
  }

  panel(P_UWAS);
  schreibe(art === "bild" || art === "antwort" ? U_ART[art].name : `${U_ART[art].name} in Schicht ${schicht + 1}`, 840, 490, 20, U_ART[art].farbe(), { titel: true, fett: true });
  let y = 512;
  for (const t of uErklaerung(art, schicht, st[uNr], vor)) {
    y = schreibeAbsatz(t, 840, y, 322, 15.5, FARBE.text) + 12;
  }
  const hin = { faltung: "Genau erklärt in Thema 3", pooling: "Genau erklärt in Thema 4", relu: "Genau erklärt in Thema 5", antwort: "Genau erklärt in Thema 9 und 10", bild: "Weiter mit „Abspielen“ oder →" }[art];
  schreibe(hin, 840, 858, 14, FARBE.akzent, { fett: true });

  panel(P_UWOZU);
  const zwecke = [
    ["faltung", "sucht Muster", "Jeder Filter sucht ein Muster und liefert dazu eine Karte. Vorn sind es Kanten und Farben, hinten ganze Teile der Krake. Von den dreien lernt nur die Faltung."],
    ["relu", "lässt nur Treffer durch", "Minus wird 0. Ohne ReLU ergäben zwei Faltungen hintereinander nur wieder eine einzige Faltung. Mehr Schichten brächten dann nichts."],
    ["pooling", "macht klein", "Ohne Pooling hätte dieses Netz 22-mal so viel zu rechnen. Und ein Feld am Ende sähe nur 11 × 11 statt 54 × 54 Pixel."],
  ];
  y = 482;
  for (const [a, kurz, lang] of zwecke) {
    const an = a === art;
    noStroke();
    fill(...U_ART[a].farbe(), an ? 255 : 90);
    rect(1218, y, 6, 116, 3);
    schreibe(`${U_ART[a].name} ${kurz}`, 1236, y + 9, 16, U_ART[a].farbe(), { fett: true });
    schreibeAbsatz(lang, 1236, y + 22, 324, 14, an ? FARBE.text : FARBE.grau);
    y += 132;
  }
}

function uErklaerung(art, s, jetzt, vor) {
  if (art === "bild") {
    return ["Das Netz bekommt nur Zahlen: 96 × 96 Pixel mit je drei Farbwerten.", "Am Ende soll es sagen, was wo auf dem Band steht. Dazwischen wiederholen sich immer dieselben drei Schritte: Faltung, ReLU, Pooling."];
  }
  if (art === "faltung") {
    return [
      `${jetzt.k} Filter wandern über ${s === 0 ? "das Bild" : `die ${vor.k} Karten davor`}. Jeder Filter erzeugt ein neues Bild, eine Karte. Es entstehen also ${jetzt.k} Karten, hier siehst du eine davon.`,
      ["Die Filter suchen einfache Dinge wie Kanten und Farben.", "Jetzt werden Kanten zu kleinen Mustern kombiniert.", "Aus Mustern werden größere Formen. Zu erkennen ist für uns kaum noch etwas.", "Manche Karten stehen jetzt fast für eine Art. Diese hier reagiert vor allem auf die Palette.", "Die letzten Karten vor der Antwort. Eine allein sagt noch wenig. Erst alle 32 zusammen ergeben, was wo steht."][s],
    ];
  }
  if (art === "relu") {
    return ["Alle roten Stellen sind weg. Minuszahlen werden zu 0, Pluszahlen bleiben unverändert.", "Übrig bleibt nur die Aussage: Hier ist das gesuchte Muster, und so stark."];
  }
  if (art === "pooling") {
    return [`Aus je 2 × 2 Feldern bleibt das größte. Aus ${vor.n} × ${vor.n} werden ${jetzt.n} × ${jetzt.n} Felder.`, "Die Karte sieht fast gleich aus, hat aber nur noch ein Viertel der Zahlen. Der nächste Filter überblickt dadurch doppelt so viel."];
  }
  return ["Aus den 32 kleinen Karten berechnet der letzte Teil des Netzes für jedes der 12 × 12 Felder: Ist hier etwas? Was? Wie groß?", `Hier findet das Netz ${jetzt.rahmen.length} ${jetzt.rahmen.length === 1 ? "Ding" : "Dinge"}. Den Weg bis zu den 32 Karten nutzen FOMO und YOLO gemeinsam, nur dieser letzte Teil ist verschieden.`];
}
