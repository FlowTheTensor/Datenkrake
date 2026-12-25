// =============================================================================
//  vergleich.js – Thema 7: Merkmale auf eine Skala bringen, fünf Wege vergleichen
// =============================================================================
const P_VBALKEN = { x: 24, y: 84, w: 1552, h: 430, titel: "" };
const P_VRECHNEN = { x: 24, y: 530, w: 620, h: 354, titel: "Ein Merkmal nachrechnen" };
const P_VTAFEL = { x: 660, y: 530, w: 916, h: 354, titel: "Wie viele Merkmale fallen auf?" };
const R_VBALKEN = { x: 94, y: 192, w: 1452, h: 258 };
const V_WEGE = ["mfe", "mfcc", "spectral", "fft", "zeit"];
const V_SCHRITTE = ["1 · Rohwerte: So kommen die Merkmale aus der Rechnung", "2 · Mittelwert abziehen: Null heißt jetzt „wie im Normalbetrieb“", "3 · Durch die Streuung teilen: Jetzt zählt überall dieselbe Einheit"];

let vWeg = "zeit";
let vSchritt = 0;
let vT = 1; // Übergang vom vorigen Schritt
let vMerkmal = 3;

function vWerte(liste, w, schritt) {
  return liste.map((v, j) => (schritt === 0 ? v : schritt === 1 ? v - w.mitte[j] : (v - w.mitte[j]) / w.streu[j]));
}

function vBereich(w, schritt) {
  if (schritt === 2) {
    return 20;
  }
  let hoch = 0;
  for (const l of [...w.training, ...Object.values(w.werte)]) {
    for (const v of vWerte(l, w, schritt)) {
      hoch = Math.max(hoch, Math.abs(v));
    }
  }
  return hoch * 1.08;
}

const THEMA_VERGLEICH = {
  start() {
    lerneNormal();
    vWeg = "zeit";
    vMerkmal = 3;
    vSchritt = 0;
    vT = 1;
  },
  spiel() {
    if (vSchritt >= 2) {
      vSchritt = 0;
      vT = 0.4;
    } else {
      vT = Math.max(vT, 1);
    }
    return true;
  },
  logik(dt) {
    vT += dt / 1.8;
    if (vT >= (vSchritt === 2 ? 1 : 2.4)) {
      if (vSchritt === 2) {
        vT = 1;
        laeuft = false;
      } else {
        vSchritt++;
        vT = 0;
      }
    }
  },
  schritt() {
    vSchritt = (vSchritt + 1) % 3;
    vT = 1;
    laeuft = false;
  },
  greifen(mx, my) {
    if (innen(R_VBALKEN, mx, my)) {
      return "merkmal";
    }
    V_WEGE.forEach((id, i) => {
      GERAEUSCHE.forEach((g, k) => {
        if (innen(vZelle(i, k), mx, my)) {
          vWegWaehlen(id);
          klang = g.id;
        }
      });
    });
    return null;
  },
  ziehen(mx) {
    const n = WEGE[vWeg].mitte.length;
    vMerkmal = begrenzen(Math.floor(((mx - R_VBALKEN.x) / R_VBALKEN.w) * n), 0, n - 1);
  },
  zeichne: zeichneVergleich,
};

function vWegWaehlen(id) {
  if (vWeg !== id) {
    vWeg = id;
    // das Merkmal zeigen, das beim gewählten Geräusch am stärksten abweicht
    const z = WEGE[id].z[klang].map(Math.abs);
    vMerkmal = z.indexOf(Math.max(...z));
  }
}

function vZelle(i, k) {
  return { x: 1010 + k * 138, y: 610 + i * 42, w: 130, h: 36 };
}

function zeichneVergleich() {
  const w = WEGE[vWeg];
  const n = w.mitte.length;
  const farbe = klangFarbe(klang);
  const teil = vSchritt === 0 ? 1 : weich(Math.min(1, vT));
  const vor = Math.max(0, vSchritt - 1);
  // erst wandern die Werte, dabei zoomt die Skala mit
  const grenze = Math.exp(Math.log(vBereich(w, vor)) * (1 - teil) + Math.log(vBereich(w, vSchritt)) * teil);
  const zwischen = (liste) => {
    const a = vWerte(liste, w, vor);
    const b = vWerte(liste, w, vSchritt);
    return a.map((v, j) => v + (b[j] - v) * teil);
  };

  panel({ ...P_VBALKEN, titel: V_SCHRITTE[vSchritt] });
  const r = R_VBALKEN;
  const mitte = r.y + r.h / 2;
  const zuY = (v) => mitte - (begrenzen(v, -grenze, grenze) / grenze) * (r.h / 2);
  feld(r);
  if (vSchritt === 2) {
    noStroke();
    fill(...FARBE.gruen, 45 * teil);
    rect(r.x, zuY(3), r.w, zuY(-3) - zuY(3));
  }
  const ts = teilstriche(-grenze, grenze, 6);
  for (const v of ts.liste) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(r.x, zuY(v), r.x + r.w, zuY(v));
    schreibe(ts.stellen ? zahl(v, ts.stellen) : (v < 0 ? "−" : "") + tausender(Math.abs(Math.round(v))), r.x - 8, zuY(v), 13, FARBE.grau, { h: RIGHT });
  }
  const bw = r.w / n;
  noStroke();
  fill(...FARBE.senf, 60);
  rect(r.x + vMerkmal * bw, r.y, bw, r.h);
  const werte = zwischen(w.werte[klang]);
  werte.forEach((v, j) => {
    const rot = vSchritt === 2 && teil > 0.9 && Math.abs(v) > AUFFAELLIG;
    noStroke();
    fill(...farbe, vSchritt === 2 && !rot ? 120 : 255);
    const b = Math.min(bw * 0.7, 60);
    rect(r.x + (j + 0.5) * bw - b / 2, Math.min(mitte, zuY(v)), b, Math.max(1.5, Math.abs(zuY(v) - mitte)), 2);
    if (vSchritt === 2 && teil >= 1 && Math.abs(v) > 20) {
      triangle(r.x + (j + 0.5) * bw - 5, zuY(v) + (v > 0 ? 1 : -1), r.x + (j + 0.5) * bw + 5, zuY(v) + (v > 0 ? 1 : -1), r.x + (j + 0.5) * bw, zuY(v) - (v > 0 ? 7 : -7));
    }
  });
  // 40 normale Aufnahmen als kleine Striche
  const c = drawingContext;
  c.save();
  c.fillStyle = rgb(FARBE.text, 0.4);
  for (const t of w.training) {
    zwischen(t).forEach((v, j) => {
      const b = Math.min(bw * 0.45, 36);
      c.fillRect(r.x + (j + 0.5) * bw - b / 2, zuY(v) - 0.7, b, 1.4);
    });
  }
  c.restore();
  if (n === 6) {
    ZEIT_NAMEN.forEach((s, j) => {
      schreibe(s, r.x + (j + 0.5) * bw, r.y + r.h + 16, 13.5, FARBE.text, { h: CENTER });
    });
  } else {
    for (let j = 0; j < n; j += n > 50 ? 10 : 5) {
      schreibe(String(j + 1), r.x + (j + 0.5) * bw, r.y + r.h + 16, 13, FARBE.grau, { h: CENTER });
    }
  }
  schreibe(`${n} Merkmale: ${w.kurz}`, r.x, 494, 14.5, FARBE.text, { fett: true });
  schreibe(`Balken: ${klangInfo(klang).name}   kleine Striche: 40 normale Aufnahmen`, r.x + r.w, 494, 14, FARBE.grau, { h: RIGHT });

  panel(P_VRECHNEN);
  const j = vMerkmal;
  const st = Math.abs(w.mitte[j]) >= 100 ? 0 : Math.max(Math.abs(w.mitte[j]), w.streu[j]) >= 10 ? 1 : 2;
  const st2 = w.streu[j] < 0.095 ? 3 : Math.max(1, st);
  const wert = w.werte[klang][j];
  const z = w.z[klang][j];
  schreibe(merkmalName(vWeg, j), 46, 584, 16.5, FARBE.text, { fett: true });
  const zeile = (y, name, s, an, f) => {
    schreibe(name, 46, y, 15, an ? FARBE.text : FARBE.blass);
    schreibe(s, 620, y, 17, an ? f || FARBE.text : FARBE.blass, { mono: true, fett: true, h: RIGHT });
  };
  zeile(618, `Messwert (${klangInfo(klang).name})`, zahl(wert, st2), true, farbe);
  zeile(650, "− Mittelwert der normalen Aufnahmen", zahl(w.mitte[j], st2), vSchritt >= 1);
  zeile(682, "= Abweichung", zahl(wert - w.mitte[j], st2), vSchritt >= 1);
  zeile(714, "÷ Streuung der normalen Aufnahmen", zahl(w.streu[j], w.streu[j] < 1 ? 3 : st2), vSchritt >= 2);
  zeile(746, "= Abstand in Streuungen (z-Wert)", zahl(z, 1), vSchritt >= 2, Math.abs(z) > AUFFAELLIG ? FARBE.akzent : FARBE.gruen);
  const text0 = [
    vWeg === "zeit"
      ? "Die Nulldurchgänge gehen in die Tausende, der Spitzenwert bleibt unter 1. Ein Abstand wie bei k-NN würde nur die große Zahl sehen."
      : "Die Merkmale haben ganz verschiedene Höhen. Was ist davon normal und was auffällig? Das sieht man den Rohwerten nicht an.",
    "Jetzt starten alle bei null. Aber eine Abweichung von 1 ist bei einem ruhigen Merkmal viel, bei einem unruhigen gar nichts.",
    "Im grünen Streifen (bis 3 Streuungen) ist es normal. Dieses Umrechnen heißt Standardisieren, bei scikit-learn erledigt es der StandardScaler.",
  ][vSchritt];
  schreibeAbsatz(text0, 46, 776, 576, 15.5, FARBE.text);

  panel(P_VTAFEL);
  schreibe("Weg", 684, 586, 13.5, FARBE.grau);
  schreibe("Zahlen", 990, 586, 13.5, FARBE.grau, { h: RIGHT });
  GERAEUSCHE.forEach((g, k) => {
    schreibe(g.name, vZelle(0, k).x + 65, 586, 14, FARBE.text, { h: CENTER, fett: true });
  });
  V_WEGE.forEach((id, i) => {
    const y = vZelle(i, 0).y + 18;
    schreibe(WEGE[id].name, 684, y, 15, FARBE.text, { fett: id === vWeg });
    const m = WEGE[id].mitte.length;
    schreibe(`16 000 → ${m}`, 990, y, 14.5, FARBE.text, { mono: true, h: RIGHT });
    GERAEUSCHE.forEach((g, k) => {
      const q = vZelle(i, k);
      const a = auffaellige(id, g.id);
      const gewaehlt = id === vWeg && g.id === klang;
      stroke(...(gewaehlt ? FARBE.text : FARBE.linie));
      strokeWeight(gewaehlt ? 2.5 : 1);
      fill(...mische(FARBE.papier, FARBE.akzent, a ? 0.12 + 0.6 * (a / m) : 0));
      rect(q.x, q.y, q.w, q.h, 6);
      schreibe(`${a} von ${m}`, q.x + q.w / 2, y, 14.5, FARBE.text, { h: CENTER, fett: a > 0 });
      if (innen(q, mausX(), mausY())) {
        cursor(HAND);
      }
    });
  });
  schreibeAbsatz("Jeder Weg bemerkt hier alle drei Fehler, aber jeder an anderen Merkmalen. Beim Pfeifen reichen dem FFT-Spektrum zwei Bänder. Ein Feld anklicken zeigt es oben.", 684, 834, 868, 14.5, FARBE.text);
}
