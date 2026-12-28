/* Projektweg: führt in sechs Phasen (CRISP-DM) durch das Projekt.
   Alle Inhalte stehen in content/projektweg.json, hier wird nur gezeichnet.
   Adressen: projektweg.html (Übersicht), projektweg.html#phase3 (Phase 3).
   Projekt und Haken bleiben im localStorage dieses Browsers. */
(function () {
  'use strict';

  const KAPITEL_FARBE = {
    A: 'bg-teal', B: 'bg-plum', C: 'bg-ink-soft', D: 'bg-accent-2',
    E: 'bg-green', F: 'bg-accent', G: 'bg-accent'
  };
  const SPEICHER = 'datenkrake-projektweg-v1';
  // Figur im Hintergrund je Spur und Phase, sonst die Krake (Bilder in index.css)
  const FIGUREN = {
    ton: { 2: 'arduino', 3: 'akustik', 6: 'arduino' },
    video: { 2: 'arduino', 6: 'arduino' },
    prozess: { 2: 'plc', 3: 'plc' },
  };

  // Kurze Namen für den kleinen Umlauf in der Seitenleiste
  const KURZ = ['Ziel', 'Sammeln', 'Vorbereiten', 'Modell', 'Prüfen', 'Betrieb'];
  // Mittelpunkte der sechs Kreise in der Seitenleiste, im Uhrzeigersinn ab oben
  const ORTE = [[120, 26], [200, 80], [200, 184], [120, 238], [40, 184], [40, 80]];

  const SPUREN = {};
  let PHASEN = [];
  let spur = 'ton';
  let erledigt = {};
  let letztePhase = 0;
  let ardAnleitung = '';   // steht auch in Kapitel D
  try {
    const z = JSON.parse(localStorage.getItem(SPEICHER) || '{}') || {};
    spur = z.spur || 'ton';
    erledigt = z.erledigt || {};
    letztePhase = z.phase || 0;
  } catch (e) { /* ohne Speicher geht es auch */ }

  function merken() {
    try {
      localStorage.setItem(SPEICHER, JSON.stringify({ spur, erledigt, phase: letztePhase }));
    } catch (e) { /* siehe oben */ }
  }
  const schluessel = (p, i) => `${spur}-${p.nr}-${i}`;
  const stand = (p) => p[spur].aufgaben.filter((_, i) => erledigt[schluessel(p, i)]).length;
  const fertig = (p) => p[spur].aufgaben.length > 0 && stand(p) === p[spur].aufgaben.length;
  const aussen = (url) => `href="${url}" target="_blank" rel="noopener"`;

  function spurWahl() {
    return `<div class="pw-spur" role="group" aria-label="Projekt wählen">${Object.entries(SPUREN).map(([id, s]) =>
      `<button type="button" data-spur="${id}" aria-pressed="${id === spur}"><span class="pw-spur-icon">${s.icon}</span><span><b>${s.name}</b><small>${s.kurz}</small></span></button>`).join('')}</div>`;
  }

  // Kleiner Umlauf in der Seitenleiste: p ist die geöffnete Phase
  function ring(p) {
    return `<div class="pw-ring">
      <svg viewBox="0 0 240 280" aria-hidden="true"><defs><marker id="pwPfeil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z"/></marker></defs>
        ${[[145, 42, 173, 62], [200, 122, 200, 157], [174, 202, 147, 221], [94, 222, 67, 203], [40, 157, 40, 122], [66, 63, 93, 43]].map(([a, b, c, e]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${e}" marker-end="url(#pwPfeil)"/>`).join('')}
        <text x="120" y="138" text-anchor="middle">Daten</text></svg>
      ${PHASEN.map((q, i) => `<a href="#phase${q.nr}" title="${q.nr} · ${q.name}" aria-label="Phase ${q.nr}: ${q.name}${fertig(q) ? ', erledigt' : ''}" style="--farbe:${q.farbe}; left:${ORTE[i][0]}px; top:${ORTE[i][1]}px" ${p === q ? 'aria-current="page"' : ''}><span class="pw-nav-nr">${fertig(q) ? '✓' : q.nr}</span><span>${KURZ[i]}</span></a>`).join('')}
    </div>`;
  }

  function start() {
    const naechste = PHASEN.find((p) => !fertig(p)) || PHASEN[0];
    const begonnen = PHASEN.some((p) => stand(p) > 0);
    return `<section class="pw-start">
      <div class="pw-held">
        <h1>Euer Weg durch das Projekt</h1>
        <p class="hero-lead">Die sechs Phasen von <a href="index.html">CRISP-DM</a> führen euch von der ersten Frage bis zum laufenden System. In jeder Phase lest ihr etwas nach, probiert es aus und setzt es dann im Projekt um.</p>
      </div>
      <h2 class="pw-zwischen">Welches Projekt macht ihr?</h2>
      ${spurWahl()}
      <h2 class="pw-zwischen">${SPUREN[spur].icon} ${SPUREN[spur].frage}</h2>
      <div class="pw-umlauf">
      <i class="pw-bogen pw-bogen-1"></i><i class="pw-bogen pw-bogen-3"></i><i class="pw-bogen pw-bogen-4"></i><i class="pw-bogen pw-bogen-6"></i>
      <div class="pw-mitte"><b>↻ CRISP-DM ist ein Kreislauf</b>Ihr dürft und sollt zurückspringen, wenn etwas nicht passt.
        <a class="pw-los" href="#phase${naechste.nr}">${begonnen ? 'Weiter' : 'Los geht es'} mit Phase ${naechste.nr} →</a></div>
      <ol class="pw-weg">${PHASEN.map((p) => `<li style="--farbe:${p.farbe}"><a href="#phase${p.nr}">
        <span class="pw-nr">${fertig(p) ? '✓' : p.nr}</span>
        <b>${p.name}</b><small>${p.englisch}</small>
        <span class="pw-ergebnis">${p[spur].ergebnis ? `Ergebnis: ${p[spur].ergebnis}` : p.frage}</span>
        <span class="pw-stand">${p[spur].aufgaben.length ? `${stand(p)} von ${p[spur].aufgaben.length} erledigt` : 'Aufgaben folgen'}</span></a></li>`).join('')}</ol>
      </div>
    </section>`;
  }

  function phase(p) {
    const d = p[spur];
    const davor = PHASEN[p.nr - 2];
    const danach = PHASEN[p.nr];
    let nr = 0;
    return `<section class="pw-phase" style="--farbe:${p.farbe}">
      <div class="pw-kopf"><span class="pw-nr">${p.nr}</span><div><h1>${p.name}</h1><small>${p.englisch} · ${SPUREN[spur].icon} ${SPUREN[spur].name}</small></div></div>
      <p class="pw-frage">${p.frage}</p>

      <div class="pw-schritt"><h2><span>${++nr}</span>Nachlesen</h2>
        <ul class="pw-lesen">${d.lesen.map((l) => l.kapitel
          ? `<li><a href="kapitel.html#${l.anker || l.kapitel}"><span class="pw-kap ${KAPITEL_FARBE[l.kapitel]}">${l.kapitel}</span>${l.text}</a></li>`
          : `<li><a ${aussen(l.link)}><span class="pw-kap pw-kap-extra">↗</span>${l.text}</a></li>`).join('')}</ul></div>

      ${d.simulation ? `<div class="pw-schritt"><h2><span>${++nr}</span>Ausprobieren</h2>
        <a class="pw-sim" ${aussen(d.simulation.link)}><img src="${d.simulation.bild}" alt="" loading="lazy" width="960" height="540">
          <span><b>${d.simulation.titel}</b>${d.simulation.text}<span class="pw-knopf">Lernsimulation öffnen ↗</span></span></a></div>` : ''}

      ${d.app ? `<div class="pw-schritt"><h2><span>${++nr}</span>App auf den Arduino bringen</h2>
        <div class="pw-app"><p><b>${d.app.titel}</b>${d.app.text}</p><a class="pw-knopf" href="${d.app.link}">${d.app.datei} herunterladen</a></div>
        <details class="pw-anleitung"><summary>Kurzanleitung: So kommt die App auf den Arduino</summary>${ardAnleitung}</details></div>` : ''}

      <div class="pw-schritt pw-tun"><h2><span>${++nr}</span>Im Projekt umsetzen</h2>
        ${d.aufgaben.length ? `<ul>${d.aufgaben.map((t, i) => `<li><label><input type="checkbox" data-tun="${schluessel(p, i)}" ${erledigt[schluessel(p, i)] ? 'checked' : ''}><span>${t}</span></label></li>`).join('')}</ul>
        <p class="pw-fertig ${fertig(p) ? 'ja' : ''}"><b>${fertig(p) ? '✓ Geschafft.' : 'Fertig, wenn ihr das habt:'}</b> ${d.ergebnis}</p>` : '<p class="pw-fertig">Die Aufgaben für diesen Weg werden noch ergänzt.</p>'}</div>

      <p class="pw-zurueck"><b>↺ Zurückspringen</b> ${p.zurueck}</p>

      <div class="pw-blaettern">
        ${davor ? `<a href="#phase${davor.nr}">← ${davor.nr} · ${davor.name}</a>` : '<a href="#start">← Übersicht</a>'}
        ${danach ? `<a class="pw-weiter" href="#phase${danach.nr}">${danach.nr} · ${danach.name} →</a>` : '<a class="pw-weiter" href="#phase1">↻ Neue Runde: 1 · Ziel klären</a>'}
      </div></section>`;
  }

  function zeichne() {
    const m = location.hash.match(/^#phase([1-6])$/);
    const p = m ? PHASEN[m[1] - 1] : null;
    if (p) {
      letztePhase = p.nr;
      merken();
    }
    document.getElementById('projektwegNav').innerHTML = p
      ? `<a href="#start"><span class="pw-nav-nr">⌂</span><span>Übersicht</span></a>${ring(p)}${spurWahl()}` : '';
    // Auf der Übersicht steht der große Umlauf, dort braucht es keine Seitenleiste
    document.querySelector('.pw-layout').classList.toggle('pw-ohne-leiste', !p);
    document.getElementById('pwInhalt').innerHTML = p ? phase(p) : start();
    // Die Kapitelkacheln stehen nur auf der Übersicht
    document.querySelectorAll('.pw-nur-start').forEach((e) => { e.hidden = Boolean(p); });
    const figur = p && FIGUREN[spur] && FIGUREN[spur][p.nr];
    if (figur) { document.body.dataset.figur = figur; } else { delete document.body.dataset.figur; }
    document.title = p ? `Phase ${p.nr} · ${p.name} – Datenkrake` : 'Datenkrake – Projektweg';
  }

  function springe() {
    const ziel = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (ziel) { ziel.scrollIntoView({ block: 'start' }); } else { window.scrollTo(0, 0); }
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-spur]');
    if (b) {
      spur = b.dataset.spur;
      merken();
      zeichne();
      const neu = document.querySelector(`[data-spur="${spur}"]`);
      if (neu) { neu.focus({ preventScroll: true }); }
    }
  });
  document.addEventListener('change', (e) => {
    const id = e.target.dataset && e.target.dataset.tun;
    if (id) {
      erledigt[id] = e.target.checked;
      merken();
      zeichne();
      const feld = document.querySelector(`[data-tun="${id}"]`);
      if (feld) { feld.focus({ preventScroll: true }); }
    }
  });

  const lade = (pfad) => fetch(pfad).then((res) => {
    if (!res.ok) { throw new Error(`${pfad}: ${res.status}`); }
    return res.text();
  });
  Promise.all([lade('content/projektweg.json'), lade('content/ard-anleitung.html')])
    .then(([json, anleitung]) => {
      const daten = JSON.parse(json);
      ardAnleitung = anleitung;
      daten.spuren.forEach((s) => { SPUREN[s.id] = s; });
      PHASEN = daten.phasen;
      if (!SPUREN[spur]) { spur = daten.spuren[0].id; }
      window.addEventListener('hashchange', () => { zeichne(); springe(); });
      zeichne();
      if (location.hash.length > 1) { springe(); }
    })
    .catch((err) => {
      document.getElementById('pwInhalt').textContent = `Der Projektweg konnte nicht geladen werden: ${err.message}`;
    });
})();
