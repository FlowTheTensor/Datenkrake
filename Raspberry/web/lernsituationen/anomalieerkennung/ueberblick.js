// =============================================================================
//  ueberblick.js – Thema 1: alle sieben Verfahren an demselben Geräusch
// =============================================================================
const P_UEBER = { x: 780, y: 84, w: 796, h: 570, titel: "Was sagen die Verfahren?" };
const P_UTEXT = { x: 780, y: 670, w: 796, h: 214, titel: "" };
const U_ZEILE = 74;
const U_OBEN = P_UEBER.y + 42;

const VERFAHREN = {
  kmeans: {
    name: "k-Means",
    kurz: "Abstand zur nächsten Gruppenmitte",
    ja: "Das Geräusch liegt außerhalb der Kreise um die beiden Gruppenmitten.",
    nein: "Das Geräusch liegt nahe genug an einer Gruppenmitte.",
    luecke: "Die Kreise sind recht groß. Was knapp neben der Gruppe liegt, kann noch hineinfallen.",
  },
  knn: {
    name: "k-NN",
    kurz: "Abstand zu den 5 ähnlichsten Aufnahmen",
    ja: "Auch die fünf ähnlichsten Aufnahmen sind weit weg. So etwas kam beim Training nicht vor.",
    nein: "Fünf sehr ähnliche Aufnahmen sind im Training vorhanden.",
    luecke: "In der Nähe liegen ein paar einzelne Trainingsaufnahmen, die den Abstand klein machen.",
  },
  gmm: {
    name: "GMM",
    kurz: "Wahrscheinlichkeit unter zwei Glockenkurven",
    ja: "Das Geräusch liegt viele Glockenbreiten von beiden Glocken entfernt.",
    nein: "Das Geräusch passt gut zu einer der beiden Glocken.",
    luecke: "Eine Glocke reicht noch bis hierher.",
  },
  wald: {
    name: "Isolation Forest",
    kurz: "Zahl der zufälligen Schnitte bis zum Alleinsein",
    ja: "Wenige zufällige Schnitte genügen, dann ist das Geräusch von allen anderen getrennt.",
    nein: "Es braucht viele Schnitte, bis das Geräusch allein ist.",
    luecke: "Geschnitten wird immer nur nach einem einzelnen Merkmal. Hier ist jeder Wert für sich gewöhnlich, deshalb sind viele Schnitte nötig.",
  },
  svm: {
    name: "One-Class-SVM",
    kurz: "Lage zur gelernten Grenze",
    ja: "Das Geräusch liegt außerhalb der Grenze, die um den Normalbetrieb gezogen wurde.",
    nein: "Das Geräusch liegt innerhalb der Grenze.",
    luecke: "Die Grenze ist hier etwas zu weit gezogen.",
  },
  auto: {
    name: "Autoencoder",
    kurz: "Fehler nach dem Engpass (1 Neuron)",
    ja: "Das Netz stellt das Geräusch falsch wieder her. Der Fehler ist groß.",
    nein: "Das Netz stellt das Geräusch fast genau wieder her.",
    luecke: "Das Netz hat eine Linie durch beide Stufen gelernt. Alles auf dieser Linie kann es wiederherstellen, auch wenn es nie vorkam.",
  },
  pca: {
    name: "PCA-Rekonstruktion",
    kurz: "Abstand zur Hauptachse (1 Richtung)",
    ja: "Das Geräusch liegt weit neben der Hauptachse der Daten.",
    nein: "Das Geräusch liegt nahe an der Hauptachse.",
    luecke: "Die Hauptachse ist eine endlose Gerade. Was auf ihr liegt, fällt nicht auf, egal wie weit außen oder zwischen den Stufen.",
  },
};

VERFAHREN.kmeans.v = lerneKmeans(NZ, 2);
VERFAHREN.knn.v = lerneKnn(NZ, 5);
VERFAHREN.gmm.v = lerneGmm(NZ, 2);
VERFAHREN.wald.v = lerneWald(NZ, 100);
VERFAHREN.svm.v = lerneGrenze(NZ, 0.05, GAMMA_STANDARD);
VERFAHREN.auto.v = lerneAutoencoder(NZ, 6, 1, 700, 5);
VERFAHREN.pca.v = lernePca(NZ, 1);

let uWahl = "knn";
let hochlauf = 0; // 0 … 1: Motor läuft von der langsamen auf die schnelle Stufe
const HOCHLAUF = [[30, 28], [66, 70]];

const THEMA_UEBERBLICK = {
  start() {
    neu = PROBEN[1].p.slice();
    hochlauf = 0;
  },
  spiel() {
    hochlauf = 0;
    return true;
  },
  logik(dt) {
    hochlauf = Math.min(1, hochlauf + dt / 9);
    neu = [0, 1].map((j) => HOCHLAUF[0][j] + (HOCHLAUF[1][j] - HOCHLAUF[0][j]) * weich(hochlauf));
    if (hochlauf >= 1) {
      laeuft = false;
    }
  },
  schritt() {
    const ids = Object.keys(VERFAHREN);
    uWahl = ids[(ids.indexOf(uWahl) + 1) % ids.length];
  },
  greifen(mx, my) {
    const i = Math.floor((my - U_OBEN) / U_ZEILE);
    if (mx > P_UEBER.x && mx < P_UEBER.x + P_UEBER.w && i >= 0 && i < 7) {
      uWahl = Object.keys(VERFAHREN)[i];
      return null;
    }
    return neuGreifen(mx, my);
  },
  zeichne: zeichneUeberblick,
};

function zeichneUeberblick() {
  const w = VERFAHREN[uWahl];
  P_FELD.titel = `Förderbandmotor · Landkarte von ${w.name}`;
  panel(P_FELD);
  zeichneAchsen();
  const e = feldEbene();
  const r = R_FELD;
  ausschnitt(r.x, r.y, r.w, r.h);
  zeichneLandkarte(landkarte("u" + uWahl, w.v.score));
  if (uWahl === "auto") {
    // Linie, auf die das Netz alles zurückführt
    const l = [];
    for (let i = 0; i <= 60; i++) {
      const t = -1 + i / 30;
      const n = w.v.netz;
      const a = n.W[2].map((z, q) => Math.tanh(z[0] * t + n.B[2][q]));
      l.push(e.zu(...vonZ(n.W[3].map((z, q) => z.reduce((s, g, k) => s + g * a[k], n.B[3][q])))));
    }
    linienzug(l, VIOLETT, 3, 1);
  } else if (uWahl === "pca") {
    const [q] = w.v.richtungen;
    linienzug([-4, 4].map((t) => e.zu(...vonZ(w.v.mitte.map((m, j) => m + t * q[j])))), VIOLETT, 3, 1);
  }
  for (const p of NP) {
    normalPunkt(...e.zu(...p));
  }
  neuesZeichen(...e.zu(...neu));
  ausschnittEnde();
  schreibe("langsame Stufe", e.zu(42, 0)[0], e.zu(0, 13)[1], 13.5, FARBE.blau, { fett: true });
  schreibe("schnelle Stufe", e.zu(76, 0)[0], e.zu(0, 58)[1], 13.5, FARBE.blau, { fett: true });
  legendeFeld([["normal", "Normalbetrieb (Training)"], ["neu", "neues Geräusch, zum Ziehen"], ["linie", "Schwelle (Score 1)"]]);
  feldZeiger();

  panel(P_UEBER);
  const z = zuZ(neu);
  const ids = Object.keys(VERFAHREN);
  let treffer = 0;
  ids.forEach((id, i) => {
    const v = VERFAHREN[id];
    const y = U_OBEN + i * U_ZEILE;
    const s = v.v.score(z);
    treffer += s >= 1 ? 1 : 0;
    const drauf = innen({ x: P_UEBER.x, y, w: P_UEBER.w, h: U_ZEILE - 1 }, mausX(), mausY());
    if (id === uWahl || drauf) {
      noStroke();
      fill(...(id === uWahl ? FARBE.akzentFlaeche : FARBE.papier));
      rect(P_UEBER.x + 10, y + 2, P_UEBER.w - 20, U_ZEILE - 4, 8);
      if (drauf) {
        cursor(HAND);
      }
    }
    schreibe(v.name, P_UEBER.x + 26, y + 26, 17, FARBE.text, { titel: true, fett: true });
    schreibe(v.kurz, P_UEBER.x + 26, y + 50, 13, FARBE.grau);
    scoreBalken(1130, y + 27, 240, 20, s);
    schreibe(s > 9.95 ? "> 10" : zahl(s, 1), 1424, y + 38, 18, FARBE.text, { mono: true, fett: true, h: RIGHT });
    urteil(s, 1558, y + 38, RIGHT);
  });
  schreibe("Schwelle", 1210, U_OBEN + 10, 12, FARBE.grau, { h: CENTER });

  const s = w.v.score(z);
  P_UTEXT.titel = `${treffer} von 7 Verfahren melden dieses Geräusch`;
  panel(P_UTEXT);
  const probe = PROBEN.find((p) => abstand(p.p, neu) < 0.5);
  let y = P_UTEXT.y + 48;
  y = schreibeAbsatz(`${neuWerte()}. ${probe ? probe.text : ""}`, 798, y, 760, 15, FARBE.text) + 8;
  schreibe(`${w.name}:`, 798, y + 9, 15, s >= 1 ? FARBE.akzent : FARBE.gruen, { fett: true });
  const text = s >= 1 ? w.ja : treffer >= 3 ? w.luecke : w.nein;
  y = schreibeAbsatz(text, 798, y + 24, 760, 15, FARBE.text) + 8;
  schreibe("Ein Verfahren anklicken, um seine Landkarte zu sehen.", 798, P_UTEXT.y + P_UTEXT.h - 18, 13.5, FARBE.grau);
}
