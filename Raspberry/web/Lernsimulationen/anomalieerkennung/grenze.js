// =============================================================================
//  grenze.js – Thema 5: One-Class-SVM
// =============================================================================
const P_OSTAND = { x: 780, y: 84, w: 796, h: 236, titel: "" };
const P_OKURVE = { x: 780, y: 336, w: 796, h: 310, titel: "Was bedeutet der Anteil ν?" };
const P_OWAHL = { x: 780, y: 662, w: 796, h: 222, titel: "Grenze einstellen" };
const R_OKURVE = { x: 850, y: 400, w: 690, h: 184 };
const NU_START = 5;
const GAMMA_WERTE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
const GAMMA_START = 2;

let nuP = NU_START; // Prozent
let gammaI = GAMMA_START;
const grenzSpeicher = {};

function grenzModell(nu, g) {
  const id = `${nu}|${g}`;
  grenzSpeicher[id] = grenzSpeicher[id] || lerneGrenze(NZ, nu / 100, GAMMA_WERTE[g]);
  return grenzSpeicher[id];
}

const THEMA_GRENZE = {
  start() {
    nuP = NU_START;
    gammaI = GAMMA_START;
    neu = PROBEN[3].p.slice();
  },
  spiel() {
    if (nuP >= 50) {
      nuP = 1;
    }
    return true;
  },
  logik(dt) {
    nuP = Math.min(50, nuP + dt * 6);
    if (nuP >= 50) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    nuP = Math.min(50, Math.floor(nuP) + 1);
  },
  greifen: neuGreifen,
  zeichne: zeichneGrenze,
};

function zeichneGrenze() {
  const nu = Math.round(nuP);
  const m = grenzModell(nu, gammaI);
  P_FELD.titel = "Eine Grenze um den Normalbetrieb";
  panel(P_FELD);
  zeichneAchsen();
  const e = feldEbene();
  const r = R_FELD;
  ausschnitt(r.x, r.y, r.w, r.h);
  // hier zählt die Grenze selbst (f = 0), deshalb wird f auf „1 an der Grenze“ verschoben
  zeichneLandkarte(landkarte(`oc${nu}|${gammaI}`, (z) => begrenzen(1 - (4 * m.f(z)) / m.rho, 0, 3)));
  const draussen = NZ.map((z) => m.f(z) < -1e-5);
  NP.forEach((p, i) => {
    const [x, y] = e.zu(...p);
    if (m.a[i] > 0) {
      kreisRing(x, y, 20, FARBE.senf, 3);
    }
    normalPunkt(x, y);
    if (draussen[i]) {
      stroke(...FARBE.text);
      strokeWeight(2);
      line(x - 8, y - 8, x + 8, y + 8);
      line(x - 8, y + 8, x + 8, y - 8);
    }
  });
  neuesZeichen(...e.zu(...neu));
  ausschnittEnde();
  legendeFeld([["normal", "Normalbetrieb"], ["ring", "Stützvektor"], ["linie", "Grenze"], ["neu", "neues Geräusch"]]);
  schreibe("× liegt draußen", 560, 850, 13.5, FARBE.grau);
  feldZeiger();

  const p = P_OSTAND;
  const f = m.f(zuZ(neu));
  p.titel = "So entscheidet die One-Class-SVM";
  panel(p);
  schreibe("f(x) = Σ αᵢ · e^(−γ·|x − xᵢ|²) − ρ", 798, 144, 17, FARBE.text, { mono: true, fett: true });
  schreibeAbsatz("Zusammengezählt wird, wie ähnlich das neue Geräusch den Stützvektoren ist. Reicht die Summe nicht bis ρ, liegt es draußen. Im Unterschied zur normalen SVM gibt es keine zweite Klasse: Gelernt wird nur aus normalen Aufnahmen.", 798, 164, 760, 15, FARBE.text);
  schreibe(`Summe ${zahl(f + m.rho, 2)}  −  ρ ${zahl(m.rho, 2)}  =  ${zahl(f, 2)}`, 798, 258, 17, FARBE.text, { mono: true, fett: true });
  marke(f >= 0 ? "drinnen: normal" : "draußen: auffällig", 1558, 258, f >= 0 ? FARBE.gruen : FARBE.akzent, RIGHT);
  schreibe(`${m.stuetzen.length} von 120 Aufnahmen sind Stützvektoren, ${m.aussen} liegen draußen.`, 798, 294, 14.5, FARBE.grau);

  zeichneNuKurve(nu, m);
  panel(P_OWAHL);
  schreibe("ν", 798, 722, 18, FARBE.text, { fett: true });
  schreibe(`${nu} %`, 1236, 722, 17, FARBE.text, { mono: true, fett: true });
  schreibe("γ", 798, 768, 18, FARBE.text, { fett: true });
  const g = GAMMA_WERTE[gammaI];
  schreibe(String(g).replace(".", ","), 1236, 768, 17, FARBE.text, { mono: true, fett: true });
  schreibe("Anteil, der draußen liegen darf", 1310, 722, 14, FARBE.grau);
  schreibe("Wie eng folgt die Grenze?", 1310, 768, 14, FARBE.grau);
  const t = g >= 5
    ? "Großes γ: Die Grenze zerfällt in Inseln um einzelne Aufnahmen. Auch neue normale Geräusche liegen dann oft draußen (Überanpassung)."
    : g <= 0.2
      ? "Kleines γ: Die Grenze ist weit und glatt. Auch die Lücke zwischen den beiden Stufen gilt dann schnell als normal."
      : "Mittleres γ: Beide Stufen bekommen eine eigene, glatte Grenze. In der Lücke dazwischen wird Alarm gegeben.";
  schreibeAbsatz(t, 798, 806, 760, 15, FARBE.text);
}

function zeichneNuKurve(nu, m) {
  panel(P_OKURVE);
  const r = R_OKURVE;
  const e = ebene(r, [0, 50], [0, 80]);
  feld(r);
  for (let i = 0; i <= 5; i++) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(...e.zu(i * 10, 0), ...e.zu(i * 10, 80));
    schreibe(`${i * 10} %`, e.zu(i * 10, 0)[0], r.y + r.h + 15, 12.5, FARBE.grau, { h: CENTER });
  }
  for (const v of [0, 20, 40, 60, 80]) {
    stroke(...FARBE.linie);
    line(...e.zu(0, v), ...e.zu(50, v));
    schreibe(`${v} %`, r.x - 8, e.zu(0, v)[1], 12.5, FARBE.grau, { h: RIGHT });
  }
  const liste = [];
  for (let q = 1; q <= 50; q += q < 10 ? 1 : 2) {
    liste.push([q, grenzModell(q, gammaI)]);
  }
  gestrichelt(true);
  stroke(...FARBE.text);
  strokeWeight(1.5);
  line(...e.zu(0, 0), ...e.zu(50, 50));
  gestrichelt(false);
  ausschnitt(r.x, r.y, r.w, r.h);
  linienzug(liste.map(([q, v]) => e.zu(q, (100 * v.stuetzen.length) / 120)), FARBE.senf, 3.5, 1);
  linienzug(liste.map(([q, v]) => e.zu(q, (100 * v.aussen) / 120)), FARBE.akzent, 3.5, 1);
  ausschnittEnde();
  const x = e.zu(nu, 0)[0];
  stroke(...FARBE.text);
  strokeWeight(2);
  line(x, r.y, x, r.y + r.h);
  punkt(x, e.zu(0, Math.min(80, (100 * m.stuetzen.length) / 120))[1], 13, FARBE.senf);
  punkt(x, e.zu(0, (100 * m.aussen) / 120)[1], 13, FARBE.akzent);
  schreibe("Stützvektoren (mindestens ν)", r.x, r.y - 16, 13.5, FARBE.senf, { fett: true });
  schreibe("draußen (höchstens ν)", r.x + 240, r.y - 16, 13.5, FARBE.akzent, { fett: true });
  schreibe("eingestelltes ν", r.x + r.w / 2, r.y + r.h + 36, 13.5, FARBE.text, { h: CENTER, fett: true });
}
