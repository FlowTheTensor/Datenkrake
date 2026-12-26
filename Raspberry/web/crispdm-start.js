/* Startseite: Auswahl der Datenart und Zuordnungsaufgabe zu CRISP-DM.
   Die Textblöcke stehen in content/zuordnung.json, Namen und Farben der Phasen in content/projektweg.json.
   Zuordnen geht mit Ziehen, mit Antippen von Block und Phase oder mit den Knöpfen 1 bis 6 am Block.
   Die gewählte Datenart teilt sich die Seite mit projektweg.js (localStorage). */
(function () {
  'use strict';

  // Phasen und Lernpfade standen früher auf der Startseite: alte Links weiterleiten
  if (/^#(phase[1-6]|lernpfade|lp-schritt-\d+)$/.test(location.hash)) {
    location.replace(`projektweg.html${location.hash}`);
    return;
  }

  const SPEICHER = 'datenkrake-projektweg-v1';
  const spurenFeld = document.getElementById('csSpuren');
  const feld = document.getElementById('csAufgabe');

  let spuren = [];
  let phasen = [];
  let daten = null;
  let spur = null;
  let bloecke = [];      // { id, text, phase (richtig, 1 bis 6), platz (0 = Vorrat), stand }
  let gewaehlt = null;

  function gespeichert() {
    try {
      return JSON.parse(localStorage.getItem(SPEICHER) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function mischen(liste) {
    for (let i = liste.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste;
  }

  function neu() {
    const alle = daten.aufgaben[spur].flatMap((texte, i) => texte.map((text, k) => ({ id: `${i + 1}${k}`, text, phase: i + 1, platz: 0, stand: '' })));
    bloecke = mischen(alle);
    gewaehlt = null;
  }

  function zeichneSpuren() {
    spurenFeld.innerHTML = `<div class="pw-spur" role="group" aria-label="Datenart wählen">${spuren.map((s) =>
      `<button type="button" data-spur="${s.id}" aria-pressed="${s.id === spur}"><span class="pw-spur-icon">${s.icon}</span><span><b>${s.name}</b><small>${s.kurz}</small></span></button>`).join('')}</div>`;
  }

  function blockHtml(b) {
    const fest = b.stand === 'richtig';
    const aktiv = gewaehlt === b.id;
    return `<div class="cs-block ${b.stand} ${aktiv ? 'gewaehlt' : ''}" data-block="${b.id}" draggable="${!fest}">
      ${fest ? `<span class="cs-text">✓ ${b.text}</span>` : `<button type="button" class="cs-text" aria-pressed="${aktiv}">${b.text}</button>`}
      ${b.stand === 'falsch' ? `<p class="cs-tipp"><b>Noch nicht.</b> ${daten.hinweise[b.phase - 1]}</p>` : ''}
      ${aktiv ? `<div class="cs-nummern">In Phase ${phasen.map((p) => `<button type="button" data-nach="${p.nr}" style="--farbe:${p.farbe}" aria-label="In Phase ${p.nr}, ${p.name}">${p.nr}</button>`).join('')}</div>` : ''}
    </div>`;
  }

  function zeichne() {
    if (!spur) {
      feld.innerHTML = '';
      return;
    }
    const s = spuren.find((x) => x.id === spur);
    const vorrat = bloecke.filter((b) => b.platz === 0);
    const richtig = bloecke.filter((b) => b.stand === 'richtig').length;
    const geprueft = bloecke.some((b) => b.stand);
    const geschafft = richtig === bloecke.length;
    feld.innerHTML = `<h2 class="pw-zwischen" id="aufgabe">${s.icon} Welcher Schritt gehört in welche Phase?</h2>
      <p class="cs-anleitung"><b>${s.frage}</b> Ein Team hat dieses Projekt schon gemacht, aber seine Notizen sind durcheinandergeraten.
        Zieht jede Notiz in die passende Phase. Oder tippt sie an und wählt dann die Phase. In jede Phase gehören zwei Notizen.</p>
      ${geschafft ? '' : `<div class="cs-vorrat ${vorrat.length ? '' : 'leer'}" data-ziel="0">${vorrat.length ? vorrat.map(blockHtml).join('') : 'Alle Notizen sind verteilt. Prüft jetzt eure Lösung.'}</div>`}
      <div class="cs-ziele">${phasen.map((p) => `<div class="cs-ziel ${gewaehlt ? 'bereit' : ''}" data-ziel="${p.nr}" style="--farbe:${p.farbe}">
        <h3><span class="pw-nr">${p.nr}</span>${p.name}</h3>${bloecke.filter((b) => b.platz === p.nr).map(blockHtml).join('')}</div>`).join('')}</div>
      ${geschafft
        ? `<div class="cs-fertig"><p><b>✓ Alles richtig.</b> Ihr kennt jetzt die sechs Phasen. Im Projektweg macht ihr diese Schritte selbst.</p>
            <div class="cs-fuss" style="margin:0"><a class="pw-los" href="projektweg.html">Zum Projektweg ${s.name} →</a><button type="button" class="cs-neu" data-neu>Noch einmal</button></div></div>`
        : `<div class="cs-fuss"><button type="button" class="pw-los" data-pruefen ${vorrat.length ? 'disabled' : ''}>Prüfen</button>
            <span>${geprueft ? `${richtig} von ${bloecke.length} richtig` : `${bloecke.length - vorrat.length} von ${bloecke.length} verteilt`}</span>
            <a class="cs-direkt" href="projektweg.html">Direkt zum Projektweg ${s.name} →</a></div>`}`;
  }

  function lege(id, platz) {
    const b = bloecke.find((x) => x.id === id);
    if (!b || b.stand === 'richtig') { return; }
    if (b.platz !== platz) { b.stand = ''; }
    b.platz = platz;
    gewaehlt = null;
    zeichne();
  }

  function waehleSpur(id) {
    spur = id;
    try {
      localStorage.setItem(SPEICHER, JSON.stringify({ ...gespeichert(), spur }));
    } catch (e) { /* ohne Speicher geht es auch */ }
    neu();
    zeichneSpuren();
    zeichne();
    spurenFeld.querySelector(`[data-spur="${id}"]`).focus({ preventScroll: true });
  }

  spurenFeld.addEventListener('click', (e) => {
    const b = e.target.closest('[data-spur]');
    if (b && b.dataset.spur !== spur) { waehleSpur(b.dataset.spur); }
  });

  feld.addEventListener('click', (e) => {
    const nach = e.target.closest('[data-nach]');
    const block = e.target.closest('[data-block]');
    const ziel = e.target.closest('[data-ziel]');
    if (e.target.closest('[data-neu]')) {
      neu();
      zeichne();
    } else if (e.target.closest('[data-pruefen]')) {
      bloecke.forEach((b) => { b.stand = b.platz === b.phase ? 'richtig' : 'falsch'; });
      gewaehlt = null;
      zeichne();
    } else if (nach) {
      lege(gewaehlt, Number(nach.dataset.nach));
    } else if (block && e.target.closest('button.cs-text')) {
      gewaehlt = gewaehlt === block.dataset.block ? null : block.dataset.block;
      zeichne();
      feld.querySelector(`[data-block="${block.dataset.block}"] .cs-text`).focus({ preventScroll: true });
    } else if (gewaehlt && ziel) {
      lege(gewaehlt, Number(ziel.dataset.ziel));
    }
  });

  feld.addEventListener('dragstart', (e) => {
    const b = e.target.closest('[data-block]');
    if (b) {
      e.dataTransfer.setData('text/plain', b.dataset.block);
      e.dataTransfer.effectAllowed = 'move';
    }
  });
  feld.addEventListener('dragover', (e) => {
    const ziel = e.target.closest('[data-ziel]');
    feld.querySelectorAll('.drueber').forEach((z) => { if (z !== ziel) { z.classList.remove('drueber'); } });
    if (ziel) {
      e.preventDefault();
      ziel.classList.add('drueber');
    }
  });
  feld.addEventListener('dragend', () => {
    feld.querySelectorAll('.drueber').forEach((z) => z.classList.remove('drueber'));
  });
  feld.addEventListener('drop', (e) => {
    const ziel = e.target.closest('[data-ziel]');
    if (ziel) {
      e.preventDefault();
      lege(e.dataTransfer.getData('text/plain'), Number(ziel.dataset.ziel));
    }
  });

  const lade = (pfad) => fetch(pfad).then((res) => {
    if (!res.ok) { throw new Error(`${pfad}: ${res.status}`); }
    return res.json();
  });
  Promise.all([lade('content/projektweg.json'), lade('content/zuordnung.json')])
    .then(([weg, zuordnung]) => {
      spuren = weg.spuren;
      phasen = weg.phasen;
      daten = zuordnung;
      zeichneSpuren();
    })
    .catch((err) => {
      feld.textContent = `Die Aufgabe konnte nicht geladen werden: ${err.message}`;
    });
})();
