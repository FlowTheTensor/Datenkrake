// =============================================================================
//  netze.js – Thema 5: bekannte CNNs und ihre Ideen
// =============================================================================
const P_BDIAGRAMM = { x: 24, y: 84, w: 760, h: 500, titel: "Treffer gegen Rechenarbeit" };
const P_BNETZ = { x: 800, y: 84, w: 776, h: 500, titel: "Aufbau und neue Idee" };
const P_BSPAR = { x: 24, y: 600, w: 1552, h: 284, titel: "Der Trick von MobileNet: ein Filter in zwei Teilen" };
const R_BDIAGRAMM = { x: 96, y: 140, w: 660, h: 368 };

// Werte für ImageNet mit 1000 Arten aus torchvision: Millionen Gewichte,
// Milliarden Rechenschritte je Bild, Trefferquote in Prozent. LeNet: nur Ziffern.
// bloecke: [Auflösung, Kanäle] grob entlang des Netzes
const NETZE = [
  { id: "lenet", name: "LeNet-5", jahr: 1998, gewichte: 0.06, arbeit: 0.0004, quote: null, bloecke: [[32, 1], [14, 6], [5, 16]],
    idee: "Kernel, Pooling, Kernel, Pooling", text: "Las handgeschriebene Ziffern auf Schecks. Der Aufbau aus Thema 2 und 3 stammt im Grunde von hier. Farbfotos mit 1000 Arten waren damals noch nicht möglich." },
  { id: "alexnet", name: "AlexNet", jahr: 2012, gewichte: 61.1, arbeit: 0.71, quote: 56.5, bloecke: [[224, 3], [55, 64], [27, 192], [13, 384], [13, 256]],
    idee: "Groß, mit ReLU, auf Grafikkarten", text: "Gewann 2012 den ImageNet-Wettbewerb mit großem Abstand. Danach wechselte fast die ganze Bilderkennung zu CNNs." },
  { id: "vgg", name: "VGG-16", jahr: 2014, gewichte: 138.4, arbeit: 15.5, quote: 71.6, bloecke: [[224, 3], [224, 64], [112, 128], [56, 256], [28, 512], [14, 512]],
    idee: "Nur kleine 3 × 3-Filter, dafür viele Schichten", text: "Zwei 3 × 3-Filter hintereinander überblicken so viel wie einer mit 5 × 5, brauchen aber 18 statt 25 Gewichte. Trotzdem ist das Netz riesig." },
  { id: "resnet", name: "ResNet-50", jahr: 2015, gewichte: 25.6, arbeit: 4.1, quote: 76.1, bloecke: [[224, 3], [56, 256], [28, 512], [14, 1024], [7, 2048]],
    idee: "Abkürzungen um die Schichten herum", text: "Sehr tiefe Netze ließen sich kaum noch trainieren. Mit der Abkürzung muss jede Schicht nur noch lernen, was sie am Ergebnis verbessert." },
  { id: "mobilenet", name: "MobileNetV2", jahr: 2018, gewichte: 3.5, arbeit: 0.3, quote: 71.9, bloecke: [[224, 3], [112, 16], [56, 24], [28, 32], [14, 96], [7, 320]],
    idee: "Filter in zwei Teile zerlegen", text: "So gut wie VGG-16 bei einem Fünfzigstel der Rechenarbeit. Deshalb steckt eine stark verkleinerte Form davon in FOMO." },
  { id: "efficientnet", name: "EfficientNet-B0", jahr: 2019, gewichte: 5.3, arbeit: 0.39, quote: 77.7, bloecke: [[224, 3], [112, 16], [56, 24], [28, 40], [14, 112], [7, 320]],
    idee: "Tiefe, Breite und Bildgröße gemeinsam abstimmen", text: "Den Aufbau hat ein Suchprogramm mitgestaltet. Nutzt dieselben zerlegten Filter wie MobileNet und holt noch mehr heraus." },
];

let bWahl = 4;
let bZeigt = NETZE.length;
let bT = 0;
let bKanaele = 64;

const THEMA_NETZE = {
  start() {
    bWahl = 4;
    bZeigt = NETZE.length;
    bKanaele = 64;
  },
  spiel() {
    bWahl = 0;
    bZeigt = 1;
    bT = 0;
    return true;
  },
  logik(dt) {
    bT += dt;
    if (bT > 3) {
      bT = 0;
      if (bWahl >= NETZE.length - 1) {
        laeuft = false;
      } else {
        bWahl++;
        bZeigt = bWahl + 1;
      }
    }
  },
  schritt() {
    laeuft = false;
    bZeigt = NETZE.length;
    bWahl = (bWahl + 1) % NETZE.length;
  },
  greifen(mx, my) {
    NETZE.forEach((n, i) => {
      if (n.quote !== null && i < bZeigt) {
        const [x, y] = bOrt(n);
        if (Math.hypot(mx - x, my - y) < Math.max(18, bRadius(n))) {
          laeuft = false;
          bWahl = i;
        }
      }
    });
    return null;
  },
  zeichne: zeichneNetze,
};

function bOrt(n) {
  const e = ebene(R_BDIAGRAMM, [Math.log10(0.15), Math.log10(30)], [50, 82]);
  return e.zu(Math.log10(n.arbeit), n.quote);
}

function bRadius(n) {
  return 4 + Math.sqrt(n.gewichte) * 3.4;
}

function zeichneNetze() {
  const wahl = NETZE[bWahl];
  panel(P_BDIAGRAMM);
  const r = R_BDIAGRAMM;
  feld(r);
  for (const q of [50, 60, 70, 80]) {
    const y = r.y + r.h - ((q - 50) / 32) * r.h;
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(r.x, y, r.x + r.w, y);
    schreibe(`${q} %`, r.x - 8, y, 13, FARBE.grau, { h: RIGHT });
  }
  for (const [a, t] of [[0.2, "0,2"], [0.5, "0,5"], [1, "1"], [2, "2"], [5, "5"], [10, "10"], [20, "20"]]) {
    const x = r.x + ((Math.log10(a) - Math.log10(0.15)) / (Math.log10(30) - Math.log10(0.15))) * r.w;
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(x, r.y, x, r.y + r.h);
    schreibe(t, x, r.y + r.h + 15, 13, FARBE.grau, { h: CENTER });
  }
  schreibe("Milliarden Rechenschritte je Bild", r.x + r.w / 2, r.y + r.h + 38, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText("richtig erkannt", r, 54);
  ausschnitt(r.x, r.y, r.w, r.h);
  NETZE.forEach((n, i) => {
    if (n.quote === null || i >= bZeigt) {
      return;
    }
    const [x, y] = bOrt(n);
    stroke(...(i === bWahl ? FARBE.senf : FARBE.flaeche));
    strokeWeight(i === bWahl ? 4 : 1.5);
    fill(...FARBE.blau, i === bWahl ? 200 : 110);
    circle(x, y, 2 * bRadius(n));
  });
  ausschnittEnde();
  NETZE.forEach((n, i) => {
    if (n.quote === null || i >= bZeigt) {
      return;
    }
    const [x, y] = bOrt(n);
    const unten = n.id === "mobilenet";
    schreibe(n.name, x, y + (unten ? 1 : -1) * (bRadius(n) + 13), 14, FARBE.text, { h: n.id === "vgg" ? RIGHT : CENTER, fett: i === bWahl });
  });
  schreibe("Kreisfläche: Anzahl der Gewichte", r.x + r.w - 12, r.y + r.h - 16, 13, FARBE.grau, { h: RIGHT });
  if (bWahl === 0) {
    marke("LeNet-5 fehlt hier, es kannte nur Ziffern", r.x + r.w / 2, r.y + 20, FARBE.akzent, CENTER);
  }

  panel(P_BNETZ);
  schreibe(`${wahl.name}, ${wahl.jahr}`, 824, 188, 22, FARBE.text, { titel: true, fett: true });
  schreibe(wahl.idee, 824, 218, 16, FARBE.akzent, { fett: true });
  schreibeAbsatz(wahl.text, 824, 236, 728, 16, FARBE.text);
  // Aufbau: Höhe wie Auflösung, Breite wie Anzahl der Karten
  const n = wahl.bloecke.length;
  const schritt = Math.min(130, 700 / n);
  const x0 = 1188 - ((n - 1) * schritt) / 2;
  wahl.bloecke.forEach(([a, k], i) => {
    const h = 14 + 104 * Math.sqrt(a / 224);
    const w = 8 + 5 * Math.log2(k);
    const cx = x0 + i * schritt;
    if (i > 0) {
      pfeil(cx - schritt / 2 - 10, 388, cx - schritt / 2 + 14, 388, FARBE.neutral, 2.5, 9);
    }
    if (wahl.id === "resnet" && i > 0) {
      // Abkürzung über den Block hinweg
      noFill();
      stroke(...FARBE.senf);
      strokeWeight(3);
      arc(cx, 388 - h / 2 + 2, w + 36, 52, PI, TWO_PI);
    }
    noStroke();
    fill(...(i === 0 ? FARBE.neutral : FARBE.blau));
    rect(cx - w / 2, 388 - h / 2, w, h, 3);
    schreibe(`${a} × ${a}`, cx, 470, 13, FARBE.text, { mono: true, h: CENTER });
    schreibe(i === 0 ? "Bild" : `${k} Karten`, cx, 490, 13, FARBE.grau, { h: CENTER });
  });
  const werte = [
    ["Gewichte", wahl.gewichte < 1 ? "60 000" : `${zahl(wahl.gewichte, 1)} Mio.`],
    ["Rechenschritte", wahl.arbeit < 0.01 ? "0,4 Mio." : wahl.arbeit < 1 ? `${zahl(wahl.arbeit * 1000, 0)} Mio.` : `${zahl(wahl.arbeit, 1)} Mrd.`],
    ["richtig erkannt", wahl.quote === null ? "andere Aufgabe" : `${zahl(wahl.quote, 1)} %`],
  ];
  werte.forEach(([t, w], i) => {
    schreibe(t, 824 + i * 250, 530, 13.5, FARBE.grau);
    schreibe(w, 824 + i * 250, 556, 18, FARBE.text, { mono: true, fett: true });
  });

  panel(P_BSPAR);
  zeichneSparen();
}

function zeichneSparen() {
  const m = bKanaele;
  const normal = 9 * m * m;
  const teil1 = 9 * m;
  const teil2 = m * m;
  schreibe("Karten vorn und hinten", 48, 664, 14.5, FARBE.text, { fett: true });
  schreibe(String(m), 340, 664, 16, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibeAbsatz("So viele Malnehmen fallen für ein einziges Feld der neuen Karten an.", 48, 736, 292, 15, FARBE.text);
  schreibe(`${zahl(normal / (teil1 + teil2), 1)}-mal weniger`, 48, 806, 22, FARBE.gruen, { titel: true, fett: true });
  schreibe("Arbeit bei fast gleichem Ergebnis", 48, 834, 14, FARBE.grau);

  const breite = 620;
  schreibe("Normaler Filter: jeder schaut auf alle Karten zugleich", 400, 664, 15.5, FARBE.text, { fett: true });
  noStroke();
  fill(...FARBE.akzent);
  rect(400, 680, breite, 34, 5);
  schreibe(`3 × 3 × ${m} × ${m}`, 400, 734, 14.5, FARBE.grau, { mono: true });
  schreibe(tausender(normal), 400 + breite, 734, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Zerlegt: erst je Karte ein 3 × 3-Filter, dann mit 1 × 1 mischen", 400, 778, 15.5, FARBE.text, { fett: true });
  noStroke();
  fill(...FARBE.flaeche2);
  rect(400, 794, breite, 34, 5);
  const b1 = (teil1 / normal) * breite;
  const b2 = (teil2 / normal) * breite;
  fill(...FARBE.senf);
  rect(400, 794, Math.max(2, b1), 34, 3);
  fill(...FARBE.gruen);
  rect(400 + b1, 794, b2, 34, 3);
  schreibe(`3 × 3 × ${m}  +  ${m} × ${m}`, 400, 848, 14.5, FARBE.grau, { mono: true });
  schreibe(tausender(teil1 + teil2), 400 + breite, 848, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });

  // Skizze: Stapel Karten, je Karte ein Filter, dann eine Säule quer durch
  const stapel = (x, y, farbe, i) => {
    stroke(...FARBE.flaeche);
    strokeWeight(1.5);
    fill(...farbe);
    rect(x + i * 10, y - i * 8, 70, 70, 3);
  };
  const farben = [FARBE.blau, FARBE.senf, FARBE.gruen, FARBE.akzent];
  farben.forEach((_, i) => stapel(1080, 750, [...FARBE.neutral, 180], 3 - i));
  farben.forEach((f, i) => {
    stroke(...f);
    strokeWeight(3);
    noFill();
    rect(1080 + (3 - i) * 10 + 6, 750 - (3 - i) * 8 + 44, 20, 20, 2);
  });
  schreibe("je Karte ein Filter", 1130, 846, 13.5, FARBE.text, { h: CENTER });
  pfeil(1200, 770, 1244, 770, FARBE.senf, 4, 13);
  farben.forEach((f, i) => stapel(1264, 750, [...farben[3 - i], 190], 3 - i));
  stroke(...FARBE.text);
  strokeWeight(3);
  line(1290, 800, 1330, 768);
  schreibe("1 × 1 mischt sie", 1314, 846, 13.5, FARBE.text, { h: CENTER });
  schreibeAbsatz("Genau das macht Bilderkennung auf dem Handy und auf dem Arduino UNO Q erst flott.", 1404, 706, 152, 15, FARBE.text);
}
