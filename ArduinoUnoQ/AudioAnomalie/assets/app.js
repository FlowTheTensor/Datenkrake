// KI-Datensammler Audio – Oberfläche im Browser
// Der Browser fragt das Board regelmäßig nach dem Zustand (Pegel, Scores …)
// und schickt Befehle (Aufnehmen, Hochladen …) über kleine Web-Schnittstellen (API).

const $ = (id) => document.getElementById(id);

let modus = "aufnehmen";
let beschaeftigt = false;      // läuft gerade eine Aufnahme oder ein Countdown?
let serieStopp = false;
let scoreSeq = 0;              // letzte abgeholte Score-Nummer
let scoreVerlauf = [];         // [Zeit, Score] der letzten 60 s
let schwelle = 1.0;

// ---------- Hilfsfunktionen ----------

function zeigeMeldung(text, gut = false) {
  const m = $("meldung");
  m.textContent = text;
  m.className = "meldung" + (gut ? " gut" : "");
  clearTimeout(zeigeMeldung.t);
  zeigeMeldung.t = setTimeout(() => m.classList.add("hidden"), gut ? 4000 : 10000);
}

// Ruft eine Schnittstelle auf dem Board auf. Fehler werden als Meldung gezeigt.
async function api(pfad, daten = null, methode = null) {
  const opt = { method: methode || (daten ? "POST" : "GET") };
  if (daten) {
    opt.headers = { "Content-Type": "application/json" };
    opt.body = JSON.stringify(daten);
  }
  let antwort;
  try {
    antwort = await fetch(pfad, opt);
  } catch (e) {
    throw new Error("Keine Verbindung zum Board. Läuft die App noch?");
  }
  let json = {};
  try { json = await antwort.json(); } catch (e) { /* keine JSON-Antwort */ }
  if (!antwort.ok || json.ok === false) {
    throw new Error(json.fehler || json.detail || `Fehler ${antwort.status} vom Board`);
  }
  return json;
}

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

// Name der Verwendung für die Anzeige
function splitName(s) {
  return { training: "Training", testing: "Test", abgezweigt: "Test, abgezweigt" }[s] || s;
}

function sekunden(s) {
  return s < 60 ? `${s.toFixed(1)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
}

// ---------- Reiter ----------

// Reiter: 1. Aufnahme, 2. Training, 3. Anwenden, Einstellungen.
// Nur im Reiter "Anwenden" hört das Modell zu (Modus "erkennen"), sonst ist der Modus "aufnehmen".
const REITER = ["aufnahme", "training", "anwenden", "einstellungen"];
let reiter = "aufnahme";

async function zeigeReiter(name) {
  if (beschaeftigt && name !== "aufnahme") { zeigeMeldung("Bitte warten, bis die Aufnahme fertig ist."); return; }
  reiter = name;
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x.dataset.tab === name));
  REITER.forEach((t) => $("tab-" + t).classList.toggle("hidden", t !== name));
  if (name === "einstellungen") ladeEinstellungen();
  if (name === "training") ladeTraining();
  if (name === "anwenden") {
    await fuelleModellWahl();
    await setzeModus("erkennen");
  } else if (modus !== "aufnehmen") {
    await setzeModus("aufnehmen");
  }
}
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => zeigeReiter(b.dataset.tab)));

// ---------- Modus Aufnehmen | Erkennen (auf dem Board) ----------

async function setzeModus(neu) {
  try {
    await api("/api/modus", { modus: neu });
    modus = neu;
    if (neu === "erkennen") { scoreVerlauf = []; dateiPunkte = []; fuellePruefListe(); ladeLiveBild(); }
  } catch (e) {
    // z. B. noch kein Modell: im Reiter Anwenden als Hinweis zeigen
    if (neu === "erkennen") $("anwenden-info").innerHTML = "❌ " + e.message;
    else zeigeMeldung(e.message);
  }
}

// ---------- Reiter Anwenden: Modell auswählen ----------

let wahlModelle = [];

async function fuelleModellWahl() {
  const sel = $("anwenden-modell");
  try {
    const r = await api("/api/modelle");
    wahlModelle = r.modelle;
    sel.innerHTML = "";
    if (!r.modelle.length) {
      sel.innerHTML = "<option value=''>Noch kein Modell trainiert</option>";
      $("anwenden-info").innerHTML = "Noch kein Modell. Bitte zuerst im Reiter <b>2. Training</b> trainieren.";
      return;
    }
    // bestes Modell (höchste Trennschärfe) zuerst
    [...r.modelle].sort((a, b) => (b.auc ?? -1) - (a.auc ?? -1)).forEach((m) => {
      const o = document.createElement("option");
      o.value = m.id;
      o.textContent = `${m.vorverarbeitung} + ${m.verfahren}` + (m.auc !== null && m.auc !== undefined ? ` (AUC ${m.auc})` : "");
      sel.append(o);
    });
    sel.value = r.aktiv || "";
    zeigeModellInfo();
  } catch (e) { zeigeMeldung(e.message); }
}

function zeigeModellInfo() {
  const m = wahlModelle.find((x) => x.id === $("anwenden-modell").value);
  if (!m) { $("anwenden-info").textContent = "Bitte ein Modell auswählen."; return; }
  const z = (v, s = "") => (v === null || v === undefined ? "–" : v + s);
  $("anwenden-info").innerHTML = `Trainiert am ${m.zeit} · ${m.param_name}: ${m.param} · ${m.merkmale} Merkmale · ` +
    `Trennschärfe (AUC): <b>${z(m.auc)}</b> · Fehlalarme: <b>${z(m.fehlalarme, " %")}</b> · Treffer: <b>${z(m.treffer, " %")}</b>`;
}

$("anwenden-modell").onchange = async () => {
  const id = $("anwenden-modell").value;
  if (!id) return;
  try {
    await api("/api/modell/aktiv", { id });
    zeigeModellInfo();
    if (modus !== "erkennen") await setzeModus("erkennen");
    scoreVerlauf = []; dateiPunkte = [];
    $("pruef-ergebnis").textContent = "";
    await ladeLiveBild();
    zeigeMeldung("Modell gewechselt.", true);
  } catch (e) { zeigeMeldung(e.message); }
};

// ---------- Aufnehmen ----------

async function countdown(sek = 3) {
  const c = $("countdown");
  c.classList.remove("hidden");
  for (let i = sek; i > 0; i--) { c.textContent = i; await warte(700); }
  c.textContent = "🎙️ Aufnahme …";
}

async function eineAufnahme() {
  await countdown();
  try {
    const r = await api("/api/aufnehmen", {
      label: $("label").value, split: $("split").value, dauer: parseFloat($("dauer").value),
    });
    if (r.warnung) zeigeMeldung(r.warnung);
    zeigeAufnahmeOben(r);
    ladeAufnahmen();
    return true;
  } catch (e) {
    zeigeMeldung(e.message);
    return false;
  } finally {
    $("countdown").classList.add("hidden");
  }
}

async function aufnehmen() {
  if (beschaeftigt || modus !== "aufnehmen") return;
  beschaeftigt = true;
  sperreKnoepfe(true);
  await eineAufnahme();
  beschaeftigt = false;
  sperreKnoepfe(false);
}

async function serie() {
  if (beschaeftigt || modus !== "aufnehmen") return;
  const anzahl = parseInt($("serie-anzahl").value) || 1;
  const pause = (parseFloat($("serie-pause").value) || 0) * 1000;
  beschaeftigt = true; serieStopp = false;
  sperreKnoepfe(true);
  $("btn-serie-stopp").classList.remove("hidden");
  for (let i = 1; i <= anzahl && !serieStopp; i++) {
    zeigeMeldung(`Serie: Aufnahme ${i} von ${anzahl}`, true);
    if (!(await eineAufnahme())) break;
    if (i < anzahl) await warte(pause);
  }
  $("btn-serie-stopp").classList.add("hidden");
  beschaeftigt = false;
  sperreKnoepfe(false);
}

function sperreKnoepfe(an) {
  ["btn-aufnehmen", "btn-serie", "btn-import"].forEach((id) => $(id).disabled = an);
}

$("btn-aufnehmen").onclick = aufnehmen;
$("btn-serie").onclick = serie;
$("btn-serie-stopp").onclick = () => { serieStopp = true; };
document.addEventListener("keydown", (e) => {
  const tag = document.activeElement.tagName;
  if (e.code === "Space" && tag !== "INPUT" && tag !== "SELECT" && tag !== "BUTTON"
      && reiter === "aufnahme") {
    e.preventDefault();
    aufnehmen();
  }
});

// Kleine Wellenform in ein Canvas zeichnen
function zeichneWelle(canvas, werte) {
  const g = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#5b5852";
  const breite = w / Math.max(werte.length, 1);
  werte.forEach((v, i) => {
    const hoehe = Math.max(1, v * h);
    g.fillRect(i * breite, (h - hoehe) / 2, Math.max(1, breite - 0.5), hoehe);
  });
}

function aufnahmeZeile(f, welle, warnung) {
  const z = document.createElement("div");
  z.className = "aufnahme";
  const cv = document.createElement("canvas");
  cv.width = 180; cv.height = 36;
  const name = document.createElement("span");
  name.className = "name";
  name.textContent = `${f.label} · ${f.split === "training" ? "Training" : "Test"} · ${f.dauer} s`;
  name.title = f.pfad;
  const play = document.createElement("button");
  play.textContent = "▶ Abspielen";
  play.onclick = () => new Audio("/api/audio?pfad=" + encodeURIComponent(f.pfad)).play()
    .catch(() => zeigeMeldung("Abspielen ging nicht."));
  const del = document.createElement("button");
  del.textContent = "🗑 Löschen";
  del.onclick = async () => {
    if (!confirm("Diese Aufnahme wirklich löschen?")) return;
    try { await api("/api/loeschen", { pfad: f.pfad }); z.remove(); ladeAufnahmen(); }
    catch (e) { zeigeMeldung(e.message); }
  };
  z.append(cv, name, play, del);
  if (warnung) {
    const w = document.createElement("div");
    w.className = "warn"; w.textContent = "⚠ " + warnung;
    z.append(w);
  }
  if (welle) zeichneWelle(cv, welle);
  else api("/api/welle?pfad=" + encodeURIComponent(f.pfad)).then((r) => zeichneWelle(cv, r.welle)).catch(() => {});
  return z;
}

function zeigeAufnahmeOben(r) {
  const liste = $("liste");
  liste.prepend(aufnahmeZeile(r, r.welle, r.warnung));
}

let alleDateien = [];
async function ladeAufnahmen() {
  try {
    const r = await api("/api/aufnahmen");
    alleDateien = r.dateien;
    // Zähler
    const tb = $("zaehler");
    tb.innerHTML = "";
    const labels = Object.keys(r.zaehler);
    if (!labels.length) tb.innerHTML = '<tr><td colspan="3" class="klein">Noch keine Aufnahmen.</td></tr>';
    labels.forEach((l) => {
      const c = r.zaehler[l];
      const tr = document.createElement("tr");
      tr.innerHTML = `<td></td><td>${c.training} · ${sekunden(c.training_dauer)}</td><td>${c.testing} · ${sekunden(c.testing_dauer)}</td>`;
      tr.firstChild.textContent = l;
      tb.append(tr);
    });
    // Liste (neueste oben, höchstens 30 mit Wellenform)
    const sortiert = [...r.dateien].sort((a, b) => b.name.localeCompare(a.name)).slice(0, 30);
    const liste = $("liste");
    liste.innerHTML = "";
    if (!sortiert.length) liste.innerHTML = '<p class="klein">Noch keine Aufnahmen.</p>';
    sortiert.forEach((f) => liste.append(aufnahmeZeile(f)));
    if (r.dateien.length > 30) liste.insertAdjacentHTML("beforeend", `<p class="klein">… und ${r.dateien.length - 30} ältere Aufnahmen.</p>`);
  } catch (e) { zeigeMeldung(e.message); }
}

// ---------- Import (ZIP oder WAV) ----------

$("btn-import").onclick = async () => {
  const dateien = [...$("import-datei").files];
  if (!dateien.length) { zeigeMeldung("Bitte zuerst eine .zip- oder .wav-Datei auswählen."); return; }
  const status = $("import-status");
  let neu = 0, doppelt = 0, fehler = [];
  for (const [i, d] of dateien.entries()) {
    status.textContent = `Importiere ${i + 1} von ${dateien.length}: ${d.name} …`;
    const q = new URLSearchParams({ name: d.name, label: $("label").value, split: $("split").value });
    try {
      // Die Datei wird direkt als Inhalt der Anfrage geschickt
      const antwort = await fetch("/api/import?" + q, { method: "POST", body: d });
      const r = await antwort.json().catch(() => ({}));
      if (!antwort.ok || r.ok === false) throw new Error(r.fehler || `Fehler ${antwort.status}`);
      neu += r.neu; doppelt += r.doppelt; fehler.push(...r.fehler);
    } catch (e) { fehler.push(`${d.name}: ${e.message}`); }
  }
  status.textContent = `✅ ${neu} Aufnahmen importiert` + (doppelt ? `, ${doppelt} waren schon da` : "") + "."
    + (fehler.length ? ` ❌ Probleme: ${fehler.join(" · ")}` : "");
  if (fehler.length) zeigeMeldung("Beim Import gab es Probleme. Details unter „Aufnahmen sichern und übertragen“.");
  $("import-datei").value = "";
  ladeAufnahmen();
};

// ---------- Erkennen ----------

const kurve = $("kurve");
function zeichneKurve() {
  const g = kurve.getContext("2d");
  const w = kurve.width, h = kurve.height, links = 44, unten = 22;
  const jetzt = Date.now() / 1000;
  scoreVerlauf = scoreVerlauf.filter(([t]) => t > jetzt - 60);
  const maxScore = Math.max(schwelle * 1.5, ...scoreVerlauf.map(([, s, r]) => Math.max(s, r ?? 0)), 0.5);
  const y = (s) => (h - unten) - (s / maxScore) * (h - unten - 10);
  const x = (t) => links + ((t - (jetzt - 60)) / 60) * (w - links - 10);
  g.clearRect(0, 0, w, h);
  // Achsen und Beschriftung
  g.strokeStyle = "#dde3e4"; g.fillStyle = "#55666b"; g.font = "12px system-ui";
  for (let i = 0; i <= 4; i++) {
    const v = maxScore * i / 4;
    g.beginPath(); g.moveTo(links, y(v)); g.lineTo(w - 10, y(v)); g.stroke();
    g.fillText(v.toFixed(2), 4, y(v) + 4);
  }
  [60, 45, 30, 15, 0].forEach((s) => g.fillText(s ? `-${s} s` : "jetzt", x(jetzt - s) - 14, h - 5));
  // Schwelle
  g.strokeStyle = "#c81e3a"; g.setLineDash([6, 4]); g.lineWidth = 2;
  g.beginPath(); g.moveTo(links, y(schwelle)); g.lineTo(w - 10, y(schwelle)); g.stroke();
  g.setLineDash([]);
  // Einzelne Fenster (grau, dünn) – nur sichtbar, wenn geglättet wird
  if (glaettung > 1) {
    g.strokeStyle = "#b8c2c4"; g.lineWidth = 1; g.beginPath();
    scoreVerlauf.forEach(([t, , r], i) => (i ? g.lineTo(x(t), y(r)) : g.moveTo(x(t), y(r))));
    g.stroke();
  }
  // Score-Kurve (bei Glättung: Mittelwert der letzten Fenster)
  g.strokeStyle = "#1d1d1c"; g.lineWidth = 2; g.beginPath();
  scoreVerlauf.forEach(([t, s], i) => (i ? g.lineTo(x(t), y(s)) : g.moveTo(x(t), y(s))));
  g.stroke();
  scoreVerlauf.forEach(([t, s]) => {
    g.fillStyle = s >= schwelle ? "#c81e3a" : "#348054";
    g.beginPath(); g.arc(x(t), y(s), 2.5, 0, 7); g.fill();
  });
}

// Glättung: über wie viele Fenster der Score gemittelt wird
let glaettung = 1;
let glaettungGeaendert = 0;
function setzeGlaettungRegler(n) {
  glaettung = n;
  $("glaettung").value = n;
  $("glaettung-wert").textContent = n === 1 ? "aus" : `${n} Fenster`;
}
$("glaettung").oninput = () => {
  glaettungGeaendert = Date.now();
  setzeGlaettungRegler(parseInt($("glaettung").value));
  clearTimeout(setzeGlaettungRegler.t);
  setzeGlaettungRegler.t = setTimeout(() => api("/api/glaettung", { glaettung }).catch((e) => zeigeMeldung(e.message)), 300);
};

function zeigeAmpel() {
  const letzter = scoreVerlauf.length ? scoreVerlauf[scoreVerlauf.length - 1] : null;
  const ampel = $("ampel");
  if (!letzter || Date.now() / 1000 - letzter[0] > 5) {
    ampel.className = "ampel grau";
    $("ampel-text").textContent = "Wartet …";
    $("score-gross").textContent = "–";
    return;
  }
  const rot = letzter[1] >= schwelle;
  ampel.className = "ampel" + (rot ? " rot" : "");
  $("ampel-text").textContent = rot ? "Auffällig" : "Normal";
  $("score-gross").textContent = letzter[1].toFixed(3);
}

let schwelleTimer;
let schwelleGeaendert = 0;   // Zeitpunkt der letzten Änderung am Regler
$("schwelle").oninput = () => {
  schwelleGeaendert = Date.now();
  schwelle = parseFloat($("schwelle").value);
  $("schwelle-wert").textContent = schwelle.toFixed(2);
  zeichneKurve(); zeigeAmpel();
  clearTimeout(schwelleTimer);
  schwelleTimer = setTimeout(() => api("/api/schwelle", { schwelle }).catch((e) => zeigeMeldung(e.message)), 300);
};

function setzeSchwelleRegler(v) {
  schwelle = v;
  const r = $("schwelle");
  if (v > parseFloat(r.max)) r.max = Math.ceil(v * 2);
  r.value = v;
  $("schwelle-wert").textContent = v.toFixed(2);
}

$("btn-normalwert").onclick = async () => {
  try {
    await api("/api/normalwert", {});
    $("normalwert").textContent = "Messung läuft. Bitte nur den Normalbetrieb laufen lassen …";
  } catch (e) { zeigeMeldung(e.message); }
};

let warNormal = false;
function zeigeNormalwert(n) {
  const el = $("normalwert");
  $("btn-normalwert").disabled = n.laeuft;
  if (n.laeuft) { el.textContent = `Messung läuft: noch ${n.rest} s. Bitte nur den Normalbetrieb laufen lassen.`; }
  else if (warNormal && n.ergebnis) {
    if (n.ergebnis.fehler) { el.textContent = "❌ " + n.ergebnis.fehler; zeigeMeldung(n.ergebnis.fehler); }
    else {
      const e = n.ergebnis;
      el.innerHTML = `Mittelwert: <b>${e.mittel}</b> · Höchster Wert: <b>${e.max}</b> (${e.anzahl} Messungen)<br>
        Vorschlag für die Schwelle: <b>${e.vorschlag}</b> <button id="btn-vorschlag">Übernehmen</button>`;
      $("btn-vorschlag").onclick = () => {
        setzeSchwelleRegler(e.vorschlag);
        api("/api/schwelle", { schwelle: e.vorschlag }).then(() => zeigeMeldung("Schwelle übernommen.", true))
          .catch((x) => zeigeMeldung(x.message));
      };
    }
  }
  warNormal = n.laeuft;
}

function zeigeAuffaellig(liste) {
  const ul = $("auffaellig");
  ul.innerHTML = "";
  if (!liste.length) { ul.innerHTML = '<li class="klein">Noch keine.</li>'; return; }
  liste.forEach((a) => {
    const li = document.createElement("li");
    li.textContent = `${a.zeit} Uhr – Score ${a.score}`;
    ul.append(li);
  });
}

// ---------- Datei prüfen ----------

async function fuellePruefListe() {
  try {
    const r = await api("/api/aufnahmen");
    const sel = $("pruef-datei");
    sel.innerHTML = "";
    if (!r.dateien.length) sel.innerHTML = "<option value=''>Keine Aufnahmen vorhanden</option>";
    [...r.dateien].sort((a, b) => b.name.localeCompare(a.name)).forEach((f) => {
      const o = document.createElement("option");
      o.value = f.pfad;
      o.textContent = `${f.label} · ${f.split === "training" ? "Training" : "Test"} · ${f.name}`;
      sel.append(o);
    });
  } catch (e) { zeigeMeldung(e.message); }
}

$("btn-pruefen").onclick = async () => {
  const pfad = $("pruef-datei").value;
  if (!pfad) return;
  const out = $("pruef-ergebnis");
  out.textContent = "Wird geprüft …";
  $("mfe-bild").classList.add("hidden");
  $("mfe-text").classList.add("hidden");
  try {
    const r = await api("/api/pruefen", { pfad });
    out.innerHTML = `<p>${r.auffaellig ? "🔴 <b>Auffällig</b>" : "🟢 <b>Normal</b>"} –
      Mittelwert <b>${r.mittel}</b>, höchster Wert <b>${r.max}</b> (Schwelle ${r.schwelle})</p>
      <p class="klein">Scores der einzelnen Fenster: ${r.scores.join(" · ")}</p>`;
    zeichneMfe(r.mfe);
    dateiPunkte = r.punkte || [];   // erscheinen als lila Rauten im Bild „Blick ins Modell“
    if (dateiPunkte.length) out.insertAdjacentHTML("beforeend",
      '<p class="klein">Die Fenster dieser Datei sind rechts im Bild „Blick ins Modell“ als lila Rauten eingezeichnet.</p>');
    $("mfe-text").textContent = `MFE-Bild: Zeit nach rechts, Tonhöhe nach oben (tief unten, hoch oben). `
      + `Hell = laut (${r.mfe_db[1]} dB), dunkel = leise (${r.mfe_db[0]} dB).`;
  } catch (e) { out.textContent = "❌ " + e.message; }
};

// MFE-Spektrogramm zeichnen: jede Spalte ist ein Zeitstück, jede Zeile ein Mel-Band
function zeichneMfe(bild) {
  const cv = $("mfe-bild");
  if (!bild || !bild.length) return;
  const g = cv.getContext("2d");
  const spalten = bild.length, zeilen = bild[0].length;
  const bw = cv.width / spalten, bh = cv.height / zeilen;
  bild.forEach((spalte, x) => spalte.forEach((v, y) => {
    // Farbverlauf von dunkelblau (leise) über türkis zu gelb (laut)
    const r = Math.round(255 * Math.max(0, v * 1.6 - 0.6));
    const gr = Math.round(40 + 200 * v);
    const b = Math.round(120 + 100 * (1 - v));
    g.fillStyle = `rgb(${r},${gr},${b})`;
    g.fillRect(x * bw, cv.height - (y + 1) * bh, bw + 0.5, bh + 0.5);
  }));
  cv.classList.remove("hidden");
  $("mfe-text").classList.remove("hidden");
}

// ---------- Modellbild: Punkte, Score-Landkarte und was das Verfahren "sieht" ----------

let ansicht = null;           // Modell, das im Reiter "Modell" angezeigt wird ({id, ergebnis, bild})
let live = null;              // aktives Modell für "Erkennen"
let liveId = "";
let dateiPunkte = [];         // Punkte der zuletzt geprüften Datei
const FARBEN = ["#e65100", "#c62828", "#6a1b9a", "#1565c0", "#795548", "#ad1457"];
const CLUSTER_FARBEN = ["#348054", "#00838f", "#9e9d24", "#558b2f", "#00695c", "#827717", "#33691e", "#4e342e"];

// Was im Bild zu sehen ist – je Verfahren
const BILD_TEXT = {
  gmm: "<b>Ellipsen</b> = Glockenkurven des GMM (Ringe bei Mahalanobis-Abstand 1, 2, 3). Ihre Form zeigt, in welche Richtung der Normalbetrieb stark oder wenig schwankt.",
  kmeans: "<b>Kreuze</b> = Mitten der Gruppen (C1, C2 …). Die Trainingspunkte sind nach ihrer Gruppe eingefärbt. Gemessen wird der Abstand zur nächsten Mitte in „Gruppen-Radien“.",
  knn: "Im Reiter Anwenden führen <b>Linien</b> vom aktuellen Geräusch zu seinen nächsten Nachbarn im Training. Lange Linien = so etwas wurde noch nie gehört.",
  iforest: "Im Reiter Anwenden zeigt das Bild, wie <b>ein Zufallsbaum</b> das Bild zerschneidet, bis das aktuelle Geräusch allein in einem Kasten liegt. Wenige Schnitte = auffällig.",
  ocsvm: "<b>Ringe</b> = Stützvektoren: die Randpunkte des Trainings, die die Grenze festlegen. Die Grenze selbst siehst du als Übergang von Grün zu Gelb in der Landkarte.",
  autoencoder: "Hier zählt nicht der Ort im Bild, sondern wie gut das Netz die Merkmale <b>wiederherstellen</b> kann. Im Reiter Anwenden siehst du Original und Rekonstruktion.",
  pca: "Hier zählt, wie gut sich die Merkmale aus wenigen Richtungen <b>wiederherstellen</b> lassen. Im Reiter Anwenden siehst du Original und Rekonstruktion.",
};

function versteckeErgebnis() {
  $("ergebnis-karte").classList.add("hidden");
  $("ergebnis-leer").classList.remove("hidden");
}

async function ladeAnsicht(id = "") {
  try {
    ansicht = await api("/api/modell" + (id ? "?id=" + encodeURIComponent(id) : ""));
    zeigeErgebnis();
  } catch (e) {
    ansicht = null;
    versteckeErgebnis();
  }
}

async function ladeLiveBild() {
  try {
    live = await api("/api/modell");
    liveId = live.id;
    const e = live.ergebnis;
    $("live-modellname").textContent = `${e.vorverarbeitung_name} + ${e.verfahren_name}`;
  } catch (e) {
    live = null;
    $("live-modellname").textContent = "–";
  }
}

// Normalbetrieb (Test) blau, Fehlerfälle in Warnfarben
function farbeGruppe(bild, gr) {
  if (gr.label === bild.normal_label) return "#1565c0";
  const andere = [...new Set(bild.gruppen.filter((x) => x.label !== bild.normal_label).map((x) => x.label))];
  return FARBEN[andere.indexOf(gr.label) % FARBEN.length];
}

function legende(bild) {
  let html = `<span><i style="background:#348054"></i>Training „${bild.normal_label}“</span>`;
  bild.gruppen.forEach((gr) => {
    html += `<span><i style="background:${farbeGruppe(bild, gr)}"></i>${gr.label} (${splitName(gr.split)})</span>`;
  });
  html += `<span><i style="background:#dff0e0;border:1px solid #9ccc9f"></i>Landkarte: normal</span>`;
  html += `<span><i style="background:#f6c9c4;border:1px solid #e08c84"></i>Landkarte: auffällig (Score ≥ 1)</span>`;
  return html;
}

// Farbe der Score-Landkarte: grün (0) -> gelb (1) -> rot (ab 2)
function landkartenFarbe(v) {
  if (v < 1) return `rgba(${Math.round(150 + 90 * v)},${Math.round(215 - 5 * v)},${Math.round(155 - 40 * v)},0.45)`;
  const t = Math.min(1, v - 1);
  return `rgba(${Math.round(240 - 10 * t)},${Math.round(210 - 120 * t)},${Math.round(115 - 30 * t)},0.5)`;
}

// Zeichnet das Modellbild. extra = {spur, punkt, auffaellig, datei, erkl}
function zeichneModellbild(cv, bild, extra = {}) {
  const g = cv.getContext("2d");
  const w = cv.width, h = cv.height, rand = 20;
  g.clearRect(0, 0, w, h);
  if (!bild) return;

  // 1. Bildausschnitt: alle Punkte (und bei GMM die Ellipsen) sollen hineinpassen
  const alle = [...bild.training];
  bild.gruppen.forEach((gr) => alle.push(...gr.punkte));
  (bild.ellipsen || []).forEach((k) => { alle.push([k.x - 2 * k.a, k.y - 2 * k.a], [k.x + 2 * k.a, k.y + 2 * k.a]); });
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  alle.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  const dx = (x1 - x0) * 0.1 || 1, dy = (y1 - y0) * 0.1 || 1;
  x0 -= dx; x1 += dx; y0 -= dy; y1 += dy;
  const s = Math.min((w - 2 * rand) / (x1 - x0), (h - 2 * rand) / (y1 - y0));  // gleicher Maßstab für x und y
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const px = (x) => w / 2 + (x - cx) * s;
  const py = (y) => h / 2 - (y - cy) * s;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // 2. Score-Landkarte im Hintergrund
  const L = bild.landkarte;
  if (L) {
    const zw = (L.x1 - L.x0) / (L.nx - 1), zh = (L.y1 - L.y0) / (L.ny - 1);
    L.werte.forEach((v, i) => {
      const gx = L.x0 + (i % L.nx) * zw, gy = L.y0 + Math.floor(i / L.nx) * zh;
      g.fillStyle = landkartenFarbe(v);
      g.fillRect(px(gx - zw / 2), py(gy + zh / 2), zw * s + 1, zh * s + 1);
    });
  }

  // Achsen
  g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(rand, py(0)); g.lineTo(w - rand, py(0)); g.moveTo(px(0), rand); g.lineTo(px(0), h - rand); g.stroke();
  g.fillStyle = "#6b7b7e"; g.font = "11px system-ui";
  g.fillText("PCA-Achse 1 →", w - 95, py(0) - 4);
  g.fillText("↑ PCA-Achse 2", px(0) + 4, rand + 8);

  // 3. Punkte: Training (grün bzw. Gruppenfarbe bei K-Means), andere Gruppen
  const punkt = (x, y, r, farbe) => { g.fillStyle = farbe; g.beginPath(); g.arc(px(x), py(y), r, 0, 7); g.fill(); };
  g.globalAlpha = 0.6;
  bild.training.forEach(([x, y], i) => {
    const c = bild.training_gruppe ? CLUSTER_FARBEN[bild.training_gruppe[i] % CLUSTER_FARBEN.length] : "#348054";
    punkt(x, y, 2.5, c);
  });
  g.globalAlpha = 0.8;
  bild.gruppen.forEach((gr) => gr.punkte.forEach(([x, y]) => punkt(x, y, 3, farbeGruppe(bild, gr))));
  g.globalAlpha = 1;

  // 4. Was das Verfahren "weiß"
  (bild.ellipsen || []).forEach((k, i) => {        // GMM: Glocken als Ellipsen
    [1, 2, 3].forEach((d) => {
      g.strokeStyle = "#5b5852";
      g.globalAlpha = 0.25 + 0.75 * Math.min(1, k.gewicht * 2) * (d === 1 ? 1 : 0.6);
      g.lineWidth = d === 1 ? 2 : 1;
      g.setLineDash(d === 1 ? [] : [5, 4]);
      g.beginPath();
      g.ellipse(px(k.x), py(k.y), d * k.a * s, d * k.b * s, -k.winkel, 0, 2 * Math.PI);
      g.stroke();
    });
    g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = "#1d1d1c"; g.font = "bold 12px Inter, system-ui";
    g.fillText(`G${i + 1}`, px(k.x) + 4, py(k.y) - 4);
    g.beginPath(); g.arc(px(k.x), py(k.y), 3, 0, 7); g.fill();
  });
  (bild.zentren || []).forEach(([x, y], i) => {   // K-Means: Mitten als Kreuze
    const X = px(x), Y = py(y);
    g.strokeStyle = "#1d1d1c"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(X - 7, Y - 7); g.lineTo(X + 7, Y + 7); g.moveTo(X + 7, Y - 7); g.lineTo(X - 7, Y + 7); g.stroke();
    g.fillStyle = "#1d1d1c"; g.font = "bold 12px system-ui";
    g.fillText(`C${i + 1}`, X + 9, Y - 6);
  });

  (bild.stuetzvektoren || []).forEach(([x, y]) => {   // One-Class-SVM: Stützvektoren als Ringe
    g.strokeStyle = "#1d1d1c"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(px(x), py(y), 5, 0, 7); g.stroke();
  });

  // 5. Isolation Forest live: Schnitte eines Baumes und der Kasten, in dem der Punkt allein ist
  const e = extra.erkl;
  if (e && e.art === "iforest" && e.schnitte) {
    g.strokeStyle = "rgba(106,27,154,0.75)"; g.lineWidth = 1.5;
    e.schnitte.forEach(([[ax, ay], [bx, by]]) => {
      g.beginPath(); g.moveTo(clamp(px(ax), 0, w), clamp(py(ay), 0, h)); g.lineTo(clamp(px(bx), 0, w), clamp(py(by), 0, h)); g.stroke();
    });
    const [kx0, kx1, ky0, ky1] = e.kasten;
    g.fillStyle = "rgba(106,27,154,0.15)";
    g.fillRect(clamp(px(kx0), 0, w), clamp(py(ky1), 0, h), clamp(px(kx1), 0, w) - clamp(px(kx0), 0, w), clamp(py(ky0), 0, h) - clamp(py(ky1), 0, h));
  }

  // 6. Geprüfte Datei (lila Rauten)
  (extra.datei || []).forEach(([x, y]) => {
    const X = clamp(px(x), 6, w - 6), Y = clamp(py(y), 6, h - 6);
    g.fillStyle = "#8e24aa";
    g.beginPath(); g.moveTo(X, Y - 6); g.lineTo(X + 6, Y); g.lineTo(X, Y + 6); g.lineTo(X - 6, Y); g.fill();
  });

  // 7. Live: Spur, Linien zu den Nachbarn (k-NN) und aktueller Punkt
  const spur = extra.spur || [];
  if (spur.length) {
    g.strokeStyle = "#9aa5a8"; g.lineWidth = 1.5; g.beginPath();
    spur.forEach(([x, y], i) => {
      const X = clamp(px(x), 4, w - 4), Y = clamp(py(y), 4, h - 4);
      i ? g.lineTo(X, Y) : g.moveTo(X, Y);
    });
    g.stroke();
  }
  if (extra.punkt) {
    const [x, y] = extra.punkt;
    const X = clamp(px(x), 8, w - 8), Y = clamp(py(y), 8, h - 8);
    if (e && e.nachbarn_2d) {
      g.strokeStyle = "#e65100"; g.lineWidth = 1.5;
      e.nachbarn_2d.forEach(([nx, ny]) => { g.beginPath(); g.moveTo(X, Y); g.lineTo(px(nx), py(ny)); g.stroke(); });
      e.nachbarn_2d.forEach(([nx, ny]) => punkt(nx, ny, 4, "#e65100"));
    }
    g.fillStyle = extra.auffaellig ? "#c81e3a" : "#1d1d1c";
    g.beginPath(); g.arc(X, Y, 7, 0, 7); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
    if (X !== px(x) || Y !== py(y)) { g.fillStyle = "#c81e3a"; g.font = "12px system-ui"; g.fillText("außerhalb", X - 25, Y - 12); }
  }
}

// Balken für Abstände (GMM, K-Means, k-NN)
function balken(werte, namen, naechste, max, einheit) {
  return werte.map((d, i) => `
    <div class="abstand${i === naechste ? " naechste" : ""}">
      <span style="width:44px">${namen(i)}</span>
      <div class="balken"><div style="width:${Math.min(100, 100 * d / max).toFixed(0)}%"></div></div>
      <span style="width:84px">${einheit(d)}</span>
    </div>`).join("");
}

// Original und Rekonstruktion als zwei Linien (Autoencoder, PCA)
function zeichneRekonstruktion(cv, e, namen) {
  const g = cv.getContext("2d");
  const w = cv.width, h = cv.height, n = e.original.length;
  g.clearRect(0, 0, w, h);
  const alle = [...e.original, ...e.rekonstruktion];
  const lo = Math.min(...alle, -3), hi = Math.max(...alle, 3);
  const x = (i) => 6 + (i / Math.max(n - 1, 1)) * (w - 12);
  const y = (v) => h - 6 - ((v - lo) / (hi - lo)) * (h - 12);
  // Fehler als rote Balken
  g.fillStyle = "rgba(211,47,47,0.25)";
  e.original.forEach((v, i) => {
    const a = y(v), b = y(e.rekonstruktion[i]);
    g.fillRect(x(i) - 2, Math.min(a, b), 4, Math.abs(a - b));
  });
  [[e.original, "#1d1d1c"], [e.rekonstruktion, "#b87a1c"]].forEach(([reihe, farbe]) => {
    g.strokeStyle = farbe; g.lineWidth = 1.5; g.beginPath();
    reihe.forEach((v, i) => (i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))));
    g.stroke();
  });
  // die 3 größten Abweichungen benennen
  const fehler = e.original.map((v, i) => [Math.abs(v - e.rekonstruktion[i]), i]).sort((a, b) => b[0] - a[0]).slice(0, 3);
  return fehler.map(([f, i]) => `${namen[i] || "Merkmal " + (i + 1)} (${f.toFixed(1)})`).join(", ");
}

// Erklärt das aktuelle Geräusch je Verfahren (rechts neben dem Bild)
function erklaereLive(e, bild) {
  const box = $("live-erklaerung");
  const rek = $("rek-bild");
  rek.classList.toggle("hidden", !(e && e.art === "rekonstruktion"));
  if (!e) { box.innerHTML = '<p class="klein">Wartet auf Geräusch …</p>'; return; }
  if (e.art === "gmm") {
    const dmin = e.abstaende[e.naechste];
    box.innerHTML = `<p><b>Mahalanobis-Abstand</b> zu jeder Glocke (in Glockenbreiten, mit allen Merkmalen gerechnet):</p>` +
      balken(e.abstaende, (i) => `G${i + 1}`, e.naechste, Math.max(...e.abstaende, bild.d_p99 * 1.5), (d) => `d = ${d.toFixed(1)}`) +
      `<p>Nächste Glocke: <b>G${e.naechste + 1}</b>, Abstand <b>${dmin.toFixed(1)}</b>. Im Training meist um <b>${bild.d_median}</b>, fast nie über <b>${bild.d_p99}</b>. ` +
      (dmin > bild.d_p99 ? "<b style='color:#c81e3a'>→ weiter weg als fast alle Trainingsfenster.</b>" : "→ im üblichen Bereich.") + `</p>` +
      `<p class="klein">Warum nicht 1? Mit ${bild.dimensionen} Merkmalen summieren sich kleine Abweichungen: Auch normale Punkte liegen etwa ` +
      `√${bild.dimensionen} ≈ ${Math.sqrt(bild.dimensionen).toFixed(0)} Glockenbreiten weg. Deshalb vergleicht das Modell mit den Trainingsdaten.</p>`;
  } else if (e.art === "kmeans") {
    const dmin = e.abstaende[e.naechste];
    box.innerHTML = `<p><b>Abstand zu jeder Gruppenmitte</b>, gemessen in Gruppen-Radien (1 = Rand der Gruppe):</p>` +
      balken(e.abstaende, (i) => `C${i + 1}`, e.naechste, Math.max(...e.abstaende, 2), (d) => `${d.toFixed(2)} Radien`) +
      `<p>Nächste Gruppe: <b>C${e.naechste + 1}</b>. ` + (dmin <= 1 ? "Das Geräusch liegt <b>innerhalb</b> der Gruppe." :
        `Das Geräusch liegt <b style="color:#c81e3a">${dmin.toFixed(1)}-mal so weit</b> weg wie der Rand der Gruppe.`) + `</p>`;
  } else if (e.art === "knn") {
    const mittel = e.distanzen.reduce((a, b) => a + b, 0) / e.distanzen.length;
    box.innerHTML = `<p><b>Abstand zu den ${e.distanzen.length} ähnlichsten Trainingsfenstern</b> (orange Linien im Bild):</p>` +
      balken(e.distanzen, (i) => `N${i + 1}`, -1, Math.max(...e.distanzen, 1), (d) => d.toFixed(2)) +
      `<p>Mittlerer Abstand: <b>${mittel.toFixed(2)}</b>. Je größer, desto weniger ähnelt das Geräusch allem, was im Training vorkam.</p>` +
      `<p class="klein">Die Linien zeigen auf die Nachbarn im 2D-Schatten. Gesucht wurden sie aber mit allen Merkmalen – darum können sie im Bild weiter weg wirken.</p>`;
  } else if (e.art === "iforest") {
    box.innerHTML = `<p><b>Schnitte bis zur Isolation</b> (Mittel über alle Bäume): <b>${e.tiefe}</b></p>` +
      `<p>Normale Trainingsfenster brauchen im Mittel <b>${e.tiefe_training}</b> Schnitte. ` +
      (e.tiefe < e.tiefe_training * 0.8 ? "<b style='color:#c81e3a'>Dieses Geräusch ist deutlich schneller isoliert → ungewöhnlich.</b>" : "Das ist ähnlich viel → eher normal.") + `</p>` +
      `<p class="klein">Das Bild zeigt einen Baum, der auf den 2 Bildachsen gelernt hat: ${e.schnitte.length} Schnitte (lila Linien), bis das Geräusch allein im lila Kasten liegt.</p>`;
  } else if (e.art === "ocsvm") {
    const innen = e.grenzabstand >= 0;
    box.innerHTML = `<p><b>Abstand zur Grenze</b>: <b style="color:${innen ? "#348054" : "#c81e3a"}">${e.grenzabstand}</b></p>` +
      `<p>${innen ? "Positiv: Das Geräusch liegt <b>innerhalb</b> der Grenze um den Normalbetrieb."
        : "Negativ: Das Geräusch liegt <b style='color:#c81e3a'>außerhalb</b> der Grenze."}</p>` +
      `<p class="klein">Die Grenze wird von ${e.stuetzvektoren} Stützvektoren festgelegt (Ringe im Bild). Gerechnet wird mit allen Merkmalen.</p>`;
  } else if (e.art === "rekonstruktion") {
    const groesste = zeichneRekonstruktion(rek, e, bild.merkmal_namen || []);
    const mse = e.original.reduce((a, v, i) => a + (v - e.rekonstruktion[i]) ** 2, 0) / e.original.length;
    box.innerHTML = `<p><b>Original</b> (schwarz) und <b>Rekonstruktion</b> (orange) aller ${e.original.length} Merkmale. Rot = Fehler.</p>` +
      `<p>Mittlerer quadratischer Fehler: <b>${mse.toFixed(3)}</b>. Größte Abweichungen: ${groesste}.</p>`;
  }
}

function zeigeLive(daten) {
  if (!live) return;
  const l = daten.letzter;
  zeichneModellbild($("live-bild"), live.bild, {
    spur: daten.spur, punkt: l ? l.punkt : null, datei: dateiPunkte,
    auffaellig: l ? l.score >= schwelle : false, erkl: l,
  });
  erklaereLive(l, live.bild);
}

// ---------- Modell trainieren und vergleichen ----------

let trainingInfo = null;

async function ladeTraining() {
  try {
    const t = await api("/api/training");
    trainingInfo = t;
    const e = t.einstellungen;
    const fuelle = (sel, eintraege, wert) => {
      sel.innerHTML = "";
      Object.entries(eintraege).forEach(([k, v]) => {
        const o = document.createElement("option"); o.value = k; o.textContent = v.name; sel.append(o);
      });
      sel.value = wert;
    };
    fuelle($("t-vorv"), t.vorverarbeitungen, e.vorverarbeitung);
    fuelle($("t-verf"), t.verfahren, e.verfahren);
    $("t-label").value = e.label;
    $("t-fenster").value = e.fenster_ms;
    $("t-schritt").value = e.schritt_ms;
    $("t-filter").value = e.anzahl_filter;
    $("t-test").value = e.test_anteil;
    auswahlGeaendert();
    zeigeTrainingStatusText(t);
    await ladeVergleich();
    if (!ansicht) { await ladeAnsicht(); zeigeVergleich(); }
  } catch (e) { zeigeMeldung(e.message); }
}

// Erklärungen und Parameter passend zur Auswahl anzeigen
function auswahlGeaendert() {
  if (!trainingInfo) return;
  const vorv = trainingInfo.vorverarbeitungen[$("t-vorv").value];
  const verf = trainingInfo.verfahren[$("t-verf").value];
  $("t-vorv-text").textContent = vorv.erklaerung;
  $("t-verf-text").textContent = verf.erklaerung;
  $("t-filter-feld").classList.toggle("hidden", !vorv.nutzt_filter);
  $("t-param-name").textContent = verf.param;
  const p = $("t-param");
  p.min = verf.min; p.max = verf.max;
  p.value = trainingInfo.einstellungen.verfahren_params[$("t-verf").value] ?? verf.standard;
}
$("t-vorv").onchange = auswahlGeaendert;
$("t-verf").onchange = auswahlGeaendert;

function zeigeTrainingStatusText(t) {
  const fehler = t.modell_fehler || "";
  document.querySelectorAll(".btn-trainieren").forEach((b) => (b.disabled = t.laeuft || fehler.includes("scikit")));
  $("training-status").textContent = fehler ? "❌ " + fehler
    : (t.meldung ? (t.fehler ? "⚠ " : t.laeuft ? "⏳ " : "✅ ") + t.meldung : "");
}

document.querySelectorAll(".btn-trainieren").forEach((b) => b.addEventListener("click", async () => {
  try {
    const r = await api("/api/training", {
      umfang: b.dataset.umfang, label: $("t-label").value,
      vorverarbeitung: $("t-vorv").value, verfahren: $("t-verf").value,
      fenster_ms: parseInt($("t-fenster").value), schritt_ms: parseInt($("t-schritt").value),
      anzahl_filter: parseInt($("t-filter").value), verfahren_param: parseInt($("t-param").value),
      test_anteil: parseInt($("t-test").value),
    });
    trainingInfo.einstellungen.verfahren_params[$("t-verf").value] = parseInt($("t-param").value);
    document.querySelectorAll(".btn-trainieren").forEach((x) => (x.disabled = true));
    $("training-status").textContent = `⏳ Training startet (${r.anzahl} Modell${r.anzahl > 1 ? "e" : ""}) …`;
  } catch (e) { zeigeMeldung(e.message); }
}));

// Vergleichstabelle aller trainierten Modelle
let modellListe = [];
let sortierung = { spalte: "auc", absteigend: true };

async function ladeVergleich() {
  let r;
  try { r = await api("/api/modelle"); } catch (e) { zeigeMeldung(e.message); return; }
  modellListe = r.modelle;
  zeigeVergleich();
  if (ansicht) zeichneRoc();
  if (r.fehler.length) zeigeMeldung("Einige Modelle sind nicht lesbar: " + r.fehler.join(" · "));
}

// Klick auf eine Spaltenüberschrift sortiert die Tabelle (nochmal klicken = andersherum)
document.querySelectorAll("#vergleich th[data-spalte]").forEach((th) => th.addEventListener("click", () => {
  const s = th.dataset.spalte;
  sortierung = sortierung.spalte === s ? { spalte: s, absteigend: !sortierung.absteigend }
    : { spalte: s, absteigend: th.dataset.typ === "zahl" && s !== "fehlalarme" && s !== "ms_fenster" && s !== "dauer_s" };
  zeigeVergleich();
}));

function zeigeVergleich() {
  const tb = $("vergleich").querySelector("tbody");
  tb.innerHTML = "";
  document.querySelectorAll("#vergleich th[data-spalte]").forEach((th) => {
    th.dataset.pfeil = th.dataset.spalte === sortierung.spalte ? (sortierung.absteigend ? "▼" : "▲") : "";
  });
  if (!modellListe.length) {
    tb.innerHTML = '<tr><td colspan="9" class="klein">Noch keine Modelle trainiert.</td></tr>';
    return;
  }
  const besteAuc = Math.max(...modellListe.map((m) => m.auc ?? -1));
  const zahl = (v, suffix = "") => (v === null || v === undefined ? "–" : v + suffix);
  const { spalte, absteigend } = sortierung;
  const sortiert = [...modellListe].sort((a, b) => {
    const va = a[spalte], vb = b[spalte];
    if (va === null || va === undefined) return 1;      // leere Werte immer nach unten
    if (vb === null || vb === undefined) return -1;
    const v = typeof va === "number" ? va - vb : String(va).localeCompare(String(vb), "de");
    return absteigend ? -v : v;
  });
  sortiert.forEach((m) => {
    const tr = document.createElement("tr");
    if (ansicht && ansicht.id === m.id) tr.classList.add("gewaehlt");
    tr.innerHTML = `<td>${m.vorverarbeitung}</td><td>${m.verfahren}<br><span class="klein">${m.param_name}: ${m.param}</span></td>
      <td>${m.merkmale}</td>
      <td class="${m.auc !== null && m.auc === besteAuc ? "beste" : ""}">${zahl(m.auc)}</td>
      <td>${zahl(m.fehlalarme, " %")}</td><td>${zahl(m.treffer, " %")}</td>
      <td>${zahl(m.ms_fenster, " ms")}</td><td>${zahl(m.dauer_s, " s")}</td>
      <td class="aktionen"></td>`;
    const akt = tr.querySelector(".aktionen");
    const knopf = (text, fn, titel) => { const b = document.createElement("button"); b.textContent = text; b.title = titel; b.onclick = fn; akt.append(b); };
    knopf("👁 Ansehen", () => ladeAnsicht(m.id).then(zeigeVergleich), "Ergebnis und Bild rechts anzeigen");
    if (m.aktiv) akt.insertAdjacentHTML("beforeend", '<span class="aktiv-marke">✓ aktiv</span>');
    else knopf("▶ Anwenden", async () => {
      try { await api("/api/modell/aktiv", { id: m.id }); zeigeMeldung("Dieses Modell wird jetzt im Reiter „3. Anwenden“ benutzt.", true); ladeVergleich(); }
      catch (e) { zeigeMeldung(e.message); }
    }, "Dieses Modell im Reiter Anwenden benutzen");
    knopf("🗑", async () => {
      if (!confirm(`Modell „${m.vorverarbeitung} + ${m.verfahren}“ löschen?`)) return;
      try {
        await api("/api/modell/loeschen", { id: m.id });
        if (ansicht && ansicht.id === m.id) { ansicht = null; versteckeErgebnis(); }
        ladeVergleich();
      } catch (e) { zeigeMeldung(e.message); }
    }, "Modell löschen");
    tr.onclick = (ev) => { if (ev.target.tagName !== "BUTTON") ladeAnsicht(m.id).then(zeigeVergleich); };
    tb.append(tr);
  });
}

// ROC-Kurve: x = Fehlalarme, y = Treffer, für jede mögliche Schwelle.
// Grau: alle anderen Modelle, schwarz: das angesehene Modell, roter Punkt: Schwelle 1,0
function zeichneRoc() {
  const cv = $("roc-bild");
  const g = cv.getContext("2d");
  const w = cv.width, h = cv.height, l = 40, u = 30, o = 10, r = 10;
  g.clearRect(0, 0, w, h);
  const x = (v) => l + v * (w - l - r);
  const y = (v) => h - u - v * (h - u - o);
  g.strokeStyle = "#dde3e4"; g.lineWidth = 1; g.fillStyle = "#55666b"; g.font = "11px system-ui";
  [0, 0.25, 0.5, 0.75, 1].forEach((v) => {
    g.beginPath(); g.moveTo(x(0), y(v)); g.lineTo(x(1), y(v)); g.moveTo(x(v), y(0)); g.lineTo(x(v), y(1)); g.stroke();
    g.fillText(`${v * 100}%`, 4, y(v) + 4);
    g.fillText(`${v * 100}%`, x(v) - 10, h - u + 14);
  });
  g.fillText("Fehlalarme →", w - 85, h - 4);
  g.save(); g.translate(10, o + 60); g.rotate(-Math.PI / 2); g.fillText("Treffer →", -40, 0); g.restore();
  // Diagonale = reines Raten
  g.setLineDash([5, 4]); g.strokeStyle = "#9aa5a8";
  g.beginPath(); g.moveTo(x(0), y(0)); g.lineTo(x(1), y(1)); g.stroke(); g.setLineDash([]);
  const linie = (kurve, farbe, breite) => {
    g.strokeStyle = farbe; g.lineWidth = breite; g.beginPath();
    kurve.forEach(([fa, tr], i) => (i ? g.lineTo(x(fa), y(tr)) : g.moveTo(x(fa), y(tr))));
    g.stroke();
  };
  modellListe.forEach((m) => { if (m.roc && (!ansicht || m.id !== ansicht.id)) linie(m.roc, "rgba(120,135,138,0.35)", 1); });
  const v = ansicht && ansicht.ergebnis.vergleich;
  if (!v || !v.roc) {
    g.fillStyle = "#55666b"; g.font = "13px system-ui";
    g.fillText("Für die ROC-Kurve fehlen Testaufnahmen „normal“ und Fehlerfälle.", l + 6, o + 20);
    return;
  }
  linie(v.roc, "#1d1d1c", 2.5);
  if (v.fehlalarme !== null && v.treffer !== null) {
    g.fillStyle = "#c81e3a";
    g.beginPath(); g.arc(x(v.fehlalarme / 100), y(v.treffer / 100), 5, 0, 7); g.fill();
    g.fillText("Schwelle 1,0", x(v.fehlalarme / 100) + 8, y(v.treffer / 100) + 4);
  }
}

// Ergebnis eines Modells: Text, Tabelle und Bild
function zeigeErgebnis() {
  const erg = ansicht.ergebnis;
  const bild = ansicht.bild;
  $("ergebnis-karte").classList.remove("hidden");
  $("ergebnis-leer").classList.add("hidden");
  $("ergebnis-titel").textContent = `Ergebnis: ${erg.vorverarbeitung_name} + ${erg.verfahren_name}` + (ansicht.aktiv ? " (aktiv)" : "");
  const p = erg.params, v = erg.vergleich || {};
  $("training-ergebnis").innerHTML =
    `Trainiert am <b>${erg.zeit}</b> mit <b>${erg.dateien}</b> Aufnahmen „${erg.normal_label}“ = <b>${erg.fenster_anzahl}</b> Fenster` +
    (erg.abgezweigt ? ` (${erg.abgezweigt} weitere Aufnahmen = ${erg.test_anteil} % zum Testen abgezweigt). ` :
      ". Nichts abgezweigt (Testanteil 0 % oder weniger als 5 Aufnahmen). ") +
    `Jedes Fenster wird zu <b>${erg.merkmale_anzahl}</b> Zahlen. Fenster ${p.fenster_ms} ms, Schritt ${p.schritt_ms} ms, ` +
    `${erg.param_name}: ${p.verfahren_param}, ${p.abtastrate} Hz. Trainingszeit: ${erg.dauer_s} s.<br>` +
    (v.auc === null || v.auc === undefined
      ? "Für die Trennschärfe fehlen Testaufnahmen „normal“ und Fehlerfälle."
      : `Trennschärfe (AUC): <b>${v.auc}</b> · Fehlalarme: <b>${v.fehlalarme ?? "–"} %</b> · Treffer: <b>${v.treffer ?? "–"} %</b>`);
  const tab = $("auswertung");
  const tb = tab.querySelector("tbody");
  tb.innerHTML = "";
  erg.auswertung.forEach((a) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td></td><td>${splitName(a.split)}</td><td>${a.fenster}</td>
      <td>${a.mittel}</td><td>${a.max}</td><td>${a.ueber_1} %</td><td><canvas width="150" height="30"></canvas></td>`;
    tr.firstChild.textContent = a.label;
    tb.append(tr);
    // kleines Balkendiagramm: wie viele Fenster hatten welchen Score?
    const cv = tr.querySelector("canvas"), g = cv.getContext("2d");
    const max = Math.max(...a.verteilung, 1), bw = cv.width / a.verteilung.length;
    a.verteilung.forEach((n, i) => {
      g.fillStyle = i >= 5 ? "#c81e3a" : "#348054";   // ab Score 1,0 rot
      const h = (n / max) * cv.height;
      g.fillRect(i * bw, cv.height - h, bw - 1, h);
    });
  });
  $("bild-verfahren-text").innerHTML = BILD_TEXT[bild.art] || "";
  $("bild-dim").textContent = bild.dimensionen;
  $("bild-erklaert").textContent = `etwa ${bild.erklaert} %`;
  $("bild-legende").innerHTML = legende(bild);
  zeichneModellbild($("modell-bild"), bild);
  zeichneRoc();
}

let warTraining = false;
function zeigeTrainingStatus(t) {
  if (t.laeuft) {
    $("training-status").textContent = "⏳ " + t.meldung;
    document.querySelectorAll(".btn-trainieren").forEach((x) => (x.disabled = true));
  } else if (warTraining) {
    // fertig: Liste, Ergebnis des zuletzt trainierten Modells und Live-Bild neu laden
    api("/api/training").then(async (info) => {
      zeigeTrainingStatusText(info);
      await ladeVergleich();
      if (info.zuletzt) { await ladeAnsicht(info.zuletzt); zeigeVergleich(); }
    });
    ladeLiveBild();
    if (t.fehler) zeigeMeldung(t.meldung); else zeigeMeldung(t.meldung, true);
  }
  warTraining = t.laeuft;
}

// ---------- Einstellungen ----------

async function ladeEinstellungen() {
  let s;
  try { s = await api("/api/einstellungen"); } catch (e) { zeigeMeldung(e.message); return; }
  const mic = $("mikrofon");
  mic.innerHTML = "";
  const namen = { Standard: "Standard-Mikrofon", USB_MIC_1: "USB-Mikrofon 1", USB_MIC_2: "USB-Mikrofon 2", USB_MIC_3: "USB-Mikrofon 3" };
  const auswahl = s.mikrofon_auswahl.includes(s.mikrofon) ? s.mikrofon_auswahl : [...s.mikrofon_auswahl, s.mikrofon];
  auswahl.forEach((m) => {
    const o = document.createElement("option");
    o.value = m; o.textContent = namen[m] || m; mic.append(o);
  });
  mic.value = s.mikrofon;
  $("abtastrate").value = String(s.abtastrate);
  $("geraete").innerHTML = (s.geraete.length ? "Angeschlossene Audiogeräte:<br>" + s.geraete.map((g) => "• " + g.replace(/</g, "&lt;")).join("<br>") : "")
    + `<br>Läuft gerade: ${s.mikrofon_laeuft.ok ? `${s.mikrofon_laeuft.name}, ${s.mikrofon_laeuft.rate} Hz` : "kein Mikrofon"}`;

  const warn = $("modell-warnung");
  if (s.modell_rate && Number(s.modell_rate) !== Number(s.abtastrate)) {
    warn.textContent = `⚠ Das trainierte Modell nutzt ${s.modell_rate} Hz, eingestellt sind ${s.abtastrate} Hz. `
      + "Die App rechnet beim Erkennen um. Besser: neu trainieren, damit alles zusammenpasst.";
    warn.classList.remove("hidden");
  } else warn.classList.add("hidden");
}

$("btn-mic-speichern").onclick = async () => {
  try {
    await api("/api/einstellungen", { mikrofon: $("mikrofon").value, abtastrate: parseInt($("abtastrate").value) });
    zeigeMeldung("Übernommen. Das Mikrofon startet neu.", true);
    setTimeout(ladeEinstellungen, 2500);
  } catch (e) { zeigeMeldung(e.message); }
};

// ---------- Regelmäßige Abfrage ----------

let fehlerGezeigt = "";
async function abfrage() {
  try {
    const s = await api(`/api/status?seit=${scoreSeq}`);
    document.querySelectorAll(".pegel-balken").forEach((b) => (b.style.width = `${Math.min(100, s.pegel * 100)}%`));
    const info = s.mikrofon_ok ? "" : "⚠ " + (s.mikrofon_fehler || "Kein Mikrofon bereit.");
    document.querySelectorAll(".mikrofon-info").forEach((p) => (p.textContent = info));
    if (s.mikrofon_fehler && s.mikrofon_fehler !== fehlerGezeigt) zeigeMeldung(s.mikrofon_fehler);
    fehlerGezeigt = s.mikrofon_fehler;
    if (s.seq < scoreSeq) scoreSeq = 0; // App wurde neu gestartet
    s.scores.forEach((p) => scoreVerlauf.push(p));
    scoreSeq = s.seq;
    if (Date.now() - schwelleGeaendert > 2000 && Math.abs(s.schwelle - schwelle) > 1e-6) {
      setzeSchwelleRegler(s.schwelle);
    }
    if (Date.now() - glaettungGeaendert > 2000 && s.glaettung !== glaettung) setzeGlaettungRegler(s.glaettung);
    zeigeTrainingStatus(s.training);
    if (modus === "erkennen") {
      zeichneKurve(); zeigeAmpel(); zeigeNormalwert(s.normalwert); zeigeAuffaellig(s.auffaelligkeiten);
      if (s.aktives_modell !== liveId) { liveId = s.aktives_modell; ladeLiveBild(); }   // anderes Modell aktiviert
      zeigeLive(s.gmm_live);
    }
  } catch (e) {
    document.querySelectorAll(".mikrofon-info").forEach((p) => (p.textContent = "⚠ " + e.message));
  }
  setTimeout(abfrage, 250);
}

// Start
(async () => {
  try {
    const s = await api("/api/status");
    if (s.modell_fehler) zeigeMeldung(s.modell_fehler);
    setzeSchwelleRegler(s.schwelle);
    // Die Seite startet immer im Reiter Aufnahme – dort hört kein Modell zu
    if (s.modus !== "aufnehmen") await setzeModus("aufnehmen");
  } catch (e) { zeigeMeldung(e.message); }
  ladeAufnahmen();
  abfrage();
})();
