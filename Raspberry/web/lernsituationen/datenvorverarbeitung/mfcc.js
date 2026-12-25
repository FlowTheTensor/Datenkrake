// =============================================================================
//  mfcc.js – Thema 5: die Mel-Kurve aus Wellenmustern nachbauen
// =============================================================================
const P_CKURVE = { x: 24, y: 84, w: 1000, h: 450, titel: "Die Mel-Kurve nachbauen" };
const P_CZAHLEN = { x: 24, y: 550, w: 1000, h: 334, titel: "Von jedem Muster so viel" };
const P_CMUSTER = { x: 1040, y: 84, w: 536, h: 450, titel: "Die ersten 13 Muster" };
const P_CTEXT = { x: 1040, y: 550, w: 536, h: 334, titel: "Wie viele Muster?" };
const R_CKURVE = { x: 84, y: 200, w: 916, h: 268 };
const R_CZAHLEN = { x: 84, y: 620, w: 916, h: 202 };
const C_BAENDER = 40;
const C_BENUTZT = 13;

let cAnzahl = 4; // so viele Muster sind schon dabei
let cT = 1; // Einblenden des letzten Musters
const cSpeicher = {};

function cDaten(id) {
  if (!cSpeicher[id]) {
    const kurve = mittelUndStreuung(mfeBild(KLAENGE[id], C_BAENDER)).slice(0, C_BAENDER);
    cSpeicher[id] = { kurve, zahlen: dct(kurve, C_BAENDER) };
  }
  return cSpeicher[id];
}

const THEMA_MFCC = {
  start() {
    cAnzahl = 4;
    cT = 1;
  },
  spiel() {
    if (cAnzahl >= C_BENUTZT) {
      cAnzahl = 1;
      cT = 0;
    }
    return true;
  },
  logik(dt) {
    cT += dt / 1.2;
    if (cT >= 1) {
      if (cAnzahl >= C_BENUTZT) {
        cT = 1;
        laeuft = false;
      } else {
        cAnzahl++;
        cT = 0;
      }
    }
  },
  schritt() {
    laeuft = false;
    cT = 1;
    cAnzahl = cAnzahl >= C_BAENDER ? 1 : cAnzahl + 1;
  },
  greifen() {
    return null;
  },
  zeichne: zeichneMfcc,
};

function zeichneMfcc() {
  const d = cDaten(klang);
  const farbe = klangFarbe(klang);
  const teil = weich(Math.min(1, cT));
  const benutzt = d.zahlen.slice(0, cAnzahl);
  benutzt[cAnzahl - 1] *= teil;
  const nachbau = dctZurueck(benutzt, C_BAENDER);

  panel(P_CKURVE);
  const r = R_CKURVE;
  const e = ebene(r, [0.5, 40.5], [-60, 25]);
  feld(r);
  for (const v of [-60, -40, -20, 0, 20]) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(r.x, e.zu(0, v)[1], r.x + r.w, e.zu(0, v)[1]);
    schreibe(zahl(v, 0), r.x - 8, e.zu(0, v)[1], 13, FARBE.grau, { h: RIGHT });
  }
  ausschnitt(r.x, r.y, r.w, r.h);
  linienzug(d.kurve.map((v, i) => e.zu(i + 1, v)), farbe, 3, 0.75);
  d.kurve.forEach((v, i) => {
    punkt(...e.zu(i + 1, v), 9, farbe);
  });
  linienzug(nachbau.map((v, i) => e.zu(i + 1, v)), FARBE.gruen, 4.5, 1);
  ausschnittEnde();
  achsenText("Band in dB", r, 44);
  achsenUnten(r, [1, 10, 20, 30, 40], (v) => e.zu(v, 0)[0], ["1", "10", "20", "30", "40"], "Mel-Band", 38);
  stroke(...farbe);
  strokeWeight(3);
  line(84, 182, 108, 182);
  schreibe("Mel-Kurve, 40 Werte", 118, 182, 14.5, FARBE.text);
  stroke(...FARBE.gruen);
  strokeWeight(4.5);
  line(300, 182, 324, 182);
  schreibe(`Nachbau aus ${cAnzahl} ${cAnzahl === 1 ? "Muster" : "Mustern"}`, 334, 182, 14.5, FARBE.text);

  panel(P_CZAHLEN);
  const q = R_CZAHLEN;
  feld(q);
  const grenze = Math.max(...d.zahlen.slice(1).map(Math.abs)) * 1.15;
  const bw = q.w / C_BAENDER;
  const mitte = q.y + q.h / 2;
  noStroke();
  fill(...FARBE.gruen, 24);
  rect(q.x, q.y, bw * C_BENUTZT, q.h);
  stroke(...FARBE.neutral);
  strokeWeight(1);
  line(q.x, mitte, q.x + q.w, mitte);
  for (let k = 1; k < C_BAENDER; k++) {
    const an = k < cAnzahl;
    const h = (d.zahlen[k] / grenze) * (q.h / 2) * (k === cAnzahl - 1 ? teil : 1);
    noStroke();
    fill(...(k === cAnzahl - 1 ? FARBE.senf : an ? FARBE.gruen : FARBE.neutral), an ? 255 : 80);
    rect(q.x + k * bw + bw * 0.15, Math.min(mitte, mitte - h), bw * 0.7, Math.max(1, Math.abs(h)), 2);
  }
  for (let k = 0; k < C_BAENDER; k += 1) {
    if (k <= 12 || k % 5 === 0) {
      schreibe(String(k), q.x + (k + 0.5) * bw, q.y + q.h + 14, 13, FARBE.grau, { h: CENTER });
    }
  }
  schreibe("Nummer des Musters", q.x + q.w / 2, q.y + q.h + 36, 14, FARBE.text, { h: CENTER, fett: true });
  schreibe("Diese 13 Zahlen heißen MFCC", q.x, q.y - 15, 13.5, FARBE.gruen, { fett: true });
  schreibe(`Muster 0 gibt nur die Höhe an, hier ${zahl(d.zahlen[0], 0)}. Es passt nicht ins Bild.`, q.x + q.w, q.y - 15, 13.5, FARBE.grau, { h: RIGHT });

  panel(P_CMUSTER);
  for (let k = 0; k < C_BENUTZT; k++) {
    const z = { x: 1058 + (k % 4) * 127, y: 130 + Math.floor(k / 4) * 98, w: 119, h: 90 };
    const an = k < cAnzahl;
    const aktiv = k === cAnzahl - 1;
    stroke(...(aktiv ? FARBE.senf : FARBE.linie));
    strokeWeight(aktiv ? 3 : 1);
    fill(...FARBE.papier);
    rect(z.x, z.y, z.w, z.h, 6);
    const p = Array.from({ length: 60 }, (_, i) => [z.x + 8 + (i / 59) * (z.w - 16), z.y + 36 - 18 * Math.cos((Math.PI * k * i) / 59)]);
    linienzug(p, aktiv ? FARBE.senf : an ? FARBE.gruen : FARBE.neutral, 2.5, an ? 1 : 0.6);
    schreibe(String(k), z.x + 8, z.y + z.h - 14, 13, FARBE.grau, { fett: true });
    schreibe(`mal ${zahl(d.zahlen[k], 1)}`, z.x + z.w - 7, z.y + z.h - 14, 13, an ? FARBE.text : FARBE.blass, { h: RIGHT, mono: true });
  }
  schreibeAbsatz("Jedes Muster ist eine Kosinuswelle, das nächste schwingt eine halbe Welle öfter. Die Zahl sagt, wie kräftig es mitmacht. Negativ heißt auf den Kopf gestellt.", 1192, 432, 364, 14.5, FARBE.text);

  panel(P_CTEXT);
  schreibe("Muster", 1062, 612, 14.5, FARBE.text, { fett: true });
  schreibe(String(cAnzahl), 1552, 612, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  const fehler = mittelwert(nachbau.map((v, i) => Math.abs(v - d.kurve[i])));
  noStroke();
  fill(...FARBE.papier);
  rect(1062, 640, 492, 60, 8);
  schreibe("Nachbau liegt im Schnitt daneben um", 1080, 670, 15, FARBE.text);
  schreibe(`${zahl(fehler, 1)} dB`, 1538, 670, 21, FARBE.gruen, { mono: true, fett: true, h: RIGHT });
  const t = cAnzahl <= 2
    ? "Nur Höhe und Gefälle. Man erkennt, ob das Geräusch eher tief oder hoch klingt, mehr nicht."
    : cAnzahl < C_BENUTZT
      ? "Die groben Hügel erscheinen zuerst. Jedes weitere Muster bringt feinere Einzelheiten."
      : cAnzahl === C_BENUTZT
        ? "13 statt 40 Zahlen: Die grobe Form ist da, einzelne Töne werden zu breiten Hügeln. Je Muster zählen Mittelwert und Schwankung über alle Fenster, das ergibt 26 Merkmale."
        : cAnzahl < C_BAENDER
          ? "Weitere Muster machen die einzelnen Motortöne wieder spitz. Für den groben Klang braucht man sie nicht, sie verlängern nur die Liste der Zahlen."
          : "Mit allen 40 Mustern ist die Kurve genau wieder da. Gespart ist dann aber nichts.";
  schreibeAbsatz(t, 1062, 722, 492, 16, FARBE.text);
  schreibe("Bekannt wurden MFCC durch die Spracherkennung.", 1062, 860, 13.5, FARBE.grau);
}
