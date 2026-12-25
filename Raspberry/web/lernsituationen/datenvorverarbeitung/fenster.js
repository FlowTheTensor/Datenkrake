// =============================================================================
//  fenster.js – Thema 2: eine Sekunde in kurze Stücke schneiden
// =============================================================================
const P_FWELLE = { x: 24, y: 84, w: 1552, h: 300, titel: "Eine Sekunde Motorgeräusch: 16 000 Messwerte" };
const P_FZOOM = { x: 24, y: 400, w: 620, h: 484, titel: "Das Stück unter dem Fenster" };
const P_FBILD = { x: 660, y: 400, w: 916, h: 484, titel: "Aus jedem Stück wird eine Spalte im Klangbild" };
const R_FWELLE = { x: 84, y: 178, w: 1462, h: 144 };
const R_FROH = { x: 84, y: 470, w: 536, h: 130 };
const R_FWEICH = { x: 84, y: 660, w: 536, h: 130 };
const R_FBILD = { x: 736, y: 446, w: 816, h: 246 };
const F_ZEILEN = 64; // Tonhöhen im Bild, 0 bis 4000 Hz

let fLaenge = 20; // Millisekunden
let fSchritt = 10;
let fPos = 0; // Nummer des Fensters
let fGezeigt = 0; // so viele Spalten sind schon da
const fSpeicher = {};

function fBild() {
  const key = `${klang}/${fLaenge}/${fSchritt}`;
  if (!fSpeicher[key]) {
    const laenge = (fLaenge * RATE) / 1000;
    let fft = 512;
    while (fft < laenge) {
      fft *= 2;
    }
    const st = stueckSpektren(KLAENGE[klang], laenge, (fSchritt * RATE) / 1000, fft, hamming);
    const jeZeile = fft / 4 / F_ZEILEN;
    const spalten = st.map((p) => Array.from({ length: F_ZEILEN }, (_, z) => {
      let m = 0;
      for (let i = Math.floor(z * jeZeile); i < Math.max(Math.floor(z * jeZeile) + 1, (z + 1) * jeZeile); i++) {
        m = Math.max(m, p[i]);
      }
      return dezibel(m);
    }));
    let hi = -200;
    for (const s of spalten) {
      hi = Math.max(hi, ...s);
    }
    fSpeicher[key] = { key, spalten, hi };
  }
  return fSpeicher[key];
}

function fAnzahl() {
  return Math.floor((1000 - fLaenge) / fSchritt + 1e-9) + 1;
}

function fNeu() {
  laeuft = false;
  fPos = Math.min(fPos, fAnzahl() - 1);
  fGezeigt = fAnzahl();
}

const THEMA_FENSTER = {
  start() {
    fLaenge = 20;
    fSchritt = 10;
    fPos = 2;
    fGezeigt = fAnzahl();
  },
  spiel() {
    fPos = 0;
    return true;
  },
  logik(dt) {
    fPos = Math.min(fAnzahl() - 1, fPos + (dt / 9) * fAnzahl());
    fGezeigt = Math.floor(fPos) + 1;
    if (fPos >= fAnzahl() - 1) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    fGezeigt = fAnzahl();
    fPos = (Math.floor(fPos) + 1) % fAnzahl();
  },
  greifen(mx, my) {
    return innen(R_FWELLE, mx, my) || innen(R_FBILD, mx, my) ? "fenster" : null;
  },
  ziehen(mx, my) {
    fNeu();
    const r = my < 400 ? R_FWELLE : R_FBILD;
    const t = ((mx - r.x) / r.w) * 1000;
    fPos = begrenzen(Math.round((t - fLaenge / 2) / fSchritt), 0, fAnzahl() - 1);
  },
  klangNeu: fNeu,
  zeichne: zeichneFenster,
};

function zeichneFenster() {
  const x = KLAENGE[klang];
  const farbe = klangFarbe(klang);
  const nr = Math.floor(fPos);
  const start = (nr * fSchritt * RATE) / 1000;
  const laenge = (fLaenge * RATE) / 1000;

  panel(P_FWELLE);
  const r = R_FWELLE;
  feld(r);
  welle(r, x, 0, RATE, 0.4, farbe);
  schreibe(klangInfo(klang).text, 700, 148, 14.5, FARBE.text);
  const zuX = (ms) => r.x + (ms / 1000) * r.w;
  // die Nachbarfenster zeigen die Überlappung
  for (const d of [-2, -1, 1, 2]) {
    if (nr + d >= 0 && nr + d < fAnzahl()) {
      noFill();
      stroke(...FARBE.senf, 90);
      strokeWeight(1.5);
      rect(zuX((nr + d) * fSchritt), r.y - 5 - 3 * Math.abs(d), (fLaenge / 1000) * r.w, r.h + 10 + 6 * Math.abs(d), 3);
    }
  }
  fill(...FARBE.senf, 60);
  stroke(...FARBE.senf);
  strokeWeight(3);
  rect(zuX(nr * fSchritt), r.y - 5, (fLaenge / 1000) * r.w, r.h + 10, 3);
  achsenUnten(r, [0, 200, 400, 600, 800, 1000], zuX, ["0", "0,2", "0,4", "0,6", "0,8", "1"], "Zeit in Sekunden · Fenster mit der Maus ziehen", 40);

  panel(P_FZOOM);
  schreibe(`Fenster ${nr + 1} von ${fAnzahl()}: ${tausender(laenge)} Messwerte`, 46, 452, 14.5, FARBE.text, { fett: true });
  feld(R_FROH);
  welle(R_FROH, x, start, start + laenge, 0.4, farbe);
  schreibe("mal Fensterkurve: Die Ränder werden leiser", 46, 634, 14.5, FARBE.text, { fett: true });
  feld(R_FWEICH);
  const weichX = new Float64Array(laenge);
  const oben = [];
  const unten = [];
  for (let i = 0; i < laenge; i++) {
    const w = hamming(i, laenge);
    weichX[i] = x[start + i] * w;
    const px = R_FWEICH.x + (i / laenge) * R_FWEICH.w;
    oben.push([px, R_FWEICH.y + R_FWEICH.h * (0.5 - 0.48 * w)]);
    unten.push([px, R_FWEICH.y + R_FWEICH.h * (0.5 + 0.48 * w)]);
  }
  linienzug(oben, FARBE.senf, 2, 0.8);
  linienzug(unten, FARBE.senf, 2, 0.8);
  welle(R_FWEICH, weichX, 0, laenge, 0.4, farbe);
  schreibeAbsatz("Ein harter Schnitt klingt wie ein Knacken und täuscht Töne vor. Weiche Ränder verhindern das. Was am Rand leiser wird, steht im Nachbarfenster in der Mitte. Darum überlappen sich die Fenster.", 46, 808, 576, 14.5, FARBE.text);

  panel(P_FBILD);
  const q = R_FBILD;
  const b = fBild();
  feld(q);
  // jede Spalte gehört zur Mitte ihres Fensters
  const bx = q.x + (fLaenge / 2 - fSchritt / 2) / 1000 * q.w;
  const breite = ((fAnzahl() * fSchritt) / 1000) * q.w;
  ausschnitt(q.x, q.y, q.w, q.h);
  zeigeFarbbild(farbbild("fenster", b.key, b.spalten, b.hi - 55, b.hi), { x: bx, y: q.y, w: breite, h: q.h }, fGezeigt / fAnzahl());
  ausschnittEnde();
  noFill();
  stroke(...FARBE.senf);
  strokeWeight(2.5);
  const sw = Math.max(5, breite / fAnzahl());
  rect(bx + ((nr + 0.5) * breite) / fAnzahl() - sw / 2, q.y - 3, sw, q.h + 6, 2);
  for (const v of [0, 1000, 2000, 3000, 4000]) {
    schreibe(tausender(v), q.x - 8, q.y + q.h - (v / 4000) * q.h, 13, FARBE.grau, { h: RIGHT });
  }
  push();
  translate(684, q.y + q.h / 2);
  rotate(-HALF_PI);
  schreibe("Tonhöhe in Hz", 0, 0, 14, FARBE.text, { h: CENTER, fett: true });
  pop();
  achsenUnten(q, [0, 1], (v) => q.x + v * q.w, ["0", "1 s"], dunkelModus ? "Zeit · hell heißt laut" : "Zeit · dunkel heißt laut", 16);
  schreibe("Fensterlänge", 684, 748, 14.5, FARBE.text, { fett: true });
  schreibe(`${fLaenge} ms`, 1130, 748, 16, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Schrittweite", 684, 794, 14.5, FARBE.text, { fett: true });
  schreibe(`${fSchritt} ms`, 1130, 794, 16, FARBE.text, { mono: true, fett: true, h: RIGHT });
  const ueber = Math.max(0, fLaenge - fSchritt);
  schreibe(fSchritt > fLaenge ? `Lücken: ${fSchritt - fLaenge} ms je Schritt werden nie gehört!` : `Überlappung ${ueber} ms, ${fAnzahl()} Fenster pro Sekunde`, 684, 842, 14.5, fSchritt > fLaenge ? FARBE.akzent : FARBE.grau, { fett: fSchritt > fLaenge });
  const t = fLaenge <= 15
    ? "Kurzes Fenster: Man sieht genau, wann etwas passiert. Dafür verschwimmen die Tonhöhen, dauerhafte Töne werden zu breiten Streifen."
    : fLaenge >= 60
      ? "Langes Fenster: Die Tonhöhen sind scharf getrennte Linien. Dafür verschmieren kurze Schläge in der Zeit."
      : "Mittelweg: Schläge und Tonhöhen sind beide zu erkennen. Der Anomalieerkenner nimmt 20 ms Länge und 10 ms Schritt.";
  schreibeAbsatz(t, 1170, 738, 386, 15, FARBE.text);
}
