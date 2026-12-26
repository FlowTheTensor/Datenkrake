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

  wahlKnoepfe("lernen", Object.entries(L_TEMPO), 48, 834, 176, () => lTempo, (id) => {
    lTempo = id;
  });
  wahlKnoepfe("lernen", [["start", "vor dem Training"], ["jetzt", "jetziger Stand"]], 984, 424, 180, () => lStand, (id) => {
    lStand = id;
  });
  gruppe.lernen.push(knopf(1376, 424, 176, "Neues Bild", lNeuesBild, "primaer"));

  const kerne = Object.keys(Q_KERNE).map((id) => [id, Q_KERNE[id].name]);
  for (let i = 0; i < 4; i++) {
    wahlKnoepfe("faltung", kerne.slice(i * 2, i * 2 + 2), 1160, 128 + i * 38, 192, () => qArt, qKernWaehlen);
  }
  ui.kern = Array.from({ length: 10 }, (_, i) => {
    const el = i < 9 ? platziere(createInput(""), 1160 + (i % 3) * 68, 292 + Math.floor(i / 3) * 44, 62, "zahl") : platziere(createInput(""), 1280, 441, 78, "zahl");
    el.attribute("aria-label", i < 9 ? `Filterkern Zeile ${Math.floor(i / 3) + 1}, Spalte ${(i % 3) + 1}` : "geteilt durch");
    el.input(() => qEintragen(i, el.value()));
    el.elt.addEventListener("focus", () => el.elt.select());
    el.elt.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        el.elt.blur();
      }
    });
    gruppe.faltung.push(el);
    return el;
  });
  gruppe.faltung.push(
    knopf(886, 547, 222, "Diese Stelle vorrechnen ▶", qVorrechnen, "primaer", "klein"),
    verweis(1160, 838, 392, "CNN Explainer (englisch) ↗", CNN_EXPLAINER),
  );

  const quellen = Object.keys(O_QUELLEN).map((id) => [id, O_QUELLEN[id].name]);
  wahlKnoepfe("maxpooling", quellen.slice(0, 2), 1160, 154, 192, () => oQuelle, (id) => oEinstellen("quelle", id));
  wahlKnoepfe("maxpooling", quellen.slice(2), 1160, 192, 192, () => oQuelle, (id) => oEinstellen("quelle", id));
  wahlKnoepfe("maxpooling", Object.keys(O_ARTEN).map((id) => [id, O_ARTEN[id].name]), 1160, 266, 125, () => oArt, (id) => oEinstellen("art", id));
  regler("maxpooling", 2, 8, 1, 1160, 354, 392, () => oGroesse, (v) => oEinstellen("groesse", v));
  regler("maxpooling", 1, 8, 1, 1160, 424, 392, () => oSchritt, (v) => oEinstellen("schritt", v));
  ui.oSieger = kaestchen(1160, 474, 380, "Nur die Sieger-Pixel hervorheben", false, (v) => {
    oSieger = v;
  });
  ui.oEcht = kaestchen(1160, 508, 380, "Ergebnis in wahrer Größe zeigen", false, (v) => {
    oEcht = v;
  });
  gruppe.maxpooling.push(ui.oSieger, ui.oEcht, knopf(886, 607, 222, "Dieses Quadrat vorrechnen ▶", oVorrechnen, "primaer", "klein"));

  gruppe.ueberblick.push(knopf(1348, 89, 214, "Neue Szene würfeln", szeneWuerfeln, "primaer", "klein"));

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
  regler("netze", 8, 256, 8, 624, 682, 240, () => bKanaele, (v) => {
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
  // Eingabefelder nachführen, außer in das Feld wird gerade getippt
  ui.kern.forEach((el, i) => {
    const soll = String(i < 9 ? qKern[i] : qTeiler).replace(".", ",");
    if (document.activeElement !== el.elt && el.value() !== soll) {
      el.value(soll);
    }
  });
  for (const [el, wert] of [[ui.oSieger, oSieger], [ui.oEcht, oEcht]]) {
    if (el.checked() !== wert) {
      el.checked(wert);
    }
  }
  for (const [el, lies] of ui.regler) {
    if (Number(el.value()) !== lies()) {
      el.value(lies());
    }
  }
}
