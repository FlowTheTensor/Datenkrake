// =============================================================================
//  ui.js – HTML-Bedienelemente über der Zeichenfläche
// =============================================================================
//  Positionen im logischen 1600×900-Raster (Helfer in basis.js).
//  gruppe[thema] enthält die Elemente, die nur bei diesem Thema sichtbar sind.
// =============================================================================
const gruppe = { abtasten: [], fenster: [], fourier: [], mel: [], mfcc: [], zeit: [], vergleich: [] };

function regler(thema, von, bis, schritt, x, y, w, lies, setze) {
  const el = platziere(createSlider(von, bis, lies(), schritt), x, y, w);
  el.input(() => setze(Number(el.value())));
  el.changed(() => el.elt.blur());
  gruppe[thema].push(el);
  ui.regler.push([el, lies]);
}

// Knöpfe für die vier Geräusche, dazu Anhören
function klangKnoepfe(thema, x, y, w) {
  GERAEUSCHE.forEach((g, i) => {
    const el = knopf(x + i * (w + 6), y, w, g.name, () => klangWaehlen(g.id), "kopf");
    el.attribute("title", g.text);
    gruppe[thema].push(el);
    ui.klang.push([el, g.id]);
  });
}

function anhoeren(thema, name, text, x, y, w, beimKlick) {
  const el = knopf(x, y, w, "", beimKlick);
  gruppe[thema].push(el);
  ui.ton.push([el, name, text]);
}

function erstelleUi() {
  erstelleHuelle();
  erstelleBeispielReiter(themaWechseln);
  for (const id of Object.keys(ui.beispiele)) {
    ui.beispiele[id].attribute("title", SZENARIEN[id].untertitel);
  }
  ui.regler = [];
  ui.klang = [];
  ui.ton = [];
  ui.lauf = knopf(1216, 12, 160, "", laufUmschalten, "kopf");
  ui.neu = knopf(1384, 12, 152, "↺ Von vorne (R)", vonVorne, "kopf");

  // --- Abtasten -------------------------------------------------------------------------
  regler("abtasten", 100, 4000, 50, 160, 553, 480, () => abTon, (v) => {
    abTon = v;
    tonStopp();
  });
  regler("abtasten", 1000, 16000, 250, 160, 603, 480, () => abRate, (v) => {
    abRate = v;
    tonStopp();
  });
  anhoeren("abtasten", "echt", "♪ Echter Ton", 46, 642, 200, () => sinusAnhoeren("echt", abTon));
  anhoeren("abtasten", "alias", "♪ Ton beim Rechner", 258, 642, 230, () => sinusAnhoeren("alias", Math.abs(gehoert(abTon, abRate))));

  // --- Fenster --------------------------------------------------------------------------
  klangKnoepfe("fenster", 84, 130, 110);
  anhoeren("fenster", "klang", "♪ Anhören", 556, 130, 130, klangAnhoeren);
  regler("fenster", 10, 100, 5, 800, 739, 240, () => fLaenge, (v) => {
    fLaenge = v;
    fNeu();
  });
  regler("fenster", 5, 50, 5, 800, 785, 240, () => fSchritt, (v) => {
    fSchritt = v;
    fNeu();
  });

  // --- FFT ------------------------------------------------------------------------------
  FO_TOENE.forEach((_, i) => {
    regler("fourier", 0, 10, 1, 1170, 135 + i * 42, 310, () => Math.round(foStaerke[i] * 10), (v) => {
      foStaerke[i] = v / 10;
    });
  });
  regler("fourier", 1, FO_ANZAHL, 1, 1170, 269, 290, () => foTest, foTestStellen);
  klangKnoepfe("fourier", 1062, 546, 118);

  // --- Mel-Bänder -----------------------------------------------------------------------
  klangKnoepfe("mel", 84, 130, 110);
  anhoeren("mel", "klang", "♪ Anhören", 556, 130, 130, klangAnhoeren);
  regler("mel", 8, 40, 1, 1130, 459, 370, () => mAnzahl, (v) => {
    laeuft = false;
    mAnzahl = v;
    mPos = v;
  });

  // --- MFCC -----------------------------------------------------------------------------
  klangKnoepfe("mfcc", 84, 130, 110);
  anhoeren("mfcc", "klang", "♪ Anhören", 556, 130, 130, klangAnhoeren);
  regler("mfcc", 1, C_BAENDER, 1, 1130, 603, 370, () => cAnzahl, (v) => {
    laeuft = false;
    cAnzahl = v;
    cT = 1;
  });

  // --- Zeitmerkmale -----------------------------------------------------------------------
  [0, 1, 2].forEach((i) => {
    regler("zeit", 0, 100, 5, 1240, 181 + i * 46, 240, () => Math.round(zAnteile[i] * 100), (v) => {
      zAnteile[i] = v / 100;
      zMischen();
      if (!laeuft) {
        zPos = RATE;
      }
      tonStopp();
    });
  });
  anhoeren("zeit", "mischung", "♪ Anhören", 1160, 330, 150, zAnhoeren);

  // --- Vergleichbar machen ----------------------------------------------------------------
  ui.wege = V_WEGE.map((id, i) => {
    const el = knopf(94 + i * 132, 130, 126, WEGE[id].name, () => vWegWaehlen(id), "kopf");
    gruppe.vergleich.push(el);
    return [el, id];
  });
  klangKnoepfe("vergleich", 790, 130, 100);
  anhoeren("vergleich", "klang", "♪ Anhören", 1218, 130, 120, klangAnhoeren);
  ui.vWeiter = knopf(1354, 130, 192, "", () => THEMEN.vergleich.schritt(), "primaer");
  gruppe.vergleich.push(ui.vWeiter);
}

function klangWaehlen(id) {
  klang = id;
  if (tonName === "klang") {
    tonStopp();
    klangAnhoeren();
  }
  if (THEMEN[thema].klangNeu) {
    THEMEN[thema].klangNeu();
  }
}

// wird in jedem Frame aufgerufen
function aktualisiereUi() {
  beschrifte(ui.lauf, laeuft ? "❚❚ Anhalten" : "▶ Abspielen");
  klasse(ui.lauf, "aktiv", !laeuft);
  aktualisiereBeispielReiter(thema, false);
  for (const id of Object.keys(gruppe)) {
    for (const el of gruppe[id]) {
      const soll = id === thema ? "" : "none";
      if (el.elt.style.display !== soll) {
        el.elt.style.display = soll;
      }
    }
  }
  for (const [el, lies] of ui.regler) {
    if (Number(el.value()) !== lies()) {
      el.value(lies());
    }
  }
  for (const [el, id] of ui.klang) {
    klasse(el, "aktiv", id === klang);
  }
  for (const [el, name, text] of ui.ton) {
    beschrifte(el, tonName === name ? "■ Stopp" : text);
  }
  for (const [el, id] of ui.wege) {
    klasse(el, "aktiv", id === vWeg);
  }
  beschrifte(ui.vWeiter, vSchritt < 2 ? "Weiter ▶ (→)" : "↺ Rohwerte (→)");
}
