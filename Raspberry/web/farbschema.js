/* Helles und dunkles Farbschema. Wird im <head> geladen, damit die Seite nicht erst hell aufblitzt.
   Die Wahl gilt gemeinsam mit den Lernsimulationen (gleicher localStorage-Schlüssel).
   Ohne eigene Wahl zählt die Einstellung des Geräts. Die dunklen Farben stehen am Ende von index.css. */
(function () {
  'use strict';
  var SCHLUESSEL = 'jps-lernsituationen-farbschema';
  var MOND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  var SONNE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>';
  var wurzel = document.documentElement;
  var geraet = window.matchMedia('(prefers-color-scheme: dark)');

  function gespeichert() {
    try { return localStorage.getItem(SCHLUESSEL); } catch (e) { return null; }
  }

  function anwenden(dunkel) {
    wurzel.classList.toggle('dunkelmodus', dunkel);
    wurzel.dataset.theme = dunkel ? 'dark' : 'light';   // liest der 3D-Zwilling
    zeichneKnoepfe();
  }

  function zeichneKnoepfe() {
    var dunkel = wurzel.classList.contains('dunkelmodus');
    var titel = dunkel ? 'Zum hellen Farbschema wechseln' : 'Zum dunklen Farbschema wechseln';
    document.querySelectorAll('.farbschema-knopf').forEach(function (k) {
      k.innerHTML = dunkel ? SONNE : MOND;
      k.title = titel;
      k.setAttribute('aria-label', titel);
    });
  }

  function ausEinstellung() {
    var v = gespeichert();
    anwenden(v === 'dunkel' || (v !== 'hell' && geraet.matches));
  }

  ausEinstellung();
  geraet.addEventListener('change', ausEinstellung);
  window.addEventListener('storage', function (e) { if (e.key === SCHLUESSEL) ausEinstellung(); });   // anderer Tab
  window.addEventListener('pageshow', ausEinstellung);                                                // Zurück-Knopf
  document.addEventListener('DOMContentLoaded', zeichneKnoepfe);
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.farbschema-knopf')) return;
    var dunkel = !wurzel.classList.contains('dunkelmodus');
    try { localStorage.setItem(SCHLUESSEL, dunkel ? 'dunkel' : 'hell'); } catch (f) { /* gilt dann bis zum Neuladen */ }
    anwenden(dunkel);
  });
  window.zeichneFarbschemaKnoepfe = zeichneKnoepfe;   // content-loader.js: nach dem Laden der Navigation
})();
