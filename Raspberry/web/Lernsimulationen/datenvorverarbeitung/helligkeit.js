// =============================================================================
//  helligkeit.js – Video 2: Histogramm, Kontrast und Schwelle
// =============================================================================
const P_HKAMERA = { x: 24, y: 84, w: 506, h: 800, titel: "Kamerabild" };
const P_HKORREKT = { x: 547, y: 84, w: 506, h: 800, titel: "Auf den ganzen Bereich gestreckt" };
const P_HMASKE = { x: 1070, y: 84, w: 506, h: 800, titel: "Krake oder Hintergrund?" };
const H_BILD = 370;

let hLicht = 45; // Prozent
let hT = 0; // 0 wie aufgenommen, 1 voll gestreckt
let hSchwelle = 140;
const hSpeicher = {};

// zuletzt berechnetes Ergebnis merken, neu nur bei anderem Schlüssel
function merke(speicher, name, schluessel, rechne) {
  if (!speicher[name] || speicher[name].schluessel !== schluessel) {
    speicher[name] = { schluessel, wert: rechne() };
  }
  return speicher[name].wert;
}

function hKamera() {
  return merke(hSpeicher, "kamera", hLicht, () => {
    const b = bildUmrechnen(KRAKE, (v) => (v * hLicht) / 100);
    const z = histogramm(b);
    // dunkelster und hellster Wert, je 1 % Ausreißer bleiben außen vor
    const grenze = b.w * b.h * 0.01;
    let lo = 0;
    let hi = 255;
    for (let s = z[0]; s < grenze; s += z[++lo]) {}
    for (let s = z[255]; s < grenze; s += z[--hi]) {}
    return { b, z, lo, hi: Math.max(hi, lo + 1), l: alsLeinwand(b) };
  });
}

function hKorrigiert() {
  const k = hKamera();
  const t = weich(hT);
  return merke(hSpeicher, "korrekt", `${hLicht}/${t}`, () => {
    const lo = k.lo * t;
    const hi = 255 + (k.hi - 255) * t;
    const b = bildUmrechnen(k.b, (v) => ((v - lo) / (hi - lo)) * 255);
    return { b, z: histogramm(b), l: alsLeinwand(b) };
  });
}

function hMaske() {
  const k = hKorrigiert();
  return merke(hSpeicher, "maske", `${hLicht}/${hT}/${hSchwelle}`, () => {
    let n = 0;
    const l = alsLeinwand(k.b, (r, g, b) => {
      const krake = grauWert(r, g, b) < hSchwelle;
      n += krake ? 1 : 0;
      return krake ? [200, 30, 58] : [243, 238, 230];
    });
    return { l, anteil: n / (k.b.w * k.b.h) };
  });
}

const THEMA_HELLIGKEIT = {
  start() {
    hLicht = 45;
    hT = 0;
    hSchwelle = 140;
  },
  spiel() {
    if (hT >= 1) {
      hT = 0;
    }
    return true;
  },
  logik(dt) {
    hT = Math.min(1, hT + dt / 2.5);
    if (hT >= 1) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    hT = hT >= 1 ? 0 : 1;
  },
  greifen(mx, my) {
    return innen({ x: 1110, y: 520, w: 426, h: 130 }, mx, my) ? "schwelle" : null;
  },
  ziehen(mx) {
    hSchwelle = begrenzen(Math.round(((mx - 1110) / 426) * 255), 5, 250);
  },
  zeichne: zeichneHelligkeit,
};

function zeichneHistogramm(z, x, schwelle) {
  const r = { x, y: 530, w: 426, h: 120 };
  feld(r);
  const c = drawingContext;
  // Wurzel, sonst ist neben dem weißen Hintergrund nichts zu sehen
  const hoch = Math.sqrt(Math.max(...z));
  const bw = r.w / 256;
  c.save();
  for (let i = 0; i < 256; i++) {
    const h = (Math.sqrt(z[i]) / hoch) * (r.h - 6);
    c.fillStyle = rgb(schwelle !== undefined && i < schwelle ? FARBE.akzent : FARBE.grau);
    c.fillRect(r.x + i * bw, r.y + r.h - h, bw + 0.3, h);
  }
  c.restore();
  schreibe("0 schwarz", r.x, r.y + r.h + 15, 13, FARBE.grau);
  schreibe("Helligkeit", r.x + r.w / 2, r.y + r.h + 15, 13.5, FARBE.text, { h: CENTER, fett: true });
  schreibe("255 weiß", r.x + r.w, r.y + r.h + 15, 13, FARBE.grau, { h: RIGHT });
  return r;
}

function zeichneHelligkeit() {
  const kam = hKamera();
  const kor = hKorrigiert();
  const mas = hMaske();
  [[P_HKAMERA, kam], [P_HKORREKT, kor], [P_HMASKE, mas]].forEach(([p, q], i) => {
    panel(p);
    zeigeBild(q.l, { x: p.x + (p.w - H_BILD) / 2, y: 130, w: H_BILD, h: H_BILD }, i === 2);
  });

  const r1 = zeichneHistogramm(kam.z, 64);
  stroke(...FARBE.senf);
  strokeWeight(2.5);
  for (const v of [kam.lo, kam.hi]) {
    const x = r1.x + (v / 255) * r1.w;
    line(x, r1.y - 8, x, r1.y + r1.h);
  }
  reglerText("Beleuchtung", `${hLicht} %`, 64, 706, 490);
  schreibe(`Benutzt werden nur die Werte ${kam.lo} bis ${kam.hi}.`, 64, 776, 15.5, FARBE.text, { fett: true });
  schreibeAbsatz(hLicht > 105
    ? "Zu viel Licht: Alles über 255 wird abgeschnitten. Diese Einzelheiten sind weg, auch Nachrechnen holt sie nicht zurück."
    : "Das Histogramm zählt, wie viele Pixel wie hell sind. Ist es in der Halle dunkel, drängt sich alles links.", 64, 800, 426, 15.5, FARBE.text);

  zeichneHistogramm(kor.z, 587);
  schreibe("neu = (alt − dunkelster) / (hellster − dunkelster) · 255", 800, 706, 13.5, FARBE.text, { h: CENTER, mono: true });
  schreibeAbsatz(hT < 1
    ? "„Strecken“ zieht das Histogramm auf die ganze Breite. Der dunkelste Wert wird 0, der hellste 255."
    : hLicht < 90
      ? "Wieder gut zu sehen. Im Histogramm sind jetzt Lücken: Im dunklen Bild gab es weniger Helligkeitsstufen, Strecken erfindet keine neuen dazu."
      : "Hier gab es wenig zu strecken, das Bild hat den Bereich schon fast ausgenutzt.", 587, 790, 426, 15.5, FARBE.text);

  const r3 = zeichneHistogramm(kor.z, 1110, hSchwelle);
  const sx = r3.x + (hSchwelle / 255) * r3.w;
  stroke(...FARBE.senf);
  strokeWeight(3.5);
  line(sx, r3.y - 10, sx, r3.y + r3.h);
  reglerText("Schwelle", String(hSchwelle), 1110, 706, 1536);
  schreibe(`${prozent(mas.anteil, 0)} der Pixel gelten als Krake`, 1110, 776, 15.5, FARBE.text, { fett: true });
  schreibeAbsatz(mas.anteil > 0.9
    ? "Alles ist dunkler als die Schwelle, also gilt sogar der Hintergrund als Krake. Eine feste Schwelle versagt, sobald sich das Licht ändert."
    : mas.anteil < 0.12
      ? "Von der Krake bleibt kaum etwas übrig. Die Schwelle liegt zu tief."
      : "Dunkler als die Schwelle: Krake. Das klappt nur vor hellem Hintergrund und bei passendem Licht. Welches Ding es ist, weiß man damit noch nicht.", 1110, 800, 426, 15.5, FARBE.text);
}
