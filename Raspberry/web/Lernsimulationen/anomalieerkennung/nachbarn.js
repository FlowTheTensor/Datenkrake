// =============================================================================
//  nachbarn.js – Thema 2: k nächste Nachbarn als Anomalieerkennung
// =============================================================================
const P_NSCHRITT = { x: 780, y: 84, w: 796, h: 196, titel: "" };
const P_NLISTE = { x: 780, y: 296, w: 390, h: 588, titel: "" };
const P_NVERT = { x: 1186, y: 296, w: 390, h: 330, titel: "Ist das viel?" };
const P_NWAHL = { x: 1186, y: 642, w: 390, h: 242, titel: "Wie viele Nachbarn?" };
const KNN_SCHRITTE = [
  { name: "Alle Abstände", text: "Zuerst wird der Abstand zu jeder Aufnahme aus dem Normalbetrieb gemessen. Damit dB und Hz gleich viel zählen, sind beide Merkmale vorher standardisiert." },
  { name: "Die nächsten", text: "Nur die k kürzesten Abstände zählen. Alle anderen Aufnahmen spielen keine Rolle mehr." },
  { name: "Mittelwert", text: "Aus den k Abständen wird der Mittelwert gebildet. Er sagt: So weit weg liegt das Ähnlichste, was das Modell kennt." },
  { name: "Score", text: "Bei normalen Aufnahmen liegt dieser Mittelwert fast immer links von „Score 1“. Weiter rechts gilt das Geräusch als auffällig." },
];

let knnK = 5;
let knnS = 3;
let knnT = 1;
const knnSpeicher = {};

function knnModell() {
  knnSpeicher[knnK] = knnSpeicher[knnK] || lerneKnn(NZ, knnK);
  return knnSpeicher[knnK];
}

function knnZu(s) {
  knnS = s;
  knnT = 0;
  laeuft = true;
}

const THEMA_KNN = {
  start() {
    knnK = 5;
    knnS = 0;
    knnT = 1;
    neu = PROBEN[3].p.slice();
  },
  spiel() {
    knnS = knnS >= 3 ? 0 : knnS;
    knnT = 0;
    knnFolge = true;
    return true;
  },
  logik(dt) {
    knnT = Math.min(1, knnT + dt / (knnFolge ? 3.2 : 0.8));
    if (knnT >= 1) {
      if (knnFolge && knnS < 3) {
        knnS++;
        knnT = 0;
      } else {
        laeuft = false;
        knnFolge = false;
      }
    }
  },
  schritt() {
    knnFolge = false;
    knnZu(Math.min(3, knnS + 1));
  },
  greifen: neuGreifen,
  zeichne: zeichneKnn,
};
let knnFolge = false;

function zeichneKnn() {
  P_FELD.titel = "Welche Aufnahmen sind ähnlich?";
  panel(P_FELD);
  zeichneAchsen();
  const e = feldEbene();
  const r = R_FELD;
  const v = knnModell();
  const z = zuZ(neu);
  const liste = nachbarn(NZ, z, NZ.length);
  const [nx, ny] = e.zu(...neu);
  ausschnitt(r.x, r.y, r.w, r.h);
  if (knnS === 3) {
    zeichneLandkarte(landkarte("knn" + knnK, v.score));
  }
  const strahl = knnS === 0 ? 1 : knnS === 1 ? 1 - Math.min(1, knnT * 2) : 0;
  if (strahl > 0) {
    stroke(...FARBE.neutral, 120 * strahl);
    strokeWeight(1);
    for (const p of NP) {
      line(nx, ny, ...e.zu(...p));
    }
  }
  const nah = liste.slice(0, knnK);
  if (knnS >= 1) {
    stroke(...FARBE.senf);
    strokeWeight(3);
    for (const q of nah) {
      line(nx, ny, ...e.zu(...NP[q.i]));
    }
  }
  for (const p of NP) {
    normalPunkt(...e.zu(...p));
  }
  if (knnS >= 1) {
    for (const q of nah) {
      kreisRing(...e.zu(...NP[q.i]), 20, FARBE.senf, 3);
    }
  }
  neuesZeichen(nx, ny);
  ausschnittEnde();
  legendeFeld([["normal", "Normalbetrieb"], ["neu", "neues Geräusch, zum Ziehen"], ["ring", `${knnK === 1 ? "nächster Nachbar" : knnK + " nächste Nachbarn"}`]]);
  feldZeiger();

  P_NSCHRITT.titel = `Schritt ${knnS + 1} von 4: ${KNN_SCHRITTE[knnS].name}`;
  panel(P_NSCHRITT);
  schreibeAbsatz(KNN_SCHRITTE[knnS].text, 798, 182, 760, 15.5, FARBE.text);
  schreibe(`Neues Geräusch: ${neuWerte()}`, 798, 256, 14.5, FARBE.senf, { fett: true });

  const p = P_NLISTE;
  p.titel = knnS === 0 ? "Abstände, sortiert (kürzeste zuerst)" : `Die ${knnK} kürzesten Abstände`;
  panel(p);
  const max = Math.max(1.2, liste[14].d);
  const m = mittelwert(nah.map((q) => q.d));
  liste.slice(0, 15).forEach((q, i) => {
    const y = p.y + 58 + i * 29;
    const dabei = i < knnK;
    const farbe = knnS >= 1 && dabei ? FARBE.senf : FARBE.neutral;
    const a = knnS >= 1 && !dabei ? 70 : 255;
    schreibe(`${i + 1}.`, p.x + 46, y, 13.5, [...FARBE.grau, a], { h: RIGHT, mono: true });
    noStroke();
    fill(...farbe, a);
    rect(p.x + 58, y - 8, (230 * q.d) / max, 16, 3);
    schreibe(zahl(q.d, 2), p.x + p.w - 20, y, 14, [...FARBE.text, a], { h: RIGHT, mono: true });
  });
  if (knnS >= 2) {
    const x = p.x + 58 + (230 * m) / max;
    stroke(...FARBE.akzent);
    strokeWeight(2.5);
    line(x, p.y + 44, x, p.y + 484);
    schreibe(`Mittelwert = ${zahl(m, 2)}`, p.x + 24, p.y + 520, 19, FARBE.akzent, { mono: true, fett: true });
  }
  schreibe("Einheit: Streuungen des Normalbetriebs", p.x + 24, p.y + 556, 13, FARBE.grau);

  panel(P_NVERT);
  if (knnS >= 3) {
    zeichneVerteilung({ x: 1210, y: 378, w: 342, h: 152 }, v.rohTraining, v, m, "mittlerer Abstand");
    schreibe("120 normale Aufnahmen", 1210, 354, 13, FARBE.blau, { fett: true });
    const s = v.score(z);
    schreibe(`Score ${zahl(s, 1)}`, 1210, 600, 20, FARBE.text, { mono: true, fett: true });
    urteil(s, 1552, 600, RIGHT);
  } else {
    schreibeAbsatz("Der Vergleich mit den normalen Aufnahmen folgt in Schritt 4.", 1206, 352, 350, 15, FARBE.grau);
  }
  panel(P_NWAHL);
  schreibe(`k = ${knnK}`, 1550, 700, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibeAbsatz(
    knnK <= 2
      ? "Kleines k: Schon ein einziger Ausreißer in den Trainingsdaten macht seine Umgebung „normal“."
      : knnK <= 12
        ? "Mittleres k: Einzelne Messfehler im Training fallen kaum ins Gewicht."
        : "Großes k: Ein Betriebszustand muss oft genug im Training vorkommen. Ist er seltener als k-mal dabei, wirkt er auffällig.",
    1206, 742, 350, 14.5, FARBE.text
  );
}
