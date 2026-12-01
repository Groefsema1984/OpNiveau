// Prijzenpagina: rekent de gezinsprijs uit en geeft de keuze mee aan het aanmelden. © 2026 Op Niveau
'use strict';
(function () {
  const f = document.getElementById('kiezer');
  const kies = naam => f.querySelector(`input[name=${naam}]:checked`).value;
  function teken() {
    const pakket = kies('pakket'), plan = kies('plan'), n = +kies('n'), per = plan === 'jaar' ? 'per jaar' : 'per maand';
    for (const el of f.querySelectorAll('[data-prijs]')) {
      el.innerHTML = `${euroC(gezinsprijs(el.dataset.prijs, plan, 1).totaal)} <small>${per}</small>`;
    }
    const g = gezinsprijs(pakket, plan, n);
    document.getElementById('opbouw').innerHTML = g.perKind.map((c, i) =>
      `<div class="rij klein"><span class="ruimte">${i + 1}e kind${i ? ` (${Math.round(TARIEVEN.korting[i] * 100)}% korting)` : ''}</span><span>${euroC(c)}</span></div>`).join('');
    document.getElementById('totaal').innerHTML = `${euroC(g.totaal)} <small>${per}</small>`;
    document.getElementById('planUitleg').textContent = plan === 'jaar'
      ? 'U betaalt één keer per jaar. Opzeggen kan altijd, maar het jaarbedrag wordt niet terugbetaald.'
      : 'U betaalt elke maand en kunt elke maand opzeggen.';
    document.getElementById('aanmelden').href = `account.html?aanmelden=1&pakket=${pakket}&plan=${plan}`;
  }
  f.addEventListener('change', teken);
  f.addEventListener('submit', e => e.preventDefault());
  const q = new URLSearchParams(location.search);
  for (const naam of ['pakket', 'plan']) { const el = f.querySelector(`input[name=${naam}][value="${(q.get(naam) || '').replace(/[^a-z]/g, '')}"]`); if (el) el.checked = true; }
  teken();
})();
