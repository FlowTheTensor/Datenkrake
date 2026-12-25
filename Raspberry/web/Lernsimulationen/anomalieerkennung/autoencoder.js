// =============================================================================
//  autoencoder.js – Thema 6: acht Tonhöhen-Bänder durch einen Engpass
// =============================================================================
const P_ABILD = { x: 24, y: 84, w: 1040, h: 510, titel: "Das Netz soll am Ausgang wieder den Eingang liefern" };
const P_ASTAND = { x: 1080, y: 84, w: 496, h: 510, titel: "" };
const P_ALERN = { x: 24, y: 610, w: 600, h: 274, titel: "Fehler beim Lernen" };
const P_AWAHL = { x: 640, y: 610, w: 936, h: 274, titel: "Geräusch und Engpass wählen" };
const BAENDER = 8;
const EPOCHEN = 900;
const ENGPAESSE = [1, 2, 8];
const KLANG_ARTEN = [
  { id: "normal", name: "Normal", text: "Der Motorton wandert mit der Drehzahl nach oben. Das kennt das Netz aus 150 normalen Aufnahmen." },
  { id: "unwucht", name: "Unwucht", text: "Zusätzliches Brummen im tiefsten Band." },
  { id: "lager", name: "Lagerschaden", text: "Zusätzliches Pfeifen in den beiden höchsten Bändern." },
];

// Lautstärke in acht Bändern (dB) bei Drehzahl s (0 … 1)
function klang(s, art, staerke, rauschen) {
  const aus = [];
  for (let i = 0; i < BAENDER; i++) {
    let v = 36 + 5 * s + 26 * Math.exp(-((i - 0.8 - 4.2 * s) ** 2) / 1.6);
    if (art === "unwucht" && i === 0) {
      v += 16 * staerke;
    }
    if (art === "lager" && i >= 6) {
      v += (i === 6 ? 14 : 20) * staerke;
    }
    aus.push(v + (rauschen ? 1.2 * gaussZahl(rauschen) : 0));
  }
  return aus;
}

const KLANG_DATEN = (() => {
  const rnd = zufallsGenerator(909);
  const X = [];
  for (let i = 0; i < 150; i++) {
    X.push(klang(rnd(), "normal", 0, rnd));
  }
  const mitte = X[0].map((_, j) => mittelwert(X.map((x) => x[j])));
  const streu = X[0].map((_, j) => Math.sqrt(mittelwert(X.map((x) => (x[j] - mitte[j]) ** 2))));
  return { mitte, streu, Z: X.map((x) => x.map((v, j) => (v - mitte[j]) / streu[j])) };
})();

let aEng = 1; // Stelle in ENGPAESSE
let aNetz = null;
let aVerlauf = []; // [Epoche, Fehler]
let aModell = null; // Score passend zum aktuellen Netz
let aArt = 0;
let aDrehzahl = 0.45;
let aStaerke = 1;
let aUhr = 0;
let aGelernt = 0; // Runden seit dem Start der Wiedergabe

function aNeu() {
  aNetz = neuesNetz([BAENDER, 12, ENGPAESSE[aEng], 12, BAENDER], 21);
  aVerlauf = [[0, mittelwert(KLANG_DATEN.Z.map((z) => mittlererFehler(z, durchsNetz(aNetz, z)[4])))]];
  aUhr = 0;
  aGelernt = 0;
  aMessen();
}

function aMessen() {
  const v = { roh: (z) => mittlererFehler(z, durchsNetz(aNetz, z)[4]) };
  aModell = mitScore(v, KLANG_DATEN.Z.map(v.roh));
}

function aLernen(n) {
  for (let i = 0; i < n && aNetz.epoche < EPOCHEN; i++) {
    const f = lerneEpoche(aNetz, KLANG_DATEN.Z, aNetz.epoche < EPOCHEN * 0.7 ? 0.01 : 0.003);
    aVerlauf.push([aNetz.epoche, f]);
  }
  aMessen();
}

const THEMA_AUTO = {
  start() {
    aEng = 1;
    aArt = 0;
    aDrehzahl = 0.45;
    aStaerke = 1;
    aNeu();
  },
  spiel() {
    if (aNetz.epoche >= EPOCHEN) {
      aNeu();
    }
    return true;
  },
  logik(dt) {
    // langsam beginnen, dann schneller: am Anfang passiert am meisten
    aUhr += dt;
    aLernen(Math.floor(20 * aUhr + 12.5 * aUhr * aUhr) - aGelernt);
    aGelernt = Math.floor(20 * aUhr + 12.5 * aUhr * aUhr);
    if (aNetz.epoche >= EPOCHEN) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    aLernen(20);
  },
  greifen: () => null,
  zeichne: zeichneAuto,
};

function aAktuell() {
  const x = klang(aDrehzahl, KLANG_ARTEN[aArt].id, aStaerke, null);
  const z = x.map((v, j) => (v - KLANG_DATEN.mitte[j]) / KLANG_DATEN.streu[j]);
  const a = durchsNetz(aNetz, z);
  const wieder = a[4].map((v, j) => KLANG_DATEN.mitte[j] + v * KLANG_DATEN.streu[j]);
  return { x, z, a, wieder, fehler: mittlererFehler(z, a[4]), score: aModell.score(z) };
}

function zeichneAuto() {
  const d = aAktuell();
  zeichneNetzBild(d);
  zeichneAutoStand(d);
  zeichneLernkurve();
  panel(P_AWAHL);
  schreibe("Geräusch", 664, 670, 14, FARBE.grau, { fett: true });
  schreibe("Drehzahl", 664, 722, 14, FARBE.grau, { fett: true });
  schreibe(prozent(aDrehzahl, 0), 1090, 722, 15, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Schaden", 664, 766, 14, aArt ? FARBE.grau : FARBE.linie, { fett: true });
  schreibe(aArt ? prozent(aStaerke, 0) : "–", 1090, 766, 15, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Neuronen im Engpass", 1130, 722, 14, FARBE.grau, { fett: true });
  const t = [
    "1 Neuron: Das reicht gerade für die Drehzahl. Schon normale Geräusche gelingen nicht ganz genau.",
    "2 Neuronen: genug für alles Normale, zu wenig für einen Schaden.",
    "8 Neuronen sind kein Engpass mehr: Auch ein Teil des Schadens kommt durch, der Fehler ist kleiner als bei 2. Der Score schlägt hier trotzdem aus, weil Normales fast fehlerfrei gelingt.",
  ][aEng];
  schreibeAbsatz(`${KLANG_ARTEN[aArt].text} ${t}`, 664, 806, 890, 15, FARBE.text);
}

function zeichneNetzBild(d) {
  panel(P_ABILD);
  const oben = 170;
  const abst = 46;
  const reiheY = (i, n) => oben + (abst * (BAENDER - 1)) / 2 + (i - (n - 1) / 2) * (n > 8 ? 32 : abst);
  // Band 8 (hohe Töne) steht oben
  const bandY = (i) => oben + (BAENDER - 1 - i) * abst;
  const xs = [330, 450, 544, 638, 758];
  const orte = d.a.map((schicht, s) => schicht.map((_, i) => [xs[s], s === 0 || s === 4 ? bandY(i) : reiheY(i, schicht.length)]));
  const balken = (x, y, v) => begrenzen(((v - 30) / 45) * 190, 2, 215);

  schreibe("Eingang: das Geräusch", 60, 140, 15, FARBE.text, { fett: true });
  schreibe("Engpass", 544, 140, 15, VIOLETT, { fett: true, h: CENTER });
  schreibe("Ausgang: wiederhergestellt", 1040, 140, 15, FARBE.text, { fett: true, h: RIGHT });
  // Verbindungen: Dicke = Betrag des Gewichts
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < orte[s + 1].length; i++) {
      for (let j = 0; j < orte[s].length; j++) {
        const g = aNetz.W[s][i][j];
        const st = Math.min(1, Math.abs(g) / 1.4);
        stroke(...(g >= 0 ? FARBE.blau : FARBE.akzent), 30 + 150 * st);
        strokeWeight(0.4 + 2.4 * st);
        line(...orte[s][j], ...orte[s + 1][i]);
      }
    }
  }
  d.a.forEach((schicht, s) => {
    schicht.forEach((v, i) => {
      const st = Math.min(1, Math.abs(v) / (s === 0 || s === 4 ? 2 : 1));
      stroke(...(s === 2 ? VIOLETT : FARBE.grau));
      strokeWeight(s === 2 ? 3 : 1.5);
      fill(...mische(FARBE.flaeche, v >= 0 ? FARBE.blau : FARBE.akzent, st * 0.85));
      circle(...orte[s][i], s === 2 ? 32 : 20);
    });
  });
  for (let i = 0; i < BAENDER; i++) {
    const y = bandY(i);
    schreibe(i === 7 ? "hoch 8" : i === 0 ? "tief 1" : String(i + 1), 88, y, 13, FARBE.grau, { h: RIGHT });
    noStroke();
    fill(...FARBE.blau);
    rect(98, y - 11, balken(0, 0, d.x[i]), 22, 3);
    // Ausgang: Wiederherstellung violett, Original als Umriss, Lücke rot
    const w0 = balken(0, 0, d.x[i]);
    const w1 = balken(0, 0, d.wieder[i]);
    const x0 = 786;
    fill(...VIOLETT);
    rect(x0, y - 11, Math.min(w0, w1), 22, 3);
    fill(...FARBE.akzent, 200);
    if (Math.abs(w0 - w1) > 1.5) {
      rect(x0 + Math.min(w0, w1), y - 11, Math.abs(w0 - w1), 22, 3);
    }
    noFill();
    stroke(...FARBE.text);
    strokeWeight(1.6);
    rect(x0, y - 11, w0, 22, 3);
  }
  const y = 566;
  noFill();
  stroke(...FARBE.text);
  strokeWeight(1.6);
  rect(600, y - 7, 20, 14, 3);
  schreibe("Original", 628, y, 13, FARBE.grau);
  noStroke();
  fill(...VIOLETT);
  rect(706, y - 7, 20, 14, 3);
  schreibe("wiederhergestellt", 734, y, 13, FARBE.grau);
  noStroke();
  fill(...FARBE.akzent, 200);
  rect(872, y - 7, 20, 14, 3);
  schreibe("Abweichung", 900, y, 13, FARBE.grau);
  schreibe("Balken: Lautstärke in dB, je Tonhöhen-Band", 60, y, 13, FARBE.grau);
}

function zeichneAutoStand(d) {
  const p = P_ASTAND;
  const e = aNetz.epoche;
  p.titel = e === 0 ? "Noch nichts gelernt" : e < EPOCHEN ? `Lernrunde ${e} von ${EPOCHEN}` : "Fertig gelernt";
  panel(p);
  const x = p.x + 22;
  let t = "Die Gewichte sind zufällig, der Ausgang ist Unsinn. Starte das Lernen mit „Abspielen“.";
  if (e > 0 && e < EPOCHEN) {
    t = "Nach jeder Runde werden die Gewichte so verändert, dass der Ausgang dem Eingang ähnlicher wird. Gelernt wird nur mit normalen Aufnahmen.";
  } else if (e >= EPOCHEN) {
    t = d.score >= 1
      ? "So ein Geräusch kam beim Lernen nicht vor. Das Netz macht daraus etwas Normales. Die Abweichung verrät den Schaden."
      : aArt && aStaerke > 0
        ? "Der Schaden ist so noch nicht zu erkennen: Die Abweichung ist nicht größer als bei normalen Aufnahmen."
        : "Ein normales Geräusch kommt fast unverändert wieder heraus. Verstelle die Drehzahl oder wähle einen Schaden.";
  }
  schreibeAbsatz(t, x, 134, p.w - 44, 15.5, FARBE.text);
  schreibe("Fehler = Mittel der quadrierten Abweichungen", x, 246, 14, FARBE.grau);
  schreibe(`Fehler ${zahl(d.fehler, 3)}`, x, 278, 21, FARBE.text, { mono: true, fett: true });
  if (e >= EPOCHEN) {
    zeichneVerteilung({ x: x + 6, y: 342, w: p.w - 60, h: 120 }, aModell.rohTraining, aModell, d.fehler, "Fehler");
    schreibe("150 normale Aufnahmen", x, 322, 13, FARBE.blau, { fett: true });
    schreibe(`Score ${d.score > 9.95 ? "> 10" : zahl(d.score, 1)}`, x, 552, 22, FARBE.text, { mono: true, fett: true });
    urteil(d.score, p.x + p.w - 24, 552, RIGHT);
  } else {
    schreibeAbsatz("Ein Urteil ist erst möglich, wenn das Netz gelernt hat, wie groß der Fehler bei normalen Geräuschen ist.", x, 340, p.w - 44, 15, FARBE.grau);
  }
}

function zeichneLernkurve() {
  panel(P_ALERN);
  const r = { x: 84, y: 662, w: 510, h: 164 };
  feld(r);
  const e = ebene(r, [0, EPOCHEN], [-3, 0.6]);
  const y = (f) => begrenzen(Math.log10(Math.max(1e-4, f)), -3, 0.6);
  for (const v of [0.001, 0.01, 0.1, 1]) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(...e.zu(0, y(v)), ...e.zu(EPOCHEN, y(v)));
    schreibe(String(v).replace(".", ","), r.x - 8, e.zu(0, y(v))[1], 12.5, FARBE.grau, { h: RIGHT });
  }
  for (const v of [0, 300, 600, 900]) {
    schreibe(v, e.zu(v, 0)[0], r.y + r.h + 14, 12.5, FARBE.grau, { h: CENTER });
  }
  linienzug(aVerlauf.map(([n, f]) => e.zu(n, y(f))), VIOLETT, 3, 1);
  const [n, f] = aVerlauf[aVerlauf.length - 1];
  punkt(...e.zu(n, y(f)), 13, VIOLETT);
  schreibe("Lernrunden (Epochen)", r.x + r.w / 2, r.y + r.h + 36, 13.5, FARBE.text, { h: CENTER, fett: true });
}
