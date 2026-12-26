(async function loadPageContent() {
  'use strict';

  /* Jede Seite sagt mit <body data-seite="…">, welche Bausteine sie braucht.
     Kopf (Navigation) und Fuß sind auf allen Seiten gleich. */
  const KAPITEL = [
    'content/thema-projekt.html',  // A
    'content/thema-crispdm.html',  // B
    'content/thema-e.html',        // C
    'content/thema-b.html',        // D
    'content/thema-c.html',        // E
    'content/thema-ml.html',       // F
    'content/thema-a.html'         // G
  ];
  const SEITEN = {
    start:     { inhalt: [['mainContent', 'content/crispdm-start.html']], skripte: ['crispdm-start.js'] },
    projektweg: { inhalt: [['mainContent', 'content/projektweg.html'], ['mainContent', 'content/hero.html']],
                 skripte: ['projektweg.js'] },
    kapitel:   { inhalt: KAPITEL.map((pfad) => ['mainContent', pfad]),
                 skripte: ['kapitel.js'] },
    quiz:      { inhalt: [['mainContent', 'content/quiz.html']], skripte: [] },
    glossar:   { inhalt: [['mainContent', 'content/glossar.html']], skripte: [] },
    werkzeuge: { inhalt: [['mainContent', 'content/werkzeuge.html']], skripte: [] }
  };

  const seite = document.body.dataset.seite || 'start';
  const plan = SEITEN[seite] || SEITEN.start;
  const fragments = [['kopf', 'content/kopf.html'], ...plan.inhalt, ['fuss', 'content/fuss.html']];

  try {
    const texte = await Promise.all(fragments.map(async ([, path]) => {
      const response = await fetch(path, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`${path}: ${response.status}`);
      }
      return response.text();
    }));
    fragments.forEach(([targetId], i) => {
      document.getElementById(targetId).insertAdjacentHTML('beforeend', texte[i]);
    });

    // Bausteine, die auf mehreren Seiten stehen: <div data-einfuegen="content/….html"></div>
    await Promise.all([...document.querySelectorAll('[data-einfuegen]')].map(async (platz) => {
      const response = await fetch(platz.dataset.einfuegen, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`${platz.dataset.einfuegen}: ${response.status}`);
      }
      platz.innerHTML = await response.text();
    }));

    window.zeichneFarbschemaKnoepfe();

    document.querySelectorAll('.topnav a[data-seite]').forEach((a) => {
      if (a.dataset.seite === seite) a.setAttribute('aria-current', 'page');
    });

    // Reihenfolge zählt: index.js liefert den Quiz-Stand, den die anderen Skripte lesen.
    for (const src of ['index.js', ...plan.skripte, 'glossar.js']) {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      document.body.appendChild(script);
    }
  } catch (error) {
    document.body.insertAdjacentHTML(
      'beforeend', `<p class="content-error">Seiteninhalte konnten nicht geladen werden: ${error.message}</p>`
    );
  }
})();
