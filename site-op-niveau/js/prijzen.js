// Rekenhulp op prijzen.html. © 2026 Op Niveau
'use strict';
(function () {
  const f = document.getElementById('rekenhulp');
  if (!f) return;
  const uit = document.getElementById('uitkomst');
  function reken() {
    const apps = [...f.querySelectorAll('input[name=app]:checked')].map(i => i.value);
    const plan = f.querySelector('input[name=plan]:checked').value;
    const n = parseInt(f.querySelector('input[name=kinderen]:checked').value, 10);
    const per = plan === 'jaar' ? 'per jaar' : 'per maand';
    if (!apps.length) { uit.innerHTML = '<p class="zacht">Kies een of meer apps.</p>'; return; }
    const r = gezinsprijs(apps, plan, n);
    const regels = r.perKind.map((c, i) => '<li>' + (i + 1) + 'e kind: ' + euro(c) + (i ? ' (' + Math.round(TARIEVEN.korting[i] * 100) + '% korting)' : '') + '</li>').join('');
    const combi = apps.includes('rekenen') && apps.includes('taal') ? '<p class="klein zacht">Rekenen + Taal samen: combinatiekorting verwerkt.</p>' : '';
    uit.innerHTML = '<span class="on-label">Totaal ' + per + '</span><span class="totaal on-cijfers">' + euro(r.totaal) + '</span>' +
      '<ul class="on-cijfers">' + regels + '</ul>' + combi +
      '<p class="klein zacht">De eerste ' + TARIEVEN.proefDagen + ' dagen zijn gratis.</p>';
  }
  f.addEventListener('change', reken);
  reken();
})();
