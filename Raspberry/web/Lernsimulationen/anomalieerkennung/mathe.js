// =============================================================================
//  mathe.js – Messdaten und sieben Verfahren zur Anomalieerkennung (ohne p5)
// =============================================================================
//  Alle Verfahren lernen nur den Normalbetrieb. Jedes liefert roh(z), eine
//  „Ungewöhnlichkeit“ (groß = ungewöhnlich). mitScore() rechnet sie für alle
//  gleich um: 0 = typisch (Median), 1 = so selten wie das ungewöhnlichste 1 %
//  der Trainingsdaten, über 1 = auffällig.
//  So macht es auch der Audio-Anomalieerkenner auf dem Arduino UNO Q.
//  Merkmale: p in Prozent des Messbereichs, z standardisiert (Mittelwert 0,
//  Streuung 1). Alle Messwerte sind simuliert.
// =============================================================================
const MERKMALE = {
  laut: { name: "Lautstärke", einheit: "dB", min: 40, max: 80, stellen: 0 },
  ton: { name: "Stärkster Ton", einheit: "Hz", min: 100, max: 600, stellen: 0 },
};

function messwert(m, prozentWert) {
  return m.min + ((m.max - m.min) * prozentWert) / 100;
}

function abstand(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function mittelwert(l) {
  return l.reduce((s, v) => s + v, 0) / l.length;
}

// Wert, unter dem der Anteil q der Liste liegt (zwischen den Werten gemittelt)
function perzentil(liste, q) {
  const s = liste.slice().sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const u = Math.floor(i);
  return s[u] + (s[Math.min(s.length - 1, u + 1)] - s[u]) * (i - u);
}

// -----------------------------------------------------------------------------
// Messdaten: Motor eines Förderbands, zwei Geschwindigkeiten, je 1 s Geräusch
// -----------------------------------------------------------------------------
const NORMALBETRIEB = (() => {
  const rnd = zufallsGenerator(1207);
  const P = [];
  const stufe = [];
  const wolke = (n, mx, sx, my, sy, s) => {
    while (n > 0) {
      const a = gaussZahl(rnd);
      const b = gaussZahl(rnd);
      if (Math.hypot(a, b) < 2.6) {
        P.push([mx + sx * a, my + sy * b]);
        stufe.push(s);
        n--;
      }
    }
  };
  wolke(60, 30, 5.5, 28, 4, 0);
  wolke(60, 66, 5, 70, 6.5, 1);
  return { P, stufe };
})();
const NP = NORMALBETRIEB.P;
const NMITTE = [0, 1].map((j) => mittelwert(NP.map((p) => p[j])));
const NSTREU = [0, 1].map((j) => Math.sqrt(mittelwert(NP.map((p) => (p[j] - NMITTE[j]) ** 2))));

function zuZ(p) {
  return p.map((v, j) => (v - NMITTE[j]) / NSTREU[j]);
}

function vonZ(z) {
  return z.map((v, j) => NMITTE[j] + v * NSTREU[j]);
}
const NZ = NP.map(zuZ);

// Beispiele zum Anklicken
const PROBEN = [
  { name: "Normal", p: [31, 29], text: "Langsame Stufe, alles wie gewohnt." },
  { name: "Unwucht", p: [63, 29], text: "Ton der langsamen Stufe, aber so laut wie die schnelle. Jeder Wert für sich kommt im Normalbetrieb vor, nur die Kombination nicht." },
  { name: "Lagerschaden", p: [78, 94], text: "Hoher, lauter Pfeifton: weit weg von allem Bekannten." },
  { name: "Zwischenstufe", p: [48, 49], text: "Das Band läuft mit mittlerer Drehzahl. Das kam beim Training nie vor." },
];

// Score 0 = Median, 1 = 99-%-Wert der Trainingsdaten
function mitScore(v, rohTraining) {
  const m = perzentil(rohTraining, 0.5);
  let q = perzentil(rohTraining, 0.99);
  if (q - m < 1e-9) {
    q = m + Math.max(Math.abs(m), 1);
  }
  v.median = m;
  v.p99 = q;
  v.rohTraining = rohTraining;
  v.score = (z) => Math.max(0, (v.roh(z) - m) / (q - m));
  return v;
}

// -----------------------------------------------------------------------------
// k-NN: mittlerer Abstand zu den k nächsten Trainingspunkten
// -----------------------------------------------------------------------------
function nachbarn(X, z, k, ohne) {
  const liste = [];
  X.forEach((q, i) => {
    if (i !== ohne) {
      liste.push({ i, d: abstand(q, z) });
    }
  });
  return liste.sort((a, b) => a.d - b.d).slice(0, k);
}

function lerneKnn(X, k) {
  const v = { k, roh: (z) => mittelwert(nachbarn(X, z, k).map((n) => n.d)) };
  // beim Training zählt ein Punkt nicht als sein eigener Nachbar
  return mitScore(v, X.map((z, i) => mittelwert(nachbarn(X, z, k, i).map((n) => n.d))));
}

// -----------------------------------------------------------------------------
// k-Means: Abstand zur nächsten Gruppenmitte in Gruppenradien
// -----------------------------------------------------------------------------
function lerneKmeans(X, k) {
  // Startmitten: möglichst weit auseinander
  const mitten = [X[0].slice()];
  while (mitten.length < k) {
    const d = X.map((z) => Math.min(...mitten.map((m) => abstand(m, z))));
    mitten.push(X[d.indexOf(Math.max(...d))].slice());
  }
  let zu = [];
  for (let r = 0; r < 60; r++) {
    zu = X.map((z) => mitten.reduce((b, m, i) => (abstand(m, z) < abstand(mitten[b], z) ? i : b), 0));
    mitten.forEach((m, i) => {
      const teil = X.filter((_, j) => zu[j] === i);
      if (teil.length) {
        mitten[i] = [0, 1].map((a) => mittelwert(teil.map((z) => z[a])));
      }
    });
  }
  // Radius: darin liegen 95 % der Punkte der Gruppe
  const radien = mitten.map((m, i) => Math.max(1e-6, perzentil(X.filter((_, j) => zu[j] === i).map((z) => abstand(m, z)), 0.95)));
  const v = { mitten, radien, roh: (z) => Math.min(...mitten.map((m, i) => abstand(m, z) / radien[i])) };
  return mitScore(v, X.map(v.roh));
}

// -----------------------------------------------------------------------------
// GMM: mehrere Glockenkurven, gelernt mit dem EM-Verfahren
// -----------------------------------------------------------------------------
const GMM_MINDEST = 0.01; // verhindert beliebig schmale Glocken (reg_covar)

function glockeDichte(g, z) {
  const a = (z[0] - g.mitte[0]) / g.breite[0];
  const b = (z[1] - g.mitte[1]) / g.breite[1];
  return Math.exp(-0.5 * (a * a + b * b)) / (2 * Math.PI * g.breite[0] * g.breite[1]);
}

// E-Schritt: Welcher Anteil jedes Punktes gehört zu welcher Glocke?
function gmmAnteile(glocken, X) {
  return X.map((z) => {
    const d = glocken.map((g) => g.gewicht * glockeDichte(g, z));
    const s = d.reduce((a, b) => a + b, 0);
    return s > 1e-300 ? d.map((v) => v / s) : d.map(() => 1 / glocken.length);
  });
}

// M-Schritt: Mitte, Breite und Gewicht jeder Glocke neu berechnen
function gmmAnpassen(X, anteile, k) {
  const neu = [];
  for (let i = 0; i < k; i++) {
    const n = Math.max(1e-9, anteile.reduce((s, a) => s + a[i], 0));
    const mitte = [0, 1].map((j) => X.reduce((s, z, t) => s + anteile[t][i] * z[j], 0) / n);
    const breite = [0, 1].map((j) => Math.sqrt(X.reduce((s, z, t) => s + anteile[t][i] * (z[j] - mitte[j]) ** 2, 0) / n + GMM_MINDEST));
    neu.push({ mitte, breite, gewicht: n / X.length });
  }
  return neu;
}

function gmmLogDichte(glocken, z) {
  return Math.log(Math.max(1e-300, glocken.reduce((s, g) => s + g.gewicht * glockeDichte(g, z), 0)));
}

const GMM_STARTPUNKTE = [[-0.4, 1.5], [0.5, -1.5], [-1.6, 0.4], [1.6, -0.3]];

function gmmStart(k) {
  return GMM_STARTPUNKTE.slice(0, k).map((m) => ({ mitte: m.slice(), breite: [0.7, 0.7], gewicht: 1 / k }));
}

function gmmFertig(X, glocken) {
  const v = { glocken, roh: (z) => -gmmLogDichte(glocken, z) };
  // Abstand zu jeder Glocke in „Glockenbreiten“ (Mahalanobis-Abstand)
  v.mahalanobis = (z) => glocken.map((g) => Math.hypot((z[0] - g.mitte[0]) / g.breite[0], (z[1] - g.mitte[1]) / g.breite[1]));
  return mitScore(v, X.map(v.roh));
}

function lerneGmm(X, k) {
  let g = gmmStart(k);
  for (let r = 0; r < 200; r++) {
    g = gmmAnpassen(X, gmmAnteile(g, X), k);
  }
  return gmmFertig(X, g);
}

// -----------------------------------------------------------------------------
// Isolation Forest: zufällige Schnitte, bis ein Punkt allein ist
// -----------------------------------------------------------------------------
// mittlere Zahl der Schnitte, die bei n Punkten noch nötig wären
function restSchnitte(n) {
  return n <= 1 ? 0 : n === 2 ? 1 : 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;
}

function baueBaum(X, liste, tiefe, grenze, rnd) {
  if (tiefe >= grenze || liste.length <= 1) {
    return { n: liste.length };
  }
  const achse = rnd() < 0.5 ? 0 : 1;
  const werte = liste.map((i) => X[i][achse]);
  const von = Math.min(...werte);
  const bis = Math.max(...werte);
  if (bis - von < 1e-12) {
    return { n: liste.length };
  }
  const wert = von + (bis - von) * rnd();
  return {
    achse,
    wert,
    links: baueBaum(X, liste.filter((i) => X[i][achse] <= wert), tiefe + 1, grenze, rnd),
    rechts: baueBaum(X, liste.filter((i) => X[i][achse] > wert), tiefe + 1, grenze, rnd),
  };
}

function schnitteImBaum(baum, z) {
  let t = 0;
  while (baum.achse !== undefined) {
    baum = z[baum.achse] <= baum.wert ? baum.links : baum.rechts;
    t++;
  }
  return t + restSchnitte(baum.n);
}

function lerneWald(X, baeume, startwert) {
  const rnd = zufallsGenerator(startwert || 77);
  const alle = X.map((_, i) => i);
  const wald = [];
  for (let b = 0; b < baeume; b++) {
    wald.push(baueBaum(X, alle, 0, Math.ceil(Math.log2(X.length)), rnd));
  }
  const v = {
    wald,
    tiefe: (z) => mittelwert(wald.map((b) => schnitteImBaum(b, z))),
  };
  v.roh = (z) => Math.pow(2, -v.tiefe(z) / restSchnitte(X.length));
  return mitScore(v, X.map(v.roh));
}

// Weg eines einzelnen Punktes: Schnitte, bis er wirklich allein ist (zum Zuschauen)
function isoliere(X, z, rnd) {
  const punkte = X.concat([z]);
  const ich = punkte.length - 1;
  let liste = punkte.map((_, i) => i);
  // Startkasten: kleinster Kasten um alle Punkte
  const kasten = [0, 1].map((a) => [Math.min(...punkte.map((p) => p[a])), Math.max(...punkte.map((p) => p[a]))]);
  const schritte = [{ kasten: kasten.map((k) => k.slice()), rest: liste.length }];
  while (liste.length > 1 && schritte.length < 60) {
    const achse = rnd() < 0.5 ? 0 : 1;
    const werte = liste.map((i) => punkte[i][achse]);
    const von = Math.min(...werte);
    const bis = Math.max(...werte);
    if (bis - von < 1e-12) {
      continue;
    }
    const wert = von + (bis - von) * rnd();
    const alt = kasten.map((k) => k.slice());
    const links = punkte[ich][achse] <= wert;
    liste = liste.filter((i) => punkte[i][achse] <= wert === links);
    kasten[achse][links ? 1 : 0] = wert;
    schritte.push({ achse, wert, alt, kasten: kasten.map((k) => k.slice()), rest: liste.length });
  }
  return schritte;
}

// -----------------------------------------------------------------------------
// One-Class-SVM: gebogene Grenze um die Normaldaten (RBF-Kernel)
// -----------------------------------------------------------------------------
//  nu = Anteil der Trainingsdaten, der außerhalb liegen darf.
//  Die Gewichte α (0 … 1) haben die Summe nu·n, je zwei werden gemeinsam verbessert.
function lerneGrenze(X, nu, gamma) {
  const n = X.length;
  const kern = (p, q) => Math.exp(-gamma * ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2));
  const K = X.map((p) => X.map((q) => kern(p, q)));
  const a = new Array(n).fill(0);
  let rest = nu * n;
  for (let i = 0; i < n && rest > 0; i++) {
    a[i] = Math.min(1, rest);
    rest -= a[i];
  }
  const G = X.map((_, i) => a.reduce((s, v, j) => s + v * K[i][j], 0));
  let hoch = 0;
  let tief = 0;
  for (let r = 0; r < 100000; r++) {
    let i = -1;
    let j = -1;
    tief = Infinity;
    hoch = -Infinity;
    for (let t = 0; t < n; t++) {
      if (a[t] < 1 && G[t] < tief) {
        tief = G[t];
        i = t;
      }
      if (a[t] > 0 && G[t] > hoch) {
        hoch = G[t];
        j = t;
      }
    }
    if (i < 0 || j < 0 || hoch - tief < 1e-6) {
      break;
    }
    const d = Math.min((hoch - tief) / Math.max(1e-12, K[i][i] + K[j][j] - 2 * K[i][j]), 1 - a[i], a[j]);
    a[i] += d;
    a[j] -= d;
    for (const t of [i, j]) {
      if (a[t] < 1e-12) {
        a[t] = 0;
      } else if (a[t] > 1 - 1e-12) {
        a[t] = 1;
      }
    }
    for (let t = 0; t < n; t++) {
      G[t] += d * (K[t][i] - K[t][j]);
    }
  }
  const frei = G.filter((_, i) => a[i] > 0 && a[i] < 1);
  const rho = frei.length ? mittelwert(frei) : (hoch + tief) / 2;
  const stuetzen = [];
  a.forEach((v, i) => {
    if (v > 0) {
      stuetzen.push(i);
    }
  });
  // innen positiv, auf der Grenze 0, außen negativ
  const f = (z) => stuetzen.reduce((s, i) => s + a[i] * kern(X[i], z), 0) - rho;
  const v = { a, f, rho, stuetzen, aussen: G.filter((g) => g - rho < -1e-5).length, roh: (z) => -f(z) };
  return mitScore(v, X.map(v.roh));
}

// -----------------------------------------------------------------------------
// Autoencoder: Netz, das seinen Eingang am Ausgang wiederherstellen soll
// -----------------------------------------------------------------------------
//  schichten z. B. [8, 12, 2, 12, 8]; tanh in den verborgenen Schichten,
//  Ausgang linear. Gelernt wird mit Adam auf allen Beispielen gemeinsam.
function neuesNetz(schichten, startwert) {
  const rnd = zufallsGenerator(startwert);
  const W = [];
  const B = [];
  for (let s = 1; s < schichten.length; s++) {
    const g = Math.sqrt(6 / (schichten[s - 1] + schichten[s]));
    W.push(Array.from({ length: schichten[s] }, () => Array.from({ length: schichten[s - 1] }, () => (2 * rnd() - 1) * g)));
    B.push(new Array(schichten[s]).fill(0));
  }
  const null1 = (l) => l.map((v) => (Array.isArray(v) ? null1(v) : 0));
  return { schichten, W, B, m: [null1(W), null1(B)], v: [null1(W), null1(B)], t: 0, epoche: 0 };
}

// Ausgaben aller Schichten; die letzte ist die Rekonstruktion
function durchsNetz(netz, x) {
  const a = [x];
  netz.W.forEach((W, s) => {
    const letzte = s === netz.W.length - 1;
    a.push(W.map((zeile, i) => {
      let summe = netz.B[s][i];
      for (let j = 0; j < zeile.length; j++) {
        summe += zeile[j] * a[s][j];
      }
      return letzte ? summe : Math.tanh(summe);
    }));
  });
  return a;
}

function mittlererFehler(a, b) {
  return a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length;
}

// eine Epoche: alle Beispiele durchrechnen, Fehler zurückführen, Gewichte ändern
function lerneEpoche(netz, X, rate) {
  const L = netz.W.length;
  const gW = netz.W.map((W) => W.map((z) => new Float64Array(z.length)));
  const gB = netz.B.map((b) => new Float64Array(b.length));
  let fehler = 0;
  for (const x of X) {
    const a = durchsNetz(netz, x);
    fehler += mittlererFehler(a[L], x) / X.length;
    let d = a[L].map((v, i) => (2 * (v - x[i])) / (x.length * X.length));
    for (let s = L - 1; s >= 0; s--) {
      const zurueck = new Array(a[s].length).fill(0);
      for (let i = 0; i < d.length; i++) {
        gB[s][i] += d[i];
        for (let j = 0; j < zurueck.length; j++) {
          gW[s][i][j] += d[i] * a[s][j];
          zurueck[j] += d[i] * netz.W[s][i][j];
        }
      }
      d = s > 0 ? zurueck.map((v, j) => v * (1 - a[s][j] * a[s][j])) : zurueck;
    }
  }
  netz.t++;
  const k1 = 1 - Math.pow(0.9, netz.t);
  const k2 = 1 - Math.pow(0.999, netz.t);
  const adam = (ziel, m, v, g) => {
    for (let i = 0; i < g.length; i++) {
      m[i] = 0.9 * m[i] + 0.1 * g[i];
      v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i];
      ziel[i] -= (rate * m[i]) / k1 / (Math.sqrt(v[i] / k2) + 1e-8);
    }
  };
  for (let s = 0; s < L; s++) {
    adam(netz.B[s], netz.m[1][s], netz.v[1][s], gB[s]);
    netz.W[s].forEach((zeile, i) => adam(zeile, netz.m[0][s][i], netz.v[0][s][i], gW[s][i]));
  }
  netz.epoche++;
  return fehler;
}

function lerneAutoencoder(X, breit, engpass, epochen, startwert) {
  const netz = neuesNetz([X[0].length, breit, engpass, breit, X[0].length], startwert);
  for (let e = 0; e < epochen; e++) {
    lerneEpoche(netz, X, e < epochen * 0.7 ? 0.02 : 0.004);
  }
  const wieder = (z) => durchsNetz(netz, z)[4];
  const v = { netz, wieder, roh: (z) => mittlererFehler(z, wieder(z)) };
  return mitScore(v, X.map(v.roh));
}

// -----------------------------------------------------------------------------
// PCA-Rekonstruktion: nur die wichtigsten Richtungen behalten
// -----------------------------------------------------------------------------
function hauptrichtungen(X, k) {
  const d = X[0].length;
  const mitte = X[0].map((_, j) => mittelwert(X.map((x) => x[j])));
  const C = mitte.map((_, i) => mitte.map((__, j) => mittelwert(X.map((x) => (x[i] - mitte[i]) * (x[j] - mitte[j])))));
  const richtungen = [];
  for (let r = 0; r < k; r++) {
    let v = Array.from({ length: d }, (_, i) => 1 + 0.1 * i);
    let laenge = 0;
    for (let s = 0; s < 500; s++) {
      v = C.map((zeile) => zeile.reduce((q, c, j) => q + c * v[j], 0));
      laenge = Math.hypot(...v);
      v = v.map((q) => q / laenge);
    }
    richtungen.push(v);
    for (let i = 0; i < d; i++) {
      for (let j = 0; j < d; j++) {
        C[i][j] -= laenge * v[i] * v[j];
      }
    }
  }
  return { mitte, richtungen };
}

function lernePca(X, k) {
  const { mitte, richtungen } = hauptrichtungen(X, k);
  const wieder = (z) => {
    const aus = mitte.slice();
    for (const r of richtungen) {
      const t = z.reduce((s, v, j) => s + (v - mitte[j]) * r[j], 0);
      r.forEach((v, j) => {
        aus[j] += t * v;
      });
    }
    return aus;
  };
  const v = { mitte, richtungen, wieder, roh: (z) => mittlererFehler(z, wieder(z)) };
  return mitScore(v, X.map(v.roh));
}

// Standardgamma wie in scikit-learn („scale“): 1 / (Merkmale · Varianz) = 0,5
const GAMMA_STANDARD = 0.5;
