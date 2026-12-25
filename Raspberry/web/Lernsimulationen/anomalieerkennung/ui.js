// =============================================================================
//  ui.js – HTML-Bedienelemente über der Zeichenfläche
// =============================================================================
//  Positionen im logischen 1600×900-Raster (Helfer in basis.js).
//  gruppe[thema] enthält die Elemente, die nur bei diesem Thema sichtbar sind.
// =============================================================================
const gruppe = { ueberblick: [], knn: [], gmm: [], wald: [], grenze: [], auto: [], schwelle: [], proben: [] };
const MIT_PROBEN = ["ueberblick", "knn", "gmm", "wald", "grenze"];

function regler(von, bis, wert, schritt, x, y, w, beiAenderung) {
  const el = platziere(createSlider(von, bis, wert, schritt), x, y, w);
  el.input(() => beiAenderung(Number(el.value())));
  el.changed(() => el.elt.blur());
  return el;
}

function erstelleUi() {
  erstelleHuelle();
  erstelleBeispielReiter(themaWechseln);
  for (const id of Object.keys(ui.beispiele)) {
    ui.beispiele[id].attribute("title", SZENARIEN[id].untertitel);
  }
  ui.lauf = knopf(1216, 12, 160, "", laufUmschalten, "kopf");
  ui.neu = knopf(1384, 12, 152, "↺ Von vorne (R)", vonVorne, "kopf");

  // Beispielgeräusche über dem Messfeld
  ui.proben = PROBEN.map((p, i) => {
    const el = knopf(100 + i * 162, 130, 154, p.name, () => probeWaehlen(i), "kopf");
    gruppe.proben.push(el);
    return el;
  });

  // --- k-NN -------------------------------------------------------------------------
  ui.knnWeiter = knopf(1386, 130, 172, "", weiterKnopf, "primaer");
  ui.knnK = regler(1, 30, 5, 1, 1206, 694, 270, (v) => {
    knnK = v;
  });
  gruppe.knn.push(ui.knnWeiter, ui.knnK);

  // --- GMM --------------------------------------------------------------------------
  ui.gmmWeiter = knopf(1366, 130, 192, "", weiterKnopf, "primaer");
  ui.gmmK = [1, 2, 3, 4].map((k) => {
    const el = knopf(798 + (k - 1) * 60, 824, 52, String(k), () => {
      laeuft = false;
      gmmNeu(k);
    }, "kopf");
    gruppe.gmm.push(el);
    return el;
  });
  gruppe.gmm.push(ui.gmmWeiter);

  // --- Isolation Forest ---------------------------------------------------------------
  ui.waldWeiter = knopf(798, 788, 230, "", weiterKnopf, "primaer");
  ui.waldZehn = knopf(1040, 788, 230, "10 weitere Bäume", () => waldMehr(10));
  ui.waldNeu = knopf(1282, 788, 230, "Neu auswürfeln", () => {
    laeuft = false;
    const wuerfel = Math.floor(Math.random() * 1e6);
    waldNeu();
    waldRnd = zufallsGenerator(wuerfel);
    neuerBaum();
  });
  gruppe.wald.push(ui.waldWeiter, ui.waldZehn, ui.waldNeu);

  // --- One-Class-SVM -------------------------------------------------------------------
  ui.nu = regler(1, 50, NU_START, 1, 830, 716, 390, (v) => {
    laeuft = false;
    nuP = v;
  });
  ui.gamma = regler(0, GAMMA_WERTE.length - 1, GAMMA_START, 1, 830, 762, 390, (v) => {
    gammaI = v;
  });
  gruppe.grenze.push(ui.nu, ui.gamma);

  // --- Autoencoder ---------------------------------------------------------------------
  ui.klang = KLANG_ARTEN.map((a, i) => {
    const el = knopf(752 + i * 142, 654, 134, a.name, () => {
      aArt = i;
    }, "kopf");
    gruppe.auto.push(el);
    return el;
  });
  ui.drehzahl = regler(0, 100, 45, 1, 752, 716, 280, (v) => {
    aDrehzahl = v / 100;
  });
  ui.schaden = regler(0, 100, 100, 1, 752, 760, 280, (v) => {
    aStaerke = v / 100;
  });
  ui.engpass = ENGPAESSE.map((n, i) => {
    const el = knopf(1290 + i * 66, 706, 58, String(n), () => {
      laeuft = false;
      aEng = i;
      aNeu();
    }, "kopf");
    gruppe.auto.push(el);
    return el;
  });
  ui.autoLernen = knopf(1290, 654, 256, "", () => {
    if (aNetz.epoche >= EPOCHEN) {
      aNeu();
    } else {
      laufUmschalten();
    }
  }, "primaer");
  gruppe.auto.push(ui.drehzahl, ui.schaden, ui.autoLernen);

  // --- Score und Schwelle ----------------------------------------------------------------
  ui.schwelle = regler(3, 40, 10, 1, 760, 580, 380, (v) => {
    zSchwelle = v / 10;
  });
  ui.glatt = regler(1, 16, 1, 1, 760, 628, 380, (v) => {
    zGlatt = v;
  });
  gruppe.schwelle.push(ui.schwelle, ui.glatt);
}

function weiterKnopf() {
  THEMEN[thema].schritt();
}

function probeWaehlen(i) {
  if (thema === "ueberblick") {
    laeuft = false;
  }
  neu = PROBEN[i].p.slice();
  if (THEMEN[thema].gezogen) {
    THEMEN[thema].gezogen();
  }
}

function reglerStellen(el, wert) {
  if (Number(el.value()) !== wert) {
    el.value(wert);
  }
}

// wird in jedem Frame aufgerufen
function aktualisiereUi() {
  beschrifte(ui.lauf, laeuft ? "❚❚ Anhalten" : thema === "ueberblick" ? "▶ Hochfahren" : "▶ Abspielen");
  klasse(ui.lauf, "aktiv", !laeuft);
  aktualisiereBeispielReiter(thema, false);
  for (const id of Object.keys(gruppe)) {
    const an = id === thema || (id === "proben" && MIT_PROBEN.includes(thema));
    for (const el of gruppe[id]) {
      const soll = an ? "" : "none";
      if (el.elt.style.display !== soll) {
        el.elt.style.display = soll;
      }
    }
  }
  ui.proben.forEach((el, i) => klasse(el, "aktiv", abstand(PROBEN[i].p, neu) < 0.5));
  reglerStellen(ui.knnK, knnK);
  beschrifte(ui.knnWeiter, knnS < 3 ? "Weiter ▶ (→)" : "Fertig");
  sperre(ui.knnWeiter, knnS >= 3);
  beschrifte(ui.gmmWeiter, gmmPhase === "fertig" ? "Fertig" : gmmPhase === "zuordnen" ? "Anpassen ▶ (→)" : "Zuordnen ▶ (→)");
  sperre(ui.gmmWeiter, gmmPhase === "fertig");
  ui.gmmK.forEach((el, i) => klasse(el, "aktiv", i + 1 === gmmK));
  const waldEnde = waldBaum && baumFertig() && waldNr >= WALD_BAEUME;
  beschrifte(ui.waldWeiter, waldBaum && baumFertig() && !waldEnde ? "Nächster Baum ▶ (→)" : "Nächster Schnitt ▶ (→)");
  sperre(ui.waldWeiter, !!waldEnde);
  sperre(ui.waldZehn, !!waldEnde);
  reglerStellen(ui.nu, Math.round(nuP));
  reglerStellen(ui.gamma, gammaI);
  ui.klang.forEach((el, i) => klasse(el, "aktiv", i === aArt));
  ui.engpass.forEach((el, i) => klasse(el, "aktiv", i === aEng));
  reglerStellen(ui.drehzahl, Math.round(aDrehzahl * 100));
  reglerStellen(ui.schaden, Math.round(aStaerke * 100));
  sperre(ui.schaden, aArt === 0);
  if (aNetz) {
    beschrifte(ui.autoLernen, laeuft ? "❚❚ Lernen anhalten" : aNetz.epoche >= EPOCHEN ? "↺ Neu lernen" : "▶ Lernen starten");
  }
  reglerStellen(ui.schwelle, Math.round(zSchwelle * 10));
  reglerStellen(ui.glatt, zGlatt);
}
