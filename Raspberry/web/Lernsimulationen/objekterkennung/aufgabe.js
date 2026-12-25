// =============================================================================
//  aufgabe.js – Thema 1: vier Arten von Antworten auf dasselbe Bild
// =============================================================================
const P_WBILD = { x: 24, y: 84, w: 560, h: 560, titel: "Kamerabild" };
const P_WTEIL = { x: 24, y: 660, w: 560, h: 224, titel: "Band bestücken" };
const R_WBILD = { x: 52, y: 130, w: 502, h: 502 };
const W_KARTEN = [
  { titel: "Klassifizieren", frage: "Was ist drauf?", form: "3 Zahlen, eine je Art" },
  { titel: "Punkte finden", frage: "Was ist wo?", form: "je Treffer Art, x, y" },
  { titel: "Rahmen finden", frage: "Was ist wo und wie groß?", form: "je Treffer Art, x, y, Breite, Höhe" },
  { titel: "Umreißen", frage: "Welche Pixel gehören dazu?", form: "eine Antwort je Pixel" },
];

let wZeigt = 4; // so viele Antworten sind aufgedeckt
let wT = 0;
const wSpeicher = {};

// Maske je Ding: das Ding allein auf leerem Grund zeichnen
function wMaske() {
  return merke(wSpeicher, "maske", szeneSchluessel(), () => {
    const n = NETZ_N * 2;
    const alle = neueLeinwand(n, n);
    const c = alle.getContext("2d");
    c.fillStyle = "#22252a";
    c.fillRect(0, 0, n, n);
    const einzeln = neueLeinwand(n, n);
    const e = einzeln.getContext("2d");
    szene.ding.slice().sort((a, b) => a.y - b.y).forEach((o) => {
      e.globalCompositeOperation = "source-over";
      e.clearRect(0, 0, n, n);
      e.save();
      e.scale(2, 2);
      zeichneDing(e, o);
      e.restore();
      e.globalCompositeOperation = "source-in";
      e.fillStyle = rgb(artFarbe(o.art));
      e.fillRect(0, 0, n, n);
      c.drawImage(einzeln, 0, 0);
    });
    return alle;
  });
}

const THEMA_AUFGABE = {
  start() {
    szeneStart();
    wZeigt = 4;
  },
  spiel() {
    wZeigt = 0;
    wT = 0.6;
    return true;
  },
  logik(dt) {
    wT += dt;
    if (wT > 1.8) {
      wT = 0;
      wZeigt++;
      if (wZeigt >= 4) {
        laeuft = false;
      }
    }
  },
  schritt() {
    laeuft = false;
    wZeigt = wZeigt >= 4 ? 1 : wZeigt + 1;
  },
  greifen: (mx, my) => greifeDing(R_WBILD, mx, my),
  ziehen: schiebeDing,
  zeichne: zeichneAufgabe,
};

function mehrzahl(art, n) {
  return n === 1 ? ART_NAME[art] : { krake: "Kraken", palette: "Paletten", dose: "Dosen" }[art];
}

function zeichneAufgabe() {
  panel(P_WBILD);
  zeigeSzene(R_WBILD);
  if (szene.ding[dingNr]) {
    gestrichelt(true);
    rahmenIn(R_WBILD, dingRahmen(szene.ding[dingNr]), FARBE.neutral, 1.5);
    gestrichelt(false);
  }
  panel(P_WTEIL);
  zeichneBestuecken(660);

  W_KARTEN.forEach((k, i) => {
    const p = { x: 600 + (i % 2) * 496, y: 84 + Math.floor(i / 2) * 408, w: 480, h: 392, titel: `${i + 1}  ${k.titel}: ${k.frage}` };
    panel(p);
    const r = { x: p.x + 20, y: p.y + 48, w: 268, h: 268 };
    const tx = p.x + 304;
    if (i >= wZeigt) {
      feld(r);
      schreibe("?", r.x + r.w / 2, r.y + r.h / 2, 60, FARBE.linie, { titel: true, fett: true, h: CENTER });
      return;
    }
    if (i === 3) {
      zeigeBild(wMaske(), r);
    } else {
      zeigeSzene(r);
    }
    const groesste = szene.ding.slice().sort((a, b) => dingRahmen(b)[2] * dingRahmen(b)[3] - dingRahmen(a)[2] * dingRahmen(a)[3])[0];
    let text;
    if (szene.ding.length === 0) {
      text = "Leeres Band, also gibt es nichts zu melden. Ein reiner Klassifizierer müsste „nichts“ eigens gelernt haben.";
    } else if (i === 0) {
      schreibe(ART_NAME[groesste.art], tx, p.y + 66, 22, artFarbe(groesste.art), { titel: true, fett: true });
      text = szene.ding.length === 1
        ? "Eine Antwort für das ganze Bild. Wo das Ding steht, bleibt offen."
        : "Nur eine Antwort für das ganze Bild. Die anderen Dinge fallen unter den Tisch.";
    } else if (i === 1) {
      for (const o of szene.ding) {
        const [x, y, w, h] = dingRahmen(o);
        punkt(r.x + ((x + w / 2) / NETZ_N) * r.w, r.y + ((y + h / 2) / NETZ_N) * r.h, 18, artFarbe(o.art));
      }
      text = "Zählen und Ort bestimmen, das reicht oft schon. So arbeitet FOMO. Wie groß etwas ist, erfährt man nicht.";
    } else if (i === 2) {
      for (const o of szene.ding) {
        rahmenIn(r, dingRahmen(o), artFarbe(o.art), 3);
      }
      text = "Mit Größe und Rand. So arbeitet YOLO. Vor dem Training muss jemand in vielen Bildern Rahmen ziehen.";
    } else {
      text = "Am genauesten, zum Beispiel für einen Greifer. Beschriften und Rechnen kosten am meisten.";
    }
    schreibeAbsatz(text, tx, p.y + (i === 0 && szene.ding.length ? 90 : 52), 164, 15, FARBE.text);
    schreibe(`Ausgabe: ${k.form}`, p.x + 20, p.y + 340, 14.5, FARBE.text, { fett: true });
    const liste = ARTEN.map((a) => [a, szene.ding.filter((o) => o.art === a).length]).filter(([, n]) => n > 0).map(([a, n]) => `${n} ${mehrzahl(a, n)}`);
    schreibe(i === 0 || !liste.length ? "Musterlösung, ohne Netz" : `Musterlösung: ${liste.join(", ")}`, p.x + 20, p.y + 366, 13.5, FARBE.grau);
  });
}

// Beschriftung für die Knöpfe aus ui.js (dort in jedem Thema mit Szene gleich)
function zeichneBestuecken(y) {
  const o = szene.ding[dingNr];
  schreibe(o ? `Größe: ${ART_NAME[o.art]}` : "Größe", 48, y + 162, 14.5, FARBE.text, { fett: true });
  if (hinweisAktiv()) {
    schreibe(hinweis.text, 48, y + 200, 13.5, FARBE.akzent, { fett: true });
  } else {
    schreibe("Dinge im Bild mit der Maus verschieben", 48, y + 200, 13.5, FARBE.grau);
  }
}
