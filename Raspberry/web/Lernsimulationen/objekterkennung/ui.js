// =============================================================================
//  ui.js – HTML-Bedienelemente über der Zeichenfläche
// =============================================================================
//  Positionen im logischen 1600×900-Raster (Helfer in basis.js).
//  gruppe[thema] enthält die Elemente, die nur bei diesem Thema sichtbar sind.
// =============================================================================
const gruppe = Object.fromEntries(Object.keys(SZENARIEN).map((id) => [id, []]));

const CNN_EXPLAINER = "https://poloclub.github.io/cnn-explainer/";

// Link, der wie ein Knopf aussieht und in einem neuen Tab öffnet
function verweis(x, y, w, text, adresse) {
  const el = platziere(createA(adresse, text, "_blank"), x, y, w);
  el.attribute("rel", "noopener");
  return el;
}

function regler(thema, von, bis, schritt, x, y, w, lies, setze) {
  const el = platziere(createSlider(von, bis, lies(), schritt), x, y, w);
  el.input(() => setze(Number(el.value())));
  el.changed(() => el.elt.blur());
  gruppe[thema].push(el);
  ui.regler.push([el, lies]);
}

// Gruppe von Knöpfen, von denen einer gewählt ist
function wahlKnoepfe(thema, eintraege, x, y, w, lies, setze) {
  eintraege.forEach(([id, text], i) => {
    const el = knopf(x + i * (w + 8), y, w, text, () => setze(id), "kopf");
    gruppe[thema].push(el);
    ui.wahl.push([el, id, lies]);
  });
}

// Knöpfe zum Bestücken des Bands, in drei Themen gleich
function bestuecken(thema, y, letzter) {
  ARTEN.forEach((art, i) => {
    gruppe[thema].push(knopf(48 + i * 130, y + 48, 122, `+ ${ART_NAME[art]}`, () => dingDazu(art), "kopf"));
  });
  gruppe[thema].push(knopf(438, y + 48, 122, "✕ Entfernen", dingWeg, "kopf"));
  gruppe[thema].push(knopf(48, y + 98, letzter ? 252 : 512, "Neue Szene würfeln", szeneWuerfeln, "primaer"));
  if (letzter) {
    gruppe[thema].push(knopf(308, y + 98, 252, letzter[0], letzter[1], "primaer"));
  }
  regler(thema, 16, 64, 1, 210, y + 153, 350, dingGroesse, dingGroesseSetzen);
}

function erstelleUi() {
  erstelleHuelle();
  erstelleBeispielReiter(themaWechseln);
  ui.wahl = [];
  ui.regler = [];
  ui.lauf = knopf(1216, 12, 160, "", laufUmschalten, "kopf");
  ui.neu = knopf(1384, 12, 152, "↺ Von vorne (R)", vonVorne, "kopf");

  bestuecken("aufgabe", 660);

  gruppe.faltung.push(
    knopf(74, 540, 126, "Krake", qKrake, "kopf"),
    knopf(208, 540, 126, "+ Störpixel", qStoerpixel, "kopf"),
    knopf(342, 540, 132, "Leeren", () => {
      laeuft = false;
      qBild.fill(0);
    }, "kopf"),
    verweis(1240, 796, 312, "CNN Explainer öffnen ↗", CNN_EXPLAINER),
  );

  regler("relu", 0, 8, 1, 190, 847, 350, () => mSchub, (v) => {
    mSchub = v;
  });

  gruppe.schichten.push(verweis(48, 836, 372, "Vergleich: CNN Explainer (englisch) ↗", CNN_EXPLAINER));
  wahlKnoepfe("schichten", [[true, "nach dem Training"], [false, "vor dem Training"]], 812, 88, 166, () => sGelernt, (v) => {
    laeuft = false;
    sGelernt = v;
    sGehe(sSchicht);
  });

  wahlKnoepfe("netze", NETZE.map((n, i) => [i, n.name.replace("-B0", "")]), 820, 134, 118, () => bWahl, (i) => {
    laeuft = false;
    bZeigt = NETZE.length;
    bWahl = i;
  });
  regler("netze", 8, 256, 8, 48, 684, 292, () => bKanaele, (v) => {
    bKanaele = v;
  });

  bestuecken("fomo", 660, ["Eng beieinander", fEng]);
  regler("fomo", 10, 95, 5, 624, 620, 432, () => Math.round(fSchwelle * 100), (v) => {
    fSchwelle = v / 100;
  });

  bestuecken("yolo", 660);
  regler("yolo", 5, 95, 5, 624, 620, 432, () => Math.round(ySchwelle * 100), (v) => {
    laeuft = false;
    ySchritt = 99;
    ySchwelle = v / 100;
  });
  regler("yolo", 5, 95, 5, 624, 696, 432, () => Math.round(yGrenze * 100), (v) => {
    laeuft = false;
    ySchritt = 99;
    yGrenze = v / 100;
  });

  wahlKnoepfe("treffer", [["yolo", "YOLO"], ["fomo", "FOMO"]], 564, 132, 232, () => tVerfahren, (id) => {
    tVerfahren = id;
  });
  regler("treffer", 0, 100, 5, 564, 210, 360, () => tStoerung, (v) => {
    tStoerung = v;
    tListe = [];
  });
  regler("treffer", 5, 95, 1, 564, 266, 360, () => Math.round(tSchwelle * 100), (v) => {
    laeuft = false;
    tSchwelle = v / 100;
  });
  regler("treffer", 2, 40, 1, 1100, 494, 452, () => tBand, (v) => {
    tBand = v;
  });
}

function zeige(el, an) {
  const soll = an ? "" : "none";
  if (el.elt.style.display !== soll) {
    el.elt.style.display = soll;
  }
}

// wird in jedem Frame aufgerufen
function aktualisiereUi() {
  beschrifte(ui.lauf, laeuft ? "❚❚ Anhalten" : "▶ Abspielen");
  klasse(ui.lauf, "aktiv", !laeuft);
  aktualisiereBeispielReiter(thema, false);
  for (const [el, id, lies] of ui.wahl) {
    klasse(el, "aktiv", id === lies());
  }
  for (const id of Object.keys(gruppe)) {
    for (const el of gruppe[id]) {
      zeige(el, id === thema);
    }
  }
  for (const [el, lies] of ui.regler) {
    if (Number(el.value()) !== lies()) {
      el.value(lies());
    }
  }
}
