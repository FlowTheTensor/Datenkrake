(function(){
  "use strict";

  /* Kapitelansicht: alle Kapitel sind geladen, sichtbar ist immer nur eines.
     Adressen: kapitel.html#D (Kapitel), kapitel.html#twin-panel (Stelle in einem Kapitel),
     kapitel.html?oeffne=archOverlayBtn#C (Kapitel zeigen und einen Knopf auslösen, z. B. ein Overlay). */

  var KAPITEL = [
    ['A','thema-projekt','Agiles Arbeiten'],
    ['B','thema-crispdm','CRISP-DM'],
    ['C','thema-e','Infrastruktur & Hardware'],
    ['D','thema-b','Daten & Kommunikation'],
    ['E','thema-c','Datenhaltung & -analyse'],
    ['F','thema-ml','Machine Learning'],
    ['G','thema-a','Agentensysteme']
  ];
  // Figur im Hintergrund, sonst die Krake (Bilder in index.css)
  var FIGUREN = { C:'arduino', D:'plc', E:'akustik' };
  var nav = document.getElementById('kapitelNav');
  var links = {};

  function el(tag, cls, text){
    var e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text != null) e.textContent = text;
    return e;
  }

  /* Seitenleiste */
  // Zurück zu der Phase des Projektwegs, aus der man gekommen ist (gemerkt von projektweg.js)
  var phase = 0;
  try { phase = (JSON.parse(localStorage.getItem('datenkrake-projektweg-v1') || '{}') || {}).phase || 0; } catch(e){}
  var zumWeg = phase ? ['projektweg.html#phase'+phase, '← Zurück zu Phase '+phase] : ['projektweg.html', '← Zum Projektweg'];
  var wegLink = el('a', 'kap-link kap-weg', zumWeg[1]);
  wegLink.href = zumWeg[0];
  nav.appendChild(wegLink);

  KAPITEL.forEach(function(k){
    var a = el('a', 'kap-link');
    a.href = '#'+k[0];
    a.appendChild(el('b', null, k[0]));
    a.appendChild(el('span', 'kap-name', k[2]));
    a.appendChild(el('span', 'kap-quiz'));
    nav.appendChild(a);
    links[k[0]] = a;
  });
  nav.appendChild(el('hr'));
  [['quiz.html','✎ Quiz gesamt'],['glossar.html','📖 Glossar']].forEach(function(l){
    var a = el('a', 'kap-link kap-extra', l[1]);
    a.href = l[0];
    nav.appendChild(a);
  });

  /* Blätterleiste unter jedem Kapitel */
  KAPITEL.forEach(function(k, i){
    var sek = document.getElementById(k[1]);
    if(!sek) return;
    sek.classList.add('kap-sektion');
    sek.dataset.kapitel = k[0];
    var leiste = el('div', 'kap-blaettern');
    var vor = KAPITEL[i-1], nach = KAPITEL[i+1];
    var zurueck = el('a', 'kap-btn' + (vor ? '' : ' leer'), vor ? '← '+vor[0]+' · '+vor[2] : '');
    if(vor) zurueck.href = '#'+vor[0];
    var quiz = el('a', 'kap-btn kap-btn-quiz', '✎ Quiz zu Kapitel '+k[0]);
    quiz.href = 'quiz.html#'+k[0];
    quiz.dataset.kap = k[0];
    var weiter = el('a', 'kap-btn kap-btn-weiter' + (nach ? '' : ' leer'), nach ? nach[0]+' · '+nach[2]+' →' : '');
    if(nach) weiter.href = '#'+nach[0];
    leiste.appendChild(zurueck);
    leiste.appendChild(quiz);
    leiste.appendChild(weiter);
    sek.appendChild(leiste);
  });

  function kapitelVon(hash){
    var ziel = decodeURIComponent((hash || '').replace(/^#/, ''));
    var k = KAPITEL.filter(function(k){ return k[0] === ziel || k[1] === ziel; })[0];
    if(k) return { kapitel: k, stelle: null };
    // Anker kann eine id oder eine Klasse sein (z. B. twin-panel)
    var stelle = ziel && (document.getElementById(ziel) || document.querySelector('.'+CSS.escape(ziel)));
    var sek = stelle && stelle.closest('.kap-sektion');
    if(sek) return { kapitel: KAPITEL.filter(function(k){ return k[0] === sek.dataset.kapitel; })[0], stelle: stelle };
    return { kapitel: KAPITEL[0], stelle: null };
  }

  function zeige(){
    var ziel = kapitelVon(location.hash);
    var k = ziel.kapitel;
    document.querySelectorAll('.kap-sektion').forEach(function(s){
      s.hidden = s.dataset.kapitel !== k[0];
    });
    Object.keys(links).forEach(function(b){
      if(b === k[0]) links[b].setAttribute('aria-current', 'page');
      else links[b].removeAttribute('aria-current');
    });
    if(FIGUREN[k[0]]) document.body.dataset.figur = FIGUREN[k[0]];
    else delete document.body.dataset.figur;
    document.title = 'Kapitel '+k[0]+' · '+k[2]+' – Datenkrake';
    if(ziel.stelle) ziel.stelle.scrollIntoView({block:'start'});
    else window.scrollTo(0, 0);
  }

  function zeigeQuiz(){
    var stand = window.datenkrakeQuizStand || {};
    KAPITEL.forEach(function(k){
      var q = stand[k[0]];
      var span = links[k[0]].querySelector('.kap-quiz');
      var knopf = document.querySelector('.kap-btn-quiz[data-kap="'+k[0]+'"]');
      if(q && q.beantwortet){
        span.textContent = q.richtig+'/'+q.gesamt;
        span.title = 'Quiz: '+q.richtig+' von '+q.gesamt+' richtig';
        span.classList.toggle('gut', q.richtig >= Math.ceil(q.gesamt * 0.7));
        if(knopf) knopf.textContent = '✎ Quiz '+k[0]+': '+q.richtig+' von '+q.gesamt+' richtig';
      } else {
        span.textContent = '';
        if(knopf) knopf.textContent = '✎ Quiz zu Kapitel '+k[0]+' ('+(q ? q.gesamt : '')+' Fragen)';
      }
    });
  }

  window.addEventListener('hashchange', zeige);
  document.addEventListener('quiz-stand', zeigeQuiz);
  zeige();
  zeigeQuiz();

  var oeffne = new URLSearchParams(location.search).get('oeffne');
  if(oeffne){
    var knopf = document.getElementById(oeffne);
    if(knopf) knopf.click();
  }
})();
