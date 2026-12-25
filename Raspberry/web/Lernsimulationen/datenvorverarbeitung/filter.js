// =============================================================================
//  filter.js – Video 4: Störungen glätten, ohne die Kanten zu verlieren
// =============================================================================
const P_RSTOER = { x: 24, y: 84, w: 506, h: 470, titel: "Kamerabild mit Störung" };
const P_RGLATT = { x: 547, y: 84, w: 506, h: 470, titel: "Nach dem Filter" };
const P_RKANTE = { x: 1070, y: 84, w: 506, h: 470, titel: "Kanten im gefilterten Bild" };
const P_RWAHL = { x: 24, y: 570, w: 1029, h: 314, titel: "Störung und Filter" };
const P_RFEHLER = { x: 1070, y: 570, w: 506, h: 314, titel: "Abweichung vom ungestörten Bild" };

const STOERUNG = {
  rauschen: "Rauschen",
  punkte: "Störpixel",
};
const FILTER = {
  keiner: { name: "Keiner", text: "Ohne Filter findet die Kantensuche überall Kanten, auch dort, wo nur Störungen sind." },
  mittel: { name: "Mittelwert", text: "Alle Nachbarn zählen gleich viel. Das Rauschen wird schwächer, das Bild aber schnell matschig." },
  gauss: { name: "Gauß", text: "Nahe Nachbarn zählen mehr als entfernte. Kanten bleiben besser erhalten als beim Mittelwert." },
  median: { name: "Median", text: "Die Nachbarn werden sortiert, der mittlere gewinnt. Einzelne Ausreißer fallen dadurch ganz heraus. Das ist kein Kernel, denn hier wird sortiert statt malgenommen." },
};

let rArt = "rauschen";
let rStaerke = 40;
let rFilter = "gauss";
let rGroesse = 5;
let rZeit = 0;
let rBilder = {}; // Ergebnis je Filter, gilt für rSchluessel
let rSchluessel = "";
const rSpeicher = {};

// sauberes Bild mit etwas weniger Kontrast, damit das Rauschen nicht bei 0 und 255 abgeschnitten wird
function rSauber() {
  return merke(rSpeicher, "sauber", 1, () => bildUmrechnen(KRAKE, (v) => 35 + v * 0.7));
}

function rGestoert() {
  return merke(rSpeicher, "ein", `${rArt}/${rStaerke}`, () => {
    const rnd = zufallsGenerator(7);
    const d = new Float32Array(rSauber().d);
    if (rArt === "rauschen") {
      for (let i = 0; i < d.length; i++) {
        d[i] = begrenzen(Math.round(d[i] + gaussZahl(rnd) * rStaerke / 2), 0, 255);
      }
    } else {
      for (let i = 0; i < d.length; i += 3) {
        if (rnd() < rStaerke / 400) {
          d[i] = d[i + 1] = d[i + 2] = rnd() < 0.5 ? 0 : 255;
        }
      }
    }
    const b = { w: KRAKE.w, h: KRAKE.h, d };
    return { b, l: alsLeinwand(b) };
  });
}

function rErgebnis(id) {
  const schluessel = `${rArt}/${rStaerke}/${rGroesse}`;
  if (schluessel !== rSchluessel) {
    rBilder = {};
    rSchluessel = schluessel;
  }
  if (!rBilder[id]) {
    const e = rGestoert().b;
    const b = id === "mittel" ? falten(e, mittelKernel(rGroesse), rGroesse)
      : id === "gauss" ? falten(e, gaussKernel(rGroesse), rGroesse)
        : id === "median" ? median(e, rGroesse) : e;
    rBilder[id] = { b, l: alsLeinwand(b), kante: alsLeinwand(kantenBild(b)), fehler: mittlererFehler(b, rSauber()) };
  }
  return rBilder[id];
}

const THEMA_FILTER = {
  start() {
    rArt = "rauschen";
    rStaerke = 40;
    rFilter = "gauss";
    rGroesse = 5;
  },
  // Filter größer werden lassen
  spiel() {
    if (rFilter === "keiner") {
      rFilter = "gauss";
    }
    rGroesse = 3;
    rZeit = 0;
    return true;
  },
  logik(dt) {
    rZeit += dt;
    if (rZeit > 1.6) {
      rZeit = 0;
      rGroesse += 2;
      if (rGroesse >= 11) {
        rGroesse = 11;
        laeuft = false;
      }
    }
  },
  schritt() {
    laeuft = false;
    const ids = Object.keys(FILTER);
    rFilter = ids[(ids.indexOf(rFilter) + 1) % ids.length];
  },
  greifen() {
    return null;
  },
  zeichne: zeichneFilter,
};

function zeichneFilter() {
  const e = rErgebnis(rFilter);
  const g = 412;
  [[P_RSTOER, rGestoert().l], [P_RGLATT, e.l], [P_RKANTE, e.kante]].forEach(([p, l]) => {
    panel(p);
    zeigeBild(l, { x: p.x + (p.w - g) / 2, y: 130, w: g, h: g });
  });

  panel(P_RWAHL);
  schreibe("Störung", 48, 634, 14.5, FARBE.text, { fett: true });
  reglerText("Stärke", rArt === "rauschen" ? `± ${rStaerke}` : `${zahl(rStaerke / 4, 0)} % der Pixel`, 48, 676, 500);
  schreibe("Filter", 48, 746, 14.5, FARBE.text, { fett: true });
  reglerText("Filtergröße", `${rGroesse} × ${rGroesse}`, 48, 788, 500);
  schreibe(FILTER[rFilter].name === "Keiner" ? "Kein Filter" : FILTER[rFilter].name, 590, 634, 17, FARBE.text, { titel: true, fett: true });
  let y = schreibeAbsatz(FILTER[rFilter].text, 590, 652, 440, 16, FARBE.text);
  schreibe("Kernel oder Fenster von " + rGroesse * rGroesse + " Pixeln", 590, y + 22, 14.5, FARBE.grau);
  schreibeAbsatz("Braucht ein CNN das? Meist nicht. Es lernt selbst, mit etwas Rauschen umzugehen. Bei einer schlechten Kamera oder bei Störpixeln kann ein Filter vorher helfen.", 590, y + 44, 440, 15, FARBE.text);

  panel(P_RFEHLER);
  const ids = Object.keys(FILTER);
  const fehler = ids.map((id) => rErgebnis(id).fehler);
  const hoch = Math.max(...fehler);
  const bester = fehler.indexOf(Math.min(...fehler));
  ids.forEach((id, i) => {
    const yy = 640 + i * 44;
    const aktiv = id === rFilter;
    schreibe(FILTER[id].name, 1094, yy, 15, FARBE.text, { fett: aktiv });
    noStroke();
    fill(...FARBE.flaeche2);
    rect(1190, yy - 11, 290, 22, 4);
    fill(...(i === bester ? FARBE.gruen : FARBE.neutral));
    rect(1190, yy - 11, (290 * fehler[i]) / hoch, 22, 4);
    if (aktiv) {
      noFill();
      stroke(...FARBE.senf);
      strokeWeight(2.5);
      rect(1187, yy - 14, 296, 28, 5);
    }
    schreibe(zahl(fehler[i], 1), 1552, yy, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
  });
  schreibeAbsatz("Mittlere Abweichung je Zahl. Grün ist am nächsten am Original. Das klappt nur hier, weil wir das saubere Bild kennen.", 1094, 814, 458, 14.5, FARBE.grau);
}
