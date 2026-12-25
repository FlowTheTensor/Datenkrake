// =============================================================================
//  glocken.js – Thema 3: Gaußsches Mischmodell (GMM), Schritt für Schritt gelernt
// =============================================================================
const P_MSCHRITT = { x: 780, y: 84, w: 796, h: 178, titel: "" };
const P_MTAB = { x: 780, y: 278, w: 796, h: 228, titel: "Die Glocken in Zahlen" };
const P_MTEST = { x: 780, y: 522, w: 796, h: 230, titel: "Neues Geräusch prüfen" };
const P_MWAHL = { x: 780, y: 768, w: 796, h: 116, titel: "Anzahl der Glocken" };

let gmmK = 2;
let gmmRunde = 0;
let gmmPhase = "start"; // start → zuordnen → anpassen → zuordnen … → fertig
let gmmG = gmmStart(2);
let gmmVon = gmmG; // für die Bewegung beim Anpassen
let gmmA = null; // Anteile je Punkt
let gmmT = 1;
let gmmModell = null;

function glockenFarbe(i) {
  return [FARBE.blau, FARBE.gruen, VIOLETT, FARBE.akzent][i];
}

function gmmNeu(k) {
  gmmK = k;
  gmmRunde = 0;
  gmmPhase = "start";
  gmmG = gmmStart(k);
  gmmVon = gmmG;
  gmmA = null;
  gmmT = 1;
  gmmModell = null;
}

function gmmWeiter() {
  if (gmmPhase === "fertig") {
    return;
  }
  gmmT = 0;
  if (gmmPhase === "start" || gmmPhase === "anpassen") {
    gmmPhase = "zuordnen";
    gmmRunde++;
    gmmA = gmmAnteile(gmmG, NZ);
    gmmVon = gmmG;
    return;
  }
  gmmPhase = "anpassen";
  gmmVon = gmmG;
  gmmG = gmmAnpassen(NZ, gmmA, gmmK);
  const weg = Math.max(...gmmG.map((g, i) => abstand(g.mitte, gmmVon[i].mitte) + abstand(g.breite, gmmVon[i].breite)));
  if (weg < 0.004 || gmmRunde >= 60) {
    gmmPhase = "fertig";
    gmmModell = gmmFertig(NZ, gmmG);
    gmmA = gmmAnteile(gmmG, NZ);
  }
}

let gmmFolge = false;
const THEMA_GMM = {
  start() {
    gmmNeu(gmmK);
    gmmFolge = false;
    neu = PROBEN[1].p.slice();
  },
  spiel() {
    if (gmmPhase === "fertig") {
      gmmNeu(gmmK);
    }
    gmmFolge = true;
    gmmWeiter();
    return true;
  },
  logik(dt) {
    // die ersten Runden langsam, danach zügig
    gmmT = Math.min(1, gmmT + dt / (gmmFolge ? (gmmRunde <= 2 ? 1.6 : 0.35) : 0.9));
    if (gmmT >= 1) {
      if (gmmFolge && gmmPhase !== "fertig") {
        gmmWeiter();
      } else {
        laeuft = false;
        gmmFolge = false;
      }
    }
  },
  schritt() {
    gmmFolge = false;
    gmmWeiter();
    laeuft = true;
  },
  greifen: neuGreifen,
  zeichne: zeichneGmm,
};

const GMM_TEXT = {
  start: ["Start", "Die Glocken liegen zuerst irgendwo. Sie wissen noch nichts über die Daten. Die Ringe zeigen den Abstand von 1, 2 und 3 Glockenbreiten zur Mitte."],
  zuordnen: ["Zuordnen", "Jede Aufnahme fragt: Welche Glocke passt am besten zu mir? Die Farbe zeigt die Anteile. Mischfarben gehören ein Stück weit zu mehreren Glocken."],
  anpassen: ["Anpassen", "Jede Glocke berechnet Mitte und Breite neu, aus den Aufnahmen, die zu ihr gehören. Danach wird wieder zugeordnet."],
  fertig: ["Fertig gelernt", "Die Glocken bewegen sich nicht mehr. Ziehe jetzt das neue Geräusch: Je mehr Glockenbreiten es von jeder Mitte entfernt ist, desto auffälliger."],
};

function zeichneGmm() {
  P_FELD.titel = "Glocken von oben gesehen";
  panel(P_FELD);
  zeichneAchsen();
  const e = feldEbene();
  const r = R_FELD;
  const t = weich(gmmT);
  const glocken = gmmG.map((g, i) => ({
    mitte: g.mitte.map((v, j) => gmmVon[i].mitte[j] + (v - gmmVon[i].mitte[j]) * t),
    breite: g.breite.map((v, j) => gmmVon[i].breite[j] + (v - gmmVon[i].breite[j]) * t),
  }));
  ausschnitt(r.x, r.y, r.w, r.h);
  if (gmmPhase === "fertig") {
    zeichneLandkarte(landkarte("gmm" + gmmK, gmmModell.score));
  }
  const px = [r.w / 100, r.h / 100];
  glocken.forEach((g, i) => {
    const [x, y] = e.zu(...vonZ(g.mitte));
    const farbe = glockenFarbe(i);
    for (const q of [3, 2, 1]) {
      stroke(...farbe, 190);
      strokeWeight(2);
      fill(...farbe, gmmPhase === "fertig" ? 0 : 20);
      ellipse(x, y, 2 * q * g.breite[0] * NSTREU[0] * px[0], 2 * q * g.breite[1] * NSTREU[1] * px[1]);
    }
  });
  NP.forEach((p, i) => {
    let farbe = FARBE.neutral;
    if (gmmA) {
      farbe = [0, 1, 2].map((c) => gmmA[i].reduce((s, a, q) => s + a * glockenFarbe(q)[c], 0));
      if (gmmRunde === 1 && gmmPhase === "zuordnen") {
        farbe = mische(FARBE.neutral, farbe, t);
      }
    }
    normalPunkt(...e.zu(...p), farbe);
  });
  glocken.forEach((g, i) => {
    const [x, y] = e.zu(...vonZ(g.mitte));
    stroke(...glockenFarbe(i));
    strokeWeight(4);
    line(x - 9, y, x + 9, y);
    line(x, y - 9, x, y + 9);
  });
  const [nx, ny] = e.zu(...neu);
  let naechste = 0;
  let d = [];
  if (gmmModell) {
    d = gmmModell.mahalanobis(zuZ(neu));
    naechste = d.indexOf(Math.min(...d));
    stroke(...glockenFarbe(naechste));
    strokeWeight(3);
    line(nx, ny, ...e.zu(...vonZ(gmmG[naechste].mitte)));
    neuesZeichen(nx, ny);
  }
  ausschnittEnde();
  legendeFeld(gmmModell ? [["normal", "Normalbetrieb"], ["neu", "neues Geräusch, zum Ziehen"], ["linie", "Schwelle (Score 1)"]] : [["normal", "Normalbetrieb (120 Aufnahmen)"]]);
  if (!gmmModell) {
    schreibe("+ Mitte einer Glocke,  Ringe: 1, 2 und 3 Glockenbreiten", 330, 850, 13.5, FARBE.grau);
  } else {
    feldZeiger();
  }

  const [name, text] = GMM_TEXT[gmmPhase];
  P_MSCHRITT.titel = gmmPhase === "start" ? name : `Runde ${gmmRunde}: ${name}`;
  panel(P_MSCHRITT);
  schreibeAbsatz(text, 798, 132, 540, 15.5, FARBE.text);

  panel(P_MTAB);
  const sp = [830, 1010, 1180, 1340, 1490];
  ["Glocke", "Mitte", "Breite Lautstärke", "Breite Ton", "Anteil"].forEach((s, i) => {
    schreibe(s, sp[i] - (i === 0 ? 24 : 40), 336, 13, FARBE.grau, { fett: true });
  });
  gmmG.forEach((g, i) => {
    const y = 370 + i * 34;
    const m = vonZ(g.mitte);
    noStroke();
    fill(...glockenFarbe(i));
    circle(816, y, 15);
    schreibe(String(i + 1), 836, y, 15, FARBE.text, { mono: true, fett: true });
    const dB = 0.4 * NSTREU[0];
    const hz = 5 * NSTREU[1];
    schreibe(`${zahl(messwert(MERKMALE.laut, m[0]), 1)} dB, ${zahl(messwert(MERKMALE.ton, m[1]), 0)} Hz`, sp[1] - 40, y, 14, FARBE.text, { mono: true });
    schreibe(`${zahl(g.breite[0] * dB, 1)} dB`, sp[2] - 40, y, 14, FARBE.text, { mono: true });
    schreibe(`${zahl(g.breite[1] * hz, 0)} Hz`, sp[3] - 40, y, 14, FARBE.text, { mono: true });
    schreibe(prozent(g.gewicht, 0), sp[4] - 40, y, 14, FARBE.text, { mono: true });
  });

  panel(P_MTEST);
  if (gmmModell) {
    const g = gmmG[naechste];
    const m = vonZ(g.mitte);
    const zeile = (f, j, stellen) => {
      const mess = messwert(f, neu[j]);
      const mitte = messwert(f, m[j]);
      const breite = (g.breite[j] * NSTREU[j] * (f.max - f.min)) / 100;
      return [`(${zahl(mess, stellen)} − ${zahl(mitte, stellen)}) / ${zahl(breite, stellen)}`, (mess - mitte) / breite];
    };
    const [t1, w1] = zeile(MERKMALE.laut, 0, 1);
    const [t2, w2] = zeile(MERKMALE.ton, 1, 0);
    schreibe(`Nächste Glocke: ${naechste + 1}`, 798, 580, 15, glockenFarbe(naechste), { fett: true });
    schreibe(`Lautstärke  ${t1} = ${zahl(w1, 1)} Breiten`, 798, 610, 15, FARBE.text, { mono: true });
    schreibe(`Ton         ${t2} = ${zahl(w2, 1)} Breiten`, 798, 636, 15, FARBE.text, { mono: true });
    schreibe(`Abstand = √(${zahl(Math.abs(w1), 1)}² + ${zahl(Math.abs(w2), 1)}²) = ${zahl(d[naechste], 1)} Glockenbreiten`, 798, 666, 15.5, FARBE.text, { mono: true, fett: true });
    schreibe("Dieser Abstand heißt Mahalanobis-Abstand.", 798, 694, 13.5, FARBE.grau);
    const s = gmmModell.score(zuZ(neu));
    schreibe(`Score ${s > 9.95 ? "> 10" : zahl(s, 1)}`, 798, 726, 19, FARBE.text, { mono: true, fett: true });
    scoreBalken(960, 716, 300, 20, s);
    urteil(s, 1290, 726);
  } else {
    schreibeAbsatz("Erst müssen die Glocken fertig gelernt sein. Mit „Weiter“ geht es Schritt für Schritt, mit „Abspielen“ bis zum Ende.", 798, 574, 740, 15, FARBE.grau);
  }
  panel(P_MWAHL);
  const hinw = ["Eine Glocke für beide Stufen: Auch alles dazwischen gilt als normal.", "Zwei Stufen, zwei Glocken: passt.", "Drei Glocken: Eine Stufe wird unnötig aufgeteilt.", "Vier Glocken: Beide Stufen werden zerlegt oder doppelt belegt."][gmmK - 1];
  schreibeAbsatz(hinw, 1050, 834, 500, 15, FARBE.text);
}
