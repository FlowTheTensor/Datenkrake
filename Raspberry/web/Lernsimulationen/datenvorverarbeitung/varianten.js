// =============================================================================
//  varianten.js – Video 6: aus einem Trainingsbild viele machen (Augmentation)
// =============================================================================
const P_AGROSS = { x: 24, y: 84, w: 520, h: 540, titel: "Ein beschriftetes Trainingsbild" };
const P_AVIELE = { x: 560, y: 84, w: 1016, h: 540, titel: "Zehn neue Trainingsbilder" };
const P_AREGLER = { x: 24, y: 640, w: 780, h: 244, titel: "Wie stark darf verändert werden?" };
const P_ATEXT = { x: 820, y: 640, w: 756, h: 244, titel: "Wozu das gut ist" };
const A_ANZAHL = 10;
const A_BASIS = 0.74; // so groß steht die Krake im Ausgangsbild
// Rahmen um die Krake im Ausgangsbild (0 bis 1)
const A_RAHMEN = [0.08, 0.04, 0.95, 0.925];

let aDrehen = 15; // Grad
let aZoom = 20; // Prozent
let aLicht = 30;
let aSpiegeln = true;
let aWurf = 1; // Startwert der Zufallszahlen
let aWahl = 0;
let aGezeigt = A_ANZAHL;
let aT = 1; // Verwandlung des gewählten Bilds
const aSpeicher = {};

// Die Zufallszahlen bleiben beim Verstellen der Regler gleich, nur ihre Größe ändert sich
function aVariante(i) {
  const rnd = zufallsGenerator(aWurf * 100 + i);
  const z = Array.from({ length: 6 }, () => rnd() * 2 - 1);
  return {
    winkel: z[0] * aDrehen,
    zoom: 1 + (z[1] * aZoom) / 100,
    licht: 1 + (z[2] * aLicht) / 100,
    dx: z[3] * 0.08,
    dy: z[4] * 0.08,
    spiegel: aSpiegeln && z[5] > 0,
  };
}

function aTeil(v, t) {
  return { winkel: v.winkel * t, zoom: 1 + (v.zoom - 1) * t, licht: 1 + (v.licht - 1) * t, dx: v.dx * t, dy: v.dy * t, spiegel: v.spiegel ? 1 - 2 * t : 1 };
}

function aZeichneBild(c, x, y, g, v) {
  c.save();
  c.beginPath();
  c.rect(x, y, g, g);
  c.clip();
  c.fillStyle = "#fff";
  c.fillRect(x, y, g, g);
  c.save();
  c.imageSmoothingQuality = "high";
  c.translate(x + g * (0.5 + v.dx), y + g * (0.5 + v.dy));
  c.rotate((v.winkel * Math.PI) / 180);
  c.scale(A_BASIS * v.zoom * v.spiegel, A_BASIS * v.zoom);
  c.drawImage(KRAKE_GROSS, -g / 2, -g / 2, g, g);
  c.restore();
  // dunkler: malnehmen, heller: aufhellen
  const h = Math.round(255 * Math.min(1, Math.abs(v.licht < 1 ? v.licht : v.licht - 1)));
  c.globalCompositeOperation = v.licht < 1 ? "multiply" : "screen";
  c.fillStyle = `rgb(${h},${h},${h})`;
  c.fillRect(x, y, g, g);
  c.restore();
}

// Ecken des Rahmens mitbewegen und einen geraden Rahmen darum legen
function aRahmen(v) {
  const [x0, y0, x1, y1] = A_RAHMEN;
  const w = (v.winkel * Math.PI) / 180;
  const ecken = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => {
    const px = (x - 0.5) * A_BASIS * v.zoom * v.spiegel;
    const py = (y - 0.5) * A_BASIS * v.zoom;
    return [0.5 + v.dx + px * Math.cos(w) - py * Math.sin(w), 0.5 + v.dy + px * Math.sin(w) + py * Math.cos(w)];
  });
  const xs = ecken.map((e) => begrenzen(e[0], 0, 1));
  const ys = ecken.map((e) => begrenzen(e[1], 0, 1));
  return { ecken, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

function aFest() {
  laeuft = false;
  aGezeigt = A_ANZAHL;
  aT = 1;
}

function aWuerfeln() {
  aWurf++;
  THEMA_VARIANTEN.spiel();
  laeuft = true;
}

const THEMA_VARIANTEN = {
  start() {
    aDrehen = 15;
    aZoom = 20;
    aLicht = 30;
    aSpiegeln = true;
    aWurf = 1;
    aWahl = 0;
    aFest();
  },
  spiel() {
    aGezeigt = 0;
    aWahl = 0;
    aT = 0;
    return true;
  },
  logik(dt) {
    aT = Math.min(1, aT + dt / 1.1);
    if (aT >= 1) {
      aGezeigt = aWahl + 1;
      if (aWahl >= A_ANZAHL - 1) {
        aFest();
      } else {
        aWahl++;
        aT = 0;
      }
    }
  },
  schritt() {
    aFest();
    aWahl = (aWahl + 1) % A_ANZAHL;
  },
  greifen(mx, my) {
    for (let i = 0; i < A_ANZAHL; i++) {
      if (innen(aPlatz(i), mx, my)) {
        aFest();
        aWahl = i;
      }
    }
    return null;
  },
  zeichne: zeichneVarianten,
};

function aPlatz(i) {
  return { x: 584 + (i % 5) * 196, y: 136 + Math.floor(i / 5) * 238, w: 184, h: 184 };
}

function zeichneVarianten() {
  panel(P_AGROSS);
  const c = drawingContext;
  const voll = aVariante(aWahl);
  const v = aTeil(voll, weich(aT));
  const q = { x: 74, y: 136, w: 420, h: 420 };
  aZeichneBild(c, q.x, q.y, q.w, v);
  const b = aRahmen(v);
  noFill();
  stroke(...FARBE.linie);
  strokeWeight(1);
  rect(q.x, q.y, q.w, q.h);
  ausschnitt(q.x, q.y, q.w, q.h);
  linienzug(b.ecken.map(([x, y]) => [q.x + x * q.w, q.y + y * q.h]), FARBE.senf, 2, 1, true);
  ausschnittEnde();
  rahmenUm(q.x + b.x * q.w, q.y + b.y * q.h, b.w * q.w, b.h * q.h, FARBE.blau);
  schreibe(`Bild ${aWahl + 1}: ${zahl(v.winkel, 0)}° gedreht, Größe ${zahl(v.zoom * 100, 0)} %, Licht ${zahl(v.licht * 100, 0)} %${voll.spiegel ? ", gespiegelt" : ""}`, 284, 578, 14, FARBE.text, { h: CENTER, fett: true });
  schreibe("gelb: gedrehter Rahmen, blau: neuer gerader Rahmen", 284, 602, 13.5, FARBE.grau, { h: CENTER });

  panel(P_AVIELE);
  for (let i = 0; i < A_ANZAHL; i++) {
    const p = aPlatz(i);
    if (i < aGezeigt) {
      const w = aTeil(aVariante(i), 1);
      aZeichneBild(c, p.x, p.y, p.w, w);
      const r = aRahmen(w);
      noFill();
      stroke(...FARBE.blau);
      strokeWeight(2);
      rect(p.x + r.x * p.w, p.y + r.y * p.h, r.w * p.w, r.h * p.h);
    } else {
      feld(p);
    }
    noFill();
    stroke(...(i === aWahl ? FARBE.senf : FARBE.linie));
    strokeWeight(i === aWahl ? 4 : 1);
    rect(p.x, p.y, p.w, p.h);
    schreibe(`Bild ${i + 1} · Krake`, p.x + p.w / 2, p.y + p.h + 18, 13.5, i < aGezeigt ? FARBE.text : FARBE.blass, { h: CENTER });
  }

  panel(P_AREGLER);
  reglerText("Drehung", `bis ± ${aDrehen}°`, 48, 700, 390);
  reglerText("Größe", `bis ± ${aZoom} %`, 48, 776, 390);
  reglerText("Helligkeit", `bis ± ${aLicht} %`, 436, 700, 778);
  schreibeAbsatz(aDrehen > 45
    ? "Eine Krake auf dem Kopf? Nur sinnvoll, wenn das an der Anlage wirklich vorkommt."
    : aLicht > 60
      ? "Manche Bilder sind jetzt fast schwarz oder weiß. Daraus lernt das Netz nichts Gutes."
      : "Nur so weit verändern, wie es an der Anlage wirklich vorkommt.", 48, 838, 730, 15, FARBE.akzent);

  panel(P_ATEXT);
  schreibeAbsatz("Mit nur wenigen Bildern merkt sich ein Netz die Bilder statt der Krake. Zufällige Veränderungen zeigen ihm: Schräg, klein oder dunkel, es bleibt eine Krake.", 844, 692, 708, 16, FARBE.text);
  schreibeAbsatz("Die Beschriftung muss mitwandern. Deshalb wird der Rahmen jedes Mal neu berechnet. Nach dem Drehen ist er oft etwas zu groß.", 844, 766, 708, 16, FARBE.text);
  schreibe("Nur für Trainingsbilder! Testbilder und das Kamerabild im Betrieb bleiben unverändert.", 844, 844, 15, FARBE.akzent, { fett: true });
}
