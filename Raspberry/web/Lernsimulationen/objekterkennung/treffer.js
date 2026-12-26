// =============================================================================
//  treffer.js – Thema 11: Überlappung, Fehlalarme und Tempo
// =============================================================================
const P_TIOU = { x: 24, y: 84, w: 500, h: 800, titel: "Sitzt der Rahmen? (IoU)" };
const P_TTEST = { x: 540, y: 84, w: 520, h: 800, titel: "Prüfung mit neuen Bildern" };
const P_TTEMPO = { x: 1076, y: 84, w: 500, h: 800, titel: "Schnell genug für das Band?" };
const R_TBILD = { x: 74, y: 134, w: 400, h: 400 };
const R_TKURVE = { x: 610, y: 446, w: 426, h: 190 };
const T_ANZAHL = 60;

let tRahmen = [34, 20, 44, 46]; // Vorschlag in Pixeln, 96er-Raster
let tVerfahren = "yolo";
let tStoerung = 60; // Prozent: dunkler, verwischt, verrauscht
let tSchwelle = 0.5;
let tBand = 10; // cm je Sekunde
let tModell = 1;
let tListe = []; // Antworten des Netzes auf die Testbilder
const tSpeicher = {};

// gemessen auf einem Arduino UNO Q mit Kamera, Quelle siehe README
const T_MODELLE = [
  { name: "FOMO", ein: "160 × 160", bilder: 10, text: "Hier bremst die Kamera, nicht das Netz." },
  { name: "YOLO-Pro Nano", ein: "320 × 320", bilder: 7.6, text: "Rahmen mit Größe, und trotzdem flott." },
  { name: "YOLO-Pro Small", ein: "320 × 320", bilder: 3.3, text: "Dreimal so viele Gewichte, halb so schnell." },
  { name: "YOLOX-Nano", ein: "416 × 416", bilder: 1.7, text: "Schon auf dem UNO Q installiert, kennt 80 Alltagsdinge." },
];

const T_KRAKE = { art: "krake", x: 46, y: 74, g: 56 };

// Kamerabild schlechter machen, jedes Bild unterschiedlich stark
function tVerschlechtern(b, nr) {
  const rnd = zufallsGenerator(nr + 1);
  const s = (tStoerung / 100) * (0.3 + 1.4 * rnd());
  const weite = Math.round(12 * s); // Bewegungsunschärfe in Pixeln
  const d = new Float32Array(b.d.length);
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      for (let k = 0; k < 3; k++) {
        let summe = 0;
        for (let i = 0; i <= weite; i++) {
          summe += b.d[(y * b.w + Math.min(b.w - 1, x + i)) * 3 + k];
        }
        d[(y * b.w + x) * 3 + k] = begrenzen((summe / (weite + 1)) * (1 - 0.5 * s) + gaussZahl(rnd) * 20 * s, 0, 255);
      }
    }
  }
  return { w: b.w, h: b.h, d };
}

// je Bild ein Testbild rechnen, damit die Anzeige nicht stehen bleibt
function tWeiterRechnen() {
  if (tListe.length < T_ANZAHL) {
    const sz = zufallsSzene(500000 + tListe.length);
    const b = tVerschlechtern(szeneEingabe(szeneZeichnen(sz)), tListe.length);
    const r = netzRechnen(b);
    tListe.push({ l: alsLeinwand(b), soll: sz.ding.filter((o) => o.art !== "klotz"), yolo: yoloVorschlaege(r).filter((v) => v.p > 0.04), fomo: fomoRaster(r) });
  }
}

// Treffer, Fehlalarme und Übersehene bei dieser Schwelle
function tZaehle(schwelle) {
  let gut = 0;
  let falsch = 0;
  let fehlt = 0;
  for (const t of tListe) {
    const offen = t.soll.slice();
    const funde = tVerfahren === "yolo" ? doppelteWeg(t.yolo.filter((v) => v.p >= schwelle), 0.45).behalten : fomoTreffer(t.fomo, schwelle);
    for (const f of funde) {
      let best = -1;
      let wert = 0;
      offen.forEach((o, i) => {
        if (o.art !== f.art) {
          return;
        }
        const b = dingRahmen(o);
        // YOLO: Rahmen muss zur Hälfte passen. FOMO: Punkt muss im Ding liegen.
        const w = tVerfahren === "yolo" ? ueberlappung(b, f.r) : f.x >= b[0] && f.x <= b[0] + b[2] && f.y >= b[1] - 4 && f.y <= b[1] + b[3] + 4 ? 1 : 0;
        if (w >= 0.5 && w > wert) {
          best = i;
          wert = w;
        }
      });
      if (best >= 0) {
        offen.splice(best, 1);
        gut++;
      } else {
        falsch++;
      }
    }
    fehlt += offen.length;
  }
  return { gut, falsch, fehlt, genau: gut + falsch > 0 ? gut / (gut + falsch) : 1, gefunden: gut + fehlt > 0 ? gut / (gut + fehlt) : 0 };
}

function tKurve() {
  return merke(tSpeicher, tVerfahren, `${tStoerung}/${tListe.length}`, () => Array.from({ length: 19 }, (_, i) => ({ s: 0.05 + i * 0.05, ...tZaehle(0.05 + i * 0.05) })));
}

const THEMA_TREFFER = {
  start() {
    tRahmen = [34, 20, 44, 46];
    tVerfahren = "yolo";
    if (tStoerung !== 60) {
      tStoerung = 60;
      tListe = [];
    }
    tSchwelle = 0.5;
    tBand = 10;
    tModell = 1;
  },
  // Schwelle einmal von ganz niedrig nach ganz hoch
  spiel() {
    tSchwelle = 0.05;
    return true;
  },
  logik(dt) {
    tSchwelle = Math.min(0.95, tSchwelle + dt / 9);
    if (tSchwelle >= 0.95) {
      laeuft = false;
    }
  },
  schritt() {
    laeuft = false;
    tSchwelle = tSchwelle >= 0.95 ? 0.05 : Math.round((tSchwelle + 0.05) * 20) / 20;
  },
  greifen(mx, my) {
    for (let i = 0; i < T_MODELLE.length; i++) {
      if (innen({ x: 1092, y: 128 + i * 66, w: 468, h: 60 }, mx, my)) {
        tModell = i;
        return null;
      }
    }
    if (innen(R_TKURVE, mx, my)) {
      laeuft = false;
      return "schwelle";
    }
    if (!innen(R_TBILD, mx, my)) {
      return null;
    }
    const x = ((mx - R_TBILD.x) / R_TBILD.w) * NETZ_N;
    const y = ((my - R_TBILD.y) / R_TBILD.h) * NETZ_N;
    const [a, b, w, h] = tRahmen;
    if (Math.hypot(x - a - w, y - b - h) < 6) {
      return { ecke: true, dx: a + w - x, dy: b + h - y };
    }
    return x >= a && x <= a + w && y >= b && y <= b + h ? { dx: a - x, dy: b - y } : null;
  },
  ziehen(mx, my) {
    if (zieht === "schwelle") {
      tSchwelle = begrenzen(Math.round(((mx - R_TKURVE.x) / R_TKURVE.w) * 100) / 100, 0.05, 0.95);
      return;
    }
    const x = ((mx - R_TBILD.x) / R_TBILD.w) * NETZ_N + zieht.dx;
    const y = ((my - R_TBILD.y) / R_TBILD.h) * NETZ_N + zieht.dy;
    if (zieht.ecke) {
      tRahmen[2] = begrenzen(x - tRahmen[0], 8, NETZ_N - tRahmen[0]);
      tRahmen[3] = begrenzen(y - tRahmen[1], 8, NETZ_N - tRahmen[1]);
    } else {
      tRahmen[0] = begrenzen(x, 0, NETZ_N - tRahmen[2]);
      tRahmen[1] = begrenzen(y, 0, NETZ_N - tRahmen[3]);
    }
  },
  zeichne: zeichneTreffer,
};

function zeichneTreffer() {
  tWeiterRechnen();
  panel(P_TIOU);
  const r = R_TBILD;
  zeigeBild(merke(tSpeicher, "krake", 1, () => szeneZeichnen({ ding: [T_KRAKE], licht: 0.95, wand: 205, band: 72 })), r);
  const soll = dingRahmen(T_KRAKE);
  const f = r.w / NETZ_N;
  const x0 = Math.max(soll[0], tRahmen[0]);
  const y0 = Math.max(soll[1], tRahmen[1]);
  const x1 = Math.min(soll[0] + soll[2], tRahmen[0] + tRahmen[2]);
  const y1 = Math.min(soll[1] + soll[3], tRahmen[1] + tRahmen[3]);
  if (x1 > x0 && y1 > y0) {
    noStroke();
    fill(...FARBE.gruen, 90);
    rect(r.x + x0 * f, r.y + y0 * f, (x1 - x0) * f, (y1 - y0) * f);
  }
  rahmenIn(r, soll, FARBE.gruen, 4);
  rahmenIn(r, tRahmen, FARBE.akzent, 4);
  punkt(r.x + (tRahmen[0] + tRahmen[2]) * f, r.y + (tRahmen[1] + tRahmen[3]) * f, 18, FARBE.akzent);
  const iou = ueberlappung(soll, tRahmen);
  const schnitt = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  const zusammen = soll[2] * soll[3] + tRahmen[2] * tRahmen[3] - schnitt;
  schreibe("grün: richtig beschriftet", 74, 556, 14, FARBE.gruen, { fett: true });
  schreibe("rot: Vorschlag, verschieben", 474, 556, 14, FARBE.akzent, { fett: true, h: RIGHT });
  schreibe("gemeinsame Fläche", 74, 600, 15.5, FARBE.text);
  schreibe(zahl(schnitt, 0), 474, 600, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Fläche beider zusammen", 74, 630, 15.5, FARBE.text);
  schreibe(zahl(zusammen, 0), 474, 630, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("IoU = geteilt", 74, 672, 18, FARBE.text, { fett: true });
  schreibe(prozent(iou, 0), 474, 672, 26, iou >= 0.5 ? FARBE.gruen : FARBE.akzent, { mono: true, fett: true, h: RIGHT });
  schreibeAbsatz(iou >= 0.9
    ? "Fast deckungsgleich, besser wird es selten."
    : iou >= 0.5
      ? "Gilt als Treffer. Üblich ist die Grenze 50 %, für genaues Greifen verlangt man mehr."
      : "Zählt nicht als Treffer, obwohl der Rahmen die Krake berührt.", 74, 706, 400, 16, FARBE.text);
  schreibeAbsatz("IoU heißt Intersection over Union, Schnittfläche durch Gesamtfläche. Am roten Punkt lässt sich die Größe ändern.", 74, 800, 400, 14.5, FARBE.grau);

  panel(P_TTEST);
  const fertig = tListe.length >= T_ANZAHL;
  const z = tZaehle(tSchwelle);
  reglerText("Kamerabild schlechter machen", prozent(tStoerung / 100, 0), 564, 190, 924);
  reglerText("Schwelle", prozent(tSchwelle, 0), 564, 246, 924);
  // Beispiel aus der Prüfung; solange noch gerechnet wird, das neueste
  zeigeBild(tListe[fertig ? 9 : tListe.length - 1].l, { x: 940, y: 180, w: 96, h: 96 }, true);
  const kacheln = [["Treffer", z.gut, FARBE.gruen], ["Fehlalarme", z.falsch, FARBE.akzent], ["übersehen", z.fehlt, FARBE.senf]];
  kacheln.forEach(([n, w, c], i) => {
    noStroke();
    fill(...FARBE.papier);
    rect(564 + i * 160, 298, 152, 68, 8);
    schreibe(String(w), 640 + i * 160, 322, 26, c, { mono: true, fett: true, h: CENTER });
    schreibe(n, 640 + i * 160, 350, 14, FARBE.text, { h: CENTER });
  });
  schreibe(fertig ? `${T_ANZAHL} neue Szenen mit ${z.gut + z.fehlt} Dingen, die das Netz nie gesehen hat` : `Netz rechnet: ${tListe.length} von ${T_ANZAHL} Bildern`, 800, 386, 14, FARBE.grau, { h: CENTER });
  const q = R_TKURVE;
  const e = ebene(q, [0, 1], [0, 1.03]);
  schreibe("Genauigkeit", 610, 418, 14.5, FARBE.blau, { fett: true });
  schreibe(prozent(z.genau, 0), 716, 418, 16, FARBE.blau, { mono: true, fett: true });
  schreibe("Trefferquote", 860, 418, 14.5, FARBE.gruen, { fett: true });
  schreibe(prozent(z.gefunden, 0), 1036, 418, 16, FARBE.gruen, { mono: true, fett: true, h: RIGHT });
  feld(q);
  for (const v of [0, 0.5, 1]) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(q.x, e.zu(0, v)[1], q.x + q.w, e.zu(0, v)[1]);
    schreibe(prozent(v, 0), q.x - 6, e.zu(0, v)[1], 12.5, FARBE.grau, { h: RIGHT });
  }
  const kurve = tKurve();
  linienzug(kurve.map((k) => e.zu(k.s, k.genau)), FARBE.blau, 3.5);
  linienzug(kurve.map((k) => e.zu(k.s, k.gefunden)), FARBE.gruen, 3.5);
  stroke(...FARBE.senf);
  strokeWeight(3.5);
  line(e.zu(tSchwelle, 0)[0], q.y - 8, e.zu(tSchwelle, 0)[0], q.y + q.h);
  schreibe("Schwelle von 0 bis 100 %, gelbe Linie ziehen", q.x + q.w / 2, q.y + q.h + 18, 13.5, FARBE.text, { h: CENTER, fett: true });
  schreibeAbsatz("Genauigkeit: Wie viele Meldungen stimmen? Trefferquote: Wie viele Dinge wurden gefunden?", 564, 676, 472, 15, FARBE.text);
  schreibeAbsatz(tStoerung < 25
    ? "Gute Bilder, leichte Aufgabe: Das Netz macht kaum Fehler, egal wo die Schwelle steht. Mach die Bilder schlechter."
    : tSchwelle < 0.25
    ? "Niedrige Schwelle: Fast alles wird gefunden, aber es gibt viele Fehlalarme."
    : tSchwelle > 0.75
      ? "Hohe Schwelle: Was gemeldet wird, stimmt. Dafür wird einiges übersehen."
      : "Irgendwo dazwischen liegt der beste Kompromiss. Wo genau, hängt davon ab, was teurer ist: ein Fehlalarm oder ein übersehenes Teil.", 564, 734, 472, 16, FARBE.text, 4);
  schreibe(tVerfahren === "yolo" ? "Treffer heißt: Art stimmt und IoU mindestens 50 %" : "Treffer heißt: Art stimmt und der Punkt liegt im Ding", 564, 856, 13.5, FARBE.grau);

  panel(P_TTEMPO);
  T_MODELLE.forEach((m, i) => {
    const y = 128 + i * 66;
    const an = i === tModell;
    stroke(...(an ? FARBE.senf : FARBE.linie));
    strokeWeight(an ? 3 : 1);
    fill(...FARBE.papier);
    rect(1092, y, 468, 60, 8);
    schreibe(m.name, 1106, y + 20, 15.5, FARBE.text, { fett: true });
    schreibe(m.ein, 1106, y + 42, 13, FARBE.grau, { mono: true });
    noStroke();
    fill(...FARBE.blau, an ? 255 : 130);
    rect(1240, y + 18, 19 * m.bilder, 24, 4);
    schreibe(`${zahl(m.bilder, 1)}`, 1240 + 19 * m.bilder + 10, y + 30, 16, FARBE.text, { mono: true, fett: true });
  });
  schreibe("Bilder pro Sekunde, gemessen auf dem Arduino UNO Q", 1326, 410, 13.5, FARBE.text, { h: CENTER, fett: true });
  const m = T_MODELLE[tModell];
  schreibe(m.text, 1326, 432, 13.5, FARBE.grau, { h: CENTER });
  reglerText("Tempo des Bands", `${tBand} cm/s`, 1100, 474, 1552);
  // Palette zu den Zeitpunkten der Bilder
  const weg = tBand / m.bilder;
  const s = { x: 1100, y: 548, w: 452, h: 96 };
  feld(s);
  const cm = s.w / 60;
  ausschnitt(s.x, s.y, s.w, s.h);
  const c = drawingContext;
  noStroke();
  fill(75, 79, 84);
  rect(s.x, s.y + 66, s.w, 30);
  const bilder = [];
  for (let p = 2; p < 60; p += weg) {
    bilder.push(p);
  }
  const palette = (p) => {
    c.save();
    c.translate(s.x + p * cm, s.y + 66);
    zeichneDing(c, { art: "palette", x: 0, y: 0, g: 40 });
    c.restore();
  };
  palette(bilder.filter((p) => p <= 15).pop());
  palette(bilder.filter((p) => p <= 45).pop());
  for (const [lx, n, f] of [[15, "A", FARBE.akzent], [45, "B", FARBE.senf]]) {
    // irgendwo zwischen diesen beiden Bildern wurde die Linie überquert
    const vor = bilder.filter((p) => p <= lx).pop();
    noStroke();
    fill(...f, 60);
    rect(s.x + vor * cm, s.y, weg * cm, 66);
    stroke(...f);
    strokeWeight(3);
    line(s.x + lx * cm, s.y, s.x + lx * cm, s.y + s.h);
    schreibe(n, s.x + lx * cm + 12, s.y + 12, 15, f, { fett: true, h: CENTER });
  }
  noStroke();
  fill(...FARBE.blau);
  for (const p of bilder) {
    circle(s.x + p * cm, s.y + 36, 7);
  }
  ausschnittEnde();
  schreibe("Punkte: Mitte der Palette je Bild, farbig: ungenauer Bereich", 1326, 662, 13.5, FARBE.grau, { h: CENTER });
  schreibe("Weg zwischen zwei Bildern", 1100, 698, 15.5, FARBE.text);
  schreibe(`${zahl(weg, 1)} cm`, 1552, 698, 18, FARBE.text, { mono: true, fett: true, h: RIGHT });
  schreibe("Zeit zwischen zwei Bildern", 1100, 728, 15.5, FARBE.text);
  schreibe(`${zahl(1 / m.bilder, 2)} s`, 1552, 728, 18, weg > 5 ? FARBE.akzent : FARBE.gruen, { mono: true, fett: true, h: RIGHT });
  schreibeAbsatz(`Wann die Palette die Linie A oder B wirklich überquert, weiß man nur auf ein Bild genau. Die gestoppte Durchlaufzeit kann also bis zu ${zahl(1 / m.bilder, 2)} s daneben liegen. Schneller rechnen macht genauer.`, 1100, 752, 452, 15.5, FARBE.text);
  schreibe("Messwerte: M. Rovai, 2026, siehe README", 1100, 862, 13, FARBE.grau);
}
