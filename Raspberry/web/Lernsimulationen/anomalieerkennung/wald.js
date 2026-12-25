// =============================================================================
//  wald.js – Thema 4: Isolation Forest
// =============================================================================
const P_WSTAND = { x: 780, y: 84, w: 796, h: 204, titel: "" };
const P_WLISTE = { x: 780, y: 304, w: 390, h: 420, titel: "Dieser Baum" };
const P_WVERT = { x: 1186, y: 304, w: 390, h: 420, titel: "Alle Bäume bisher" };
const P_WWAHL = { x: 780, y: 740, w: 796, h: 144, titel: "Weiter schneiden" };
const WALD_BAEUME = 100;
const WALD_NORMAL = PROBEN[0].p;

let waldRnd = null;
let waldBaum = null; // Schritte des aktuellen Baums für das neue Geräusch
let waldNr = 1;
let waldS = 0; // gezeigte Schnitte
let waldT = 1;
let waldTiefen = []; // fertige Bäume: Schnitte für das neue Geräusch
let waldVergleich = []; // dieselben Bäume: Schnitte für ein normales Geräusch

function waldNeu() {
  waldRnd = zufallsGenerator(4711);
  waldNr = 1;
  waldTiefen = [];
  waldVergleich = [];
  neuerBaum();
}

function neuerBaum() {
  waldBaum = isoliere(NZ, zuZ(neu), waldRnd);
  waldS = 0;
  waldT = 1;
}

function baumFertig() {
  return waldS >= waldBaum.length - 1;
}

function baumWerten() {
  if (waldTiefen.length < waldNr) {
    waldTiefen.push(waldBaum.length - 1);
    waldVergleich.push(isoliere(NZ, zuZ(WALD_NORMAL), waldRnd).length - 1);
  }
}

function waldSchnitt() {
  if (baumFertig()) {
    if (waldNr >= WALD_BAEUME) {
      return;
    }
    waldNr++;
    neuerBaum();
  }
  waldS++;
  waldT = 0;
  if (baumFertig()) {
    baumWerten();
  }
}

// ganze Bäume ohne Einzelschritte
function waldBaeume(n) {
  for (let i = 0; i < n; i++) {
    waldS = waldBaum.length - 1;
    baumWerten();
    if (i < n - 1 && waldNr < WALD_BAEUME) {
      waldNr++;
      neuerBaum();
    }
  }
  waldS = waldBaum.length - 1;
  waldT = 1;
}

function waldMehr(n) {
  laeuft = false;
  waldFolge = false;
  if (baumFertig() && waldTiefen.length >= waldNr && waldNr < WALD_BAEUME) {
    waldNr++;
    neuerBaum();
  }
  waldBaeume(n);
}

let waldFolge = false;
let waldUhr = 0;
const THEMA_WALD = {
  start() {
    neu = PROBEN[2].p.slice();
    waldFolge = false;
    waldNeu();
  },
  spiel() {
    if (waldNr >= WALD_BAEUME && baumFertig()) {
      waldNeu();
    }
    waldFolge = true;
    waldUhr = 0;
    waldSchnitt();
    return true;
  },
  logik(dt) {
    waldT = Math.min(1, waldT + dt / 0.5);
    waldUhr += dt;
    if (!waldFolge) {
      if (waldT >= 1) {
        laeuft = false;
      }
      return;
    }
    if (waldNr <= 2 || !baumFertig()) {
      // die ersten beiden Bäume Schnitt für Schnitt
      if (waldUhr > (baumFertig() ? 1.6 : 0.8)) {
        waldUhr = 0;
        waldSchnitt();
      }
    } else if (waldUhr > 0.12) {
      // danach ein ganzer Baum auf einmal
      waldUhr = 0;
      if (waldNr >= WALD_BAEUME) {
        laeuft = false;
        waldFolge = false;
      } else {
        waldNr++;
        neuerBaum();
        waldBaeume(1);
      }
    }
  },
  schritt() {
    waldFolge = false;
    waldSchnitt();
    laeuft = true;
  },
  greifen(mx, my) {
    return neuGreifen(mx, my);
  },
  gezogen() {
    waldNeu();
    laeuft = false;
  },
  zeichne: zeichneWald,
};

function zeichneWald() {
  P_FELD.titel = `Baum ${waldNr}: Wie schnell ist das Geräusch allein?`;
  panel(P_FELD);
  zeichneAchsen();
  const e = feldEbene();
  const r = R_FELD;
  const box = (k) => {
    const [a, b] = [vonZ([k[0][0], k[1][0]]), vonZ([k[0][1], k[1][1]])];
    const [x1, y1] = e.zu(...a);
    const [x2, y2] = e.zu(...b);
    return { x: x1, y: y2, w: x2 - x1, h: y1 - y2 };
  };
  const jetzt = waldBaum[waldS];
  const t = weich(waldT);
  ausschnitt(r.x, r.y, r.w, r.h);
  const ziel = box(jetzt.kasten);
  let b = ziel;
  if (waldS > 0 && t < 1) {
    // erst fährt der Schnitt durch, dann fällt der abgetrennte Teil weg
    const alt = box(jetzt.alt);
    const u = begrenzen((waldT - 0.5) * 2, 0, 1);
    b = { x: alt.x + (ziel.x - alt.x) * u, y: alt.y + (ziel.y - alt.y) * u, w: alt.w + (ziel.w - alt.w) * u, h: alt.h + (ziel.h - alt.h) * u };
  }
  noStroke();
  fill(...FARBE.senf, 46);
  rect(b.x, b.y, b.w, b.h);
  for (let i = 1; i <= waldS; i++) {
    const s = waldBaum[i];
    const a = box(s.alt);
    const p = s.achse === 0 ? e.zu(...vonZ([s.wert, 0]))[0] : e.zu(...vonZ([0, s.wert]))[1];
    const l = i === waldS ? Math.min(1, waldT * 2) : 1;
    stroke(...(i === waldS ? FARBE.akzent : FARBE.text), i === waldS ? 255 : 150);
    strokeWeight(i === waldS ? 3.5 : 2);
    if (s.achse === 0) {
      line(p, a.y, p, a.y + a.h * l);
      schreibe(i, p, a.y + 12, 13, FARBE.text, { h: CENTER, fett: true });
    } else {
      line(a.x, p, a.x + a.w * l, p);
      schreibe(i, a.x + 10, p - 9, 13, FARBE.text, { h: CENTER, fett: true });
    }
  }
  const drin = (p) => {
    const z = zuZ(p);
    return [0, 1].every((j) => z[j] >= jetzt.kasten[j][0] - 1e-9 && z[j] <= jetzt.kasten[j][1] + 1e-9);
  };
  for (const p of NP) {
    const an = drin(p);
    normalPunkt(...e.zu(...p), an ? FARBE.blau : mische(FARBE.blau, FARBE.papier, 0.72));
  }
  neuesZeichen(...e.zu(...neu));
  ausschnittEnde();
  legendeFeld([["normal", "Normalbetrieb"], ["neu", "neues Geräusch, zum Ziehen"]]);
  schreibe("Zahl: Nummer des Schnitts", 430, 850, 13.5, FARBE.grau);
  feldZeiger();

  const n = jetzt.rest - 1;
  const fertig = baumFertig();
  P_WSTAND.titel = waldS === 0 ? "Ein Baum schneidet zufällig" : fertig ? `Allein nach ${waldS} ${waldS === 1 ? "Schnitt" : "Schnitten"}` : `Schnitt ${waldS}: noch ${n} andere im Kasten`;
  panel(P_WSTAND);
  let text = "Merkmal und Stelle des Schnitts werden ausgewürfelt. Behalten wird nur die Seite, auf der das neue Geräusch liegt. Dann wird dort weiter geschnitten, bis es allein ist.";
  if (waldS > 0) {
    const m = jetzt.achse === 0 ? MERKMALE.laut : MERKMALE.ton;
    const wo = messwert(m, vonZ([jetzt.wert, jetzt.wert])[jetzt.achse]);
    text = `Ausgewürfelt: ${m.name} bei ${zahl(wo, 0)} ${m.einheit}. ` + (fertig ? "Jetzt ist kein anderer Punkt mehr im Kasten. Weit außen genügen oft wenige Schnitte, mitten in einer Gruppe braucht es viele." : "Die blassen Punkte sind abgetrennt und zählen nicht mehr.");
  }
  schreibeAbsatz(text, 798, 134, 760, 15.5, FARBE.text);
  schreibe(`Neues Geräusch: ${neuWerte()}`, 798, 260, 14.5, FARBE.senf, { fett: true });

  const p = P_WLISTE;
  panel(p);
  schreibe("Schnitt", p.x + 24, p.y + 54, 13, FARBE.grau, { fett: true });
  schreibe("andere im Kasten", p.x + 100, p.y + 54, 13, FARBE.grau, { fett: true });
  const ab = Math.max(0, waldS - 10);
  for (let i = ab; i <= waldS; i++) {
    const y = p.y + 82 + (i - ab) * 30;
    const rest = waldBaum[i].rest - 1;
    schreibe(i === 0 ? "Start" : String(i), p.x + 24, y, 14, i === waldS ? FARBE.akzent : FARBE.text, { mono: true, fett: i === waldS });
    noStroke();
    fill(...FARBE.blau, i === waldS ? 255 : 130);
    rect(p.x + 100, y - 8, (210 * rest) / 120, 16, 3);
    schreibe(rest, p.x + 112 + (210 * rest) / 120, y, 14, FARBE.text, { mono: true });
  }

  zeichneWaldVerteilung();
  panel(P_WWAHL);
  schreibeAbsatz("Ein einzelner Baum ist Zufall. Erst der Durchschnitt über viele Bäume ist verlässlich, deshalb heißt das Verfahren „Wald“.", 798, 836, 760, 15, FARBE.text);
}

function zeichneWaldVerteilung() {
  const p = P_WVERT;
  panel(p);
  const r = { x: 1220, y: 392, w: 330, h: 150 };
  const n = waldTiefen.length;
  const mitte = (l) => (l.length ? zahl(mittelwert(l), 1) : "–");
  schreibe("Schnitte bis zum Alleinsein", 1206, 356, 14, FARBE.text, { fett: true });
  feld(r);
  const zaehl = (l) => {
    const k = new Array(24).fill(0);
    l.forEach((v) => {
      k[Math.min(23, v)]++;
    });
    return k;
  };
  const a = zaehl(waldTiefen);
  const b = zaehl(waldVergleich);
  const hoch = Math.max(4, ...a, ...b) * 1.1;
  const bw = r.w / 24;
  noStroke();
  for (let i = 1; i < 24; i++) {
    fill(...FARBE.blau);
    rect(r.x + i * bw + bw * 0.5, r.y + r.h - (r.h * b[i]) / hoch, bw * 0.42, (r.h * b[i]) / hoch);
    fill(...FARBE.senf);
    rect(r.x + i * bw + bw * 0.08, r.y + r.h - (r.h * a[i]) / hoch, bw * 0.42, (r.h * a[i]) / hoch);
  }
  for (const v of [1, 5, 10, 15, 20]) {
    schreibe(v, r.x + (v + 0.5) * bw, r.y + r.h + 14, 12.5, FARBE.grau, { h: CENTER });
  }
  schreibe(`nach ${n} ${n === 1 ? "Baum" : "Bäumen"} im Durchschnitt:`, 1206, 590, 14, FARBE.grau);
  schreibe("neues Geräusch", 1206, 622, 15, FARBE.senf, { fett: true });
  schreibe(mitte(waldTiefen), 1550, 622, 20, FARBE.senf, { h: RIGHT, mono: true, fett: true });
  schreibe("normales Geräusch", 1206, 654, 15, FARBE.blau, { fett: true });
  schreibe(mitte(waldVergleich), 1550, 654, 20, FARBE.blau, { h: RIGHT, mono: true, fett: true });
  if (n >= 10) {
    const q = mittelwert(waldTiefen) / mittelwert(waldVergleich);
    schreibe(q < 0.6 ? "Viel schneller allein: auffällig" : q < 0.8 ? "Etwas schneller allein" : "Kaum ein Unterschied: normal", 1206, 692, 15, q < 0.6 ? FARBE.akzent : q < 0.8 ? FARBE.senf : FARBE.gruen, { fett: true });
  } else {
    schreibe("Für ein Urteil braucht es mehr Bäume.", 1206, 692, 14, FARBE.grau);
  }
}
