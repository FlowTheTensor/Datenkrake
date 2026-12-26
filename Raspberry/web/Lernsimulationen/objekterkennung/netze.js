// =============================================================================
//  netze.js – Thema 8: bekannte CNNs und ihre Ideen
// =============================================================================
const P_BDIAGRAMM = { x: 24, y: 84, w: 760, h: 500, titel: "Treffer gegen Rechenarbeit" };
const P_BNETZ = { x: 800, y: 84, w: 776, h: 500, titel: "Aufbau und neue Idee" };
const P_BKARTE = { x: 24, y: 600, w: 560, h: 284, titel: "Was ist eine Karte?" };
const P_BSPAR = { x: 600, y: 600, w: 976, h: 284, titel: "Der Trick von MobileNet: ein Filter in zwei Teilen" };
const R_BDIAGRAMM = { x: 96, y: 140, w: 660, h: 368 };

// Werte für ImageNet mit 1000 Arten aus torchvision: Millionen Gewichte,
// Milliarden Rechenschritte je Bild, Trefferquote in Prozent. LeNet: nur Ziffern.
// bloecke: [Auflösung, Kanäle] grob entlang des Netzes
const NETZE = [
  { id: "lenet", name: "LeNet-5", jahr: 1998, gewichte: 0.06, arbeit: 0.0004, quote: null, bloecke: [[32, 1], [14, 6], [5, 16]],
    idee: "Kernel, Pooling, Kernel, Pooling", text: "Las handgeschriebene Ziffern auf Schecks. Der Aufbau aus Thema 3 bis 5 stammt im Grunde von hier. Farbfotos mit 1000 Arten waren damals noch nicht möglich." },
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
const bSpeicher = {};

const THEMA_NETZE = {
  start() {
    szeneStart();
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
    marke("LeNet-5 fehlt hier, es kannte nur Ziffern", r.x + r.w * 0.62, 440, FARBE.akzent, CENTER);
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

  panel(P_BKARTE);
  zeichneKarte(wahl);
  panel(P_BSPAR);
  zeichneSparen();
}

// ein Filter, eine Karte: echte Karten aus der ersten Schicht des kleinen Netzes
function zeichneKarte(wahl) {
  const { l, r } = szeneNetz();
  const karten = merke(bSpeicher, "karten", szeneSchluessel(), () => [1, 6, 7].map((f) => {
    const k = r.karten[0];
    let hoch = 0.01;
    for (let i = f; i < k.d.length; i += k.k) {
      hoch = Math.max(hoch, k.d[i]);
    }
    return kartenLeinwand(k.d, k.n, k.k, f, hoch);
  }));
  zeigeBild(l, { x: 48, y: 676, w: 84, h: 84 }, true);
  schreibe("Bild", 90, 654, 13.5, FARBE.text, { fett: true, h: CENTER });
  pfeil(138, 718, 172, 718, FARBE.neutral, 3, 10);
  const farben = [FARBE.blau, FARBE.senf, FARBE.gruen];
  karten.forEach((k, i) => {
    const x = 180 + i * 130;
    noStroke();
    fill(...farben[i], 60);
    rect(x, 641, 118, 26, 13);
    schreibe(`Filter ${i + 1}`, x + 59, 654, 13.5, FARBE.text, { fett: true, h: CENTER });
    const r2 = { x: x + 17, y: 676, w: 84, h: 84 };
    zeigeBild(k, r2, true);
    noFill();
    stroke(...farben[i]);
    strokeWeight(3);
    rect(r2.x, r2.y, 84, 84, 2);
    schreibe(`Karte ${i + 1}`, x + 59, 774, 13.5, FARBE.text, { fett: true, h: CENTER });
  });
  const zahlen = wahl.bloecke[1];
  const ende = schreibeAbsatz("Eine Karte ist das Ergebnisbild eines Filters. Sie zeigt, wo im Bild sein Muster vorkommt. Viele Filter ergeben also viele Karten.", 48, 788, 512, 15, FARBE.text);
  schreibe(`${wahl.name}: ${zahlen[1]} Karten mit ${zahlen[0]} × ${zahlen[0]} Feldern heißt ${zahlen[1]} Filter.`, 48, ende + 16, 14.5, FARBE.akzent, { fett: true });
}

function zeichneSparen() {
  const m = bKanaele;
  const normal = 9 * m * m;
  const teil1 = 9 * m;
  const teil2 = m * m;
  schreibe("Karten hinein und hinaus", 624, 660, 14.5, FARBE.text, { fett: true });
  schreibe(String(m), 864, 660, 16, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe(`${zahl(normal / (teil1 + teil2), 1)}-mal weniger`, 624, 744, 22, FARBE.gruen, { titel: true, fett: true });
  schreibeAbsatz("Malnehmen für ein Feld der neuen Karten. Erst damit läuft Bilderkennung auf dem Handy und dem Arduino UNO Q flott.", 624, 762, 240, 14.5, FARBE.text);

  const breite = 380;
  schreibe("Normal: jeder Filter schaut auf alle Karten", 900, 660, 15, FARBE.text, { fett: true });
  noStroke();
  fill(...FARBE.akzent);
  rect(900, 676, breite, 30, 5);
  schreibe(`3 × 3 × ${m} × ${m}`, 900, 724, 14, FARBE.grau, { mono: true });
  schreibe(tausender(normal), 900 + breite, 724, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Zerlegt: je Karte ein Filter, dann mischen", 900, 768, 15, FARBE.text, { fett: true });
  noStroke();
  fill(...FARBE.flaeche2);
  rect(900, 784, breite, 30, 5);
  const b1 = (teil1 / normal) * breite;
  fill(...FARBE.senf);
  rect(900, 784, Math.max(2, b1), 30, 3);
  fill(...FARBE.gruen);
  rect(900 + b1, 784, (teil2 / normal) * breite, 30, 3);
  schreibe(`3 × 3 × ${m} + ${m} × ${m}`, 900, 832, 14, FARBE.grau, { mono: true });
  schreibe(tausender(teil1 + teil2), 900 + breite, 832, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });

  // Skizze: Stapel Karten, je Karte ein Filter, dann eine Säule quer durch
  const farben = [FARBE.blau, FARBE.senf, FARBE.gruen, FARBE.akzent];
  const stapel = (x, farbe, i) => {
    stroke(...FARBE.flaeche);
    strokeWeight(1.5);
    fill(...farbe);
    rect(x + i * 9, 724 - i * 8, 62, 62, 3);
  };
  farben.forEach((f, i) => stapel(1316, [...FARBE.neutral, 180], 3 - i));
  farben.forEach((f, i) => {
    stroke(...f);
    strokeWeight(3);
    noFill();
    rect(1316 + (3 - i) * 9 + 5, 724 - (3 - i) * 8 + 38, 18, 18, 2);
  });
  schreibe("je Karte ein Filter", 1360, 812, 13, FARBE.text, { h: CENTER });
  pfeil(1412, 744, 1444, 744, FARBE.senf, 4, 12);
  farben.forEach((f, i) => stapel(1456, [...farben[3 - i], 190], 3 - i));
  stroke(...FARBE.text);
  strokeWeight(3);
  line(1480, 770, 1516, 742);
  schreibe("1 × 1 mischt sie", 1500, 812, 13, FARBE.text, { h: CENTER });
}
