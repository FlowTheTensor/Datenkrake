// =============================================================================
//  fomo.js – Thema 9: Raster statt Rahmen
// =============================================================================
const P_FBILD = { x: 24, y: 84, w: 560, h: 560, titel: "Kamerabild mit 12 × 12 Feldern" };
const P_FTEIL = { x: 24, y: 660, w: 560, h: 224, titel: "Band bestücken" };
const P_FKARTEN = { x: 600, y: 84, w: 976, h: 440, titel: "Antwort des Netzes: für jede Art eine Karte" };
const P_FERG = { x: 600, y: 540, w: 480, h: 344, titel: "Gefunden" };
const P_FTEXT = { x: 1096, y: 540, w: 480, h: 344, titel: "So arbeitet FOMO" };
const R_FBILD = { x: 52, y: 130, w: 502, h: 502 };

let fSchwelle = 0.6;
let fZahl = RASTER * RASTER; // so viele Felder sind schon ausgewertet

const THEMA_FOMO = {
  start() {
    szeneStart();
    fSchwelle = 0.6;
    fZahl = RASTER * RASTER;
  },
  spiel() {
    if (fZahl >= RASTER * RASTER) {
      fZahl = 0;
    }
    return true;
  },
  logik(dt) {
    fZahl = Math.min(RASTER * RASTER, fZahl + dt * 22);
    if (fZahl >= RASTER * RASTER) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    fZahl = fZahl >= RASTER * RASTER ? RASTER : Math.floor(fZahl / RASTER + 1) * RASTER;
  },
  greifen(mx, my) {
    const g = greifeDing(R_FBILD, mx, my);
    if (g) {
      fZahl = RASTER * RASTER;
    }
    return g;
  },
  ziehen: schiebeDing,
  zeichne: zeichneFomo,
};

// zwei Kraken so dicht, dass ihre Mitten in Nachbarfeldern liegen (YOLO trennt sie noch)
function fEng() {
  laeuft = false;
  fZahl = RASTER * RASTER;
  neueSzene([["krake", 36, 72, 28], ["krake", 46, 80, 28], ["dose", 78, 80, 28]]);
}

function zeichneFomo() {
  const raster = fomoRaster(szeneNetz().r);
  const fertig = Math.floor(fZahl);
  const alle = fertig >= raster.length;
  const treffer = alle ? fomoTreffer(raster, fSchwelle) : [];

  panel(P_FBILD);
  const r = R_FBILD;
  zeigeSzene(r, true);
  rasterLinien(r, RASTER);
  const z = r.w / RASTER;
  raster.forEach((f, i) => {
    const a = f.indexOf(Math.max(...f));
    if (i < fertig && f[a] >= fSchwelle) {
      noStroke();
      fill(...artFarbe(ARTEN[a]), 150);
      rect(r.x + (i % RASTER) * z, r.y + Math.floor(i / RASTER) * z, z, z);
    }
  });
  if (!alle) {
    noFill();
    stroke(...FARBE.senf);
    strokeWeight(4);
    rect(r.x + (fertig % RASTER) * z, r.y + Math.floor(fertig / RASTER) * z, z, z);
  }
  for (const t of treffer) {
    const x = r.x + (t.x / NETZ_N) * r.w;
    const y = r.y + (t.y / NETZ_N) * r.h;
    punkt(x, y, 24, artFarbe(t.art));
    const links = x > r.x + r.w - 130;
    marke(`${ART_NAME[t.art]} ${prozent(t.p, 0)}`, x + (links ? -16 : 16), y, artFarbe(t.art), links ? RIGHT : LEFT);
  }

  panel(P_FTEIL);
  zeichneBestuecken(660);

  panel(P_FKARTEN);
  ARTEN.forEach((art, a) => {
    const q = { x: 624 + a * 316, y: 158, w: 296, h: 296 };
    schreibe(ART_NAME[art], q.x, 142, 16, artFarbe(art), { fett: true });
    const g = q.w / RASTER;
    noStroke();
    fill(...FARBE.flaeche2);
    rect(q.x, q.y, q.w, q.h);
    raster.forEach((f, i) => {
      if (i < fertig && f[a] > 0.01) {
        noStroke();
        fill(...artFarbe(art), 255 * f[a]);
        rect(q.x + (i % RASTER) * g, q.y + Math.floor(i / RASTER) * g, g, g);
        if (f[a] >= 0.1) {
          schreibe(zahl(f[a] * 100, 0), q.x + ((i % RASTER) + 0.5) * g, q.y + (Math.floor(i / RASTER) + 0.5) * g, 11.5, f[a] > 0.55 ? [255, 255, 255] : FARBE.text, { mono: true, h: CENTER });
        }
      }
    });
    rasterLinien(q, RASTER);
  });
  schreibe("Zahl im Feld: So sicher ist sich das Netz in Prozent. Leere Felder hält es für Hintergrund.", 1088, 488, 14.5, FARBE.grau, { h: CENTER });

  panel(P_FERG);
  reglerText("Schwelle", prozent(fSchwelle, 0), 624, 600, 1056);
  const soll = szene.ding.length;
  schreibe(alle ? `${treffer.length} gefunden, ${soll} auf dem Band` : "Feld für Feld …", 624, 672, 20, alle && treffer.length === soll ? FARBE.gruen : FARBE.akzent, { titel: true, fett: true });
  const zuViel = treffer.length > soll;
  // gehören zu einem Treffer zwei Dinge? Dann liegen beide Mitten in oder neben seinen Feldern
  const zusammen = treffer.length < soll && treffer.some((t) => szene.ding.filter((o) => {
    const [x, y, w, h] = dingRahmen(o);
    return o.art === t.art && t.felder.some((f) => Math.abs(((f % RASTER) + 0.5) * FELD - x - w / 2) < FELD && Math.abs((Math.floor(f / RASTER) + 0.5) * FELD - y - h / 2) < FELD);
  }).length > 1);
  schreibeAbsatz(!alle
    ? "Das Netz antwortet in Wirklichkeit für alle Felder auf einmal. Hier siehst du sie nacheinander."
    : treffer.length === soll
      ? "Passt. Schieb nun zwei gleiche Dinge dicht zusammen oder drück „Eng beieinander“."
      : zuViel
        ? "Zu viele: Ein Ding hat Felder an zwei Stellen aufleuchten lassen. Höhere Schwelle hilft."
        : zusammen
          ? "Zwei gleiche Dinge liegen in Nachbarfeldern und wurden zu einem Treffer verschmolzen. Das ist die Schwäche von FOMO. Unter „10 · YOLO“ steht dieselbe Szene, schau dort nach."
          : "Zu wenige: Bei einem Ding ist sich das Netz nicht sicher genug. Niedrigere Schwelle probieren.", 624, 696, 432, 16, FARBE.text);

  panel(P_FTEXT);
  const punkte = [
    "Das Netz aus Thema 6 endet bei 12 × 12 Feldern. Jedes Feld steht für 8 × 8 Pixel.",
    "Jedes Feld wählt: Krake, Palette, Dose oder Hintergrund.",
    "Benachbarte Felder derselben Art gelten als ein Ding. Seine Mitte ist der Treffer.",
    "Größe und Rand kennt FOMO nicht. Dafür ist es sehr schnell und braucht wenig Speicher.",
  ];
  let y = 588;
  punkte.forEach((t, i) => {
    schreibe(String(i + 1), 1120, y + 10, 16, FARBE.akzent, { mono: true, fett: true });
    y = schreibeAbsatz(t, 1146, y, 408, 15.5, FARBE.text) + 12;
  });
  schreibe("FOMO: Faster Objects, More Objects, von Edge Impulse", 1120, 862, 13.5, FARBE.grau);
}
