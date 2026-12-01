// Keuze bij het aanmelden (account.html?aanmelden=1): programma, per maand of per jaar en aantal kinderen,
// met een overzicht van wat het kost. De keuze gaat mee naar het ouderportaal (KEUZE in portaal.js). © 2026 Op Niveau
'use strict';
(function () {
  const f = document.getElementById('kiezer'); if (!f) return;
  const VELD = { pakket: 'kPakket', plan: 'kPlan', n: 'kN' };   // eigen namen: het ouderportaal heeft verderop ook velden 'pakket' en 'plan'
  const kies = naam => f.querySelector(`input[name=${VELD[naam]}]:checked`).value;
  const q = new URLSearchParams(location.search), eerder = typeof KEUZE !== 'undefined' ? KEUZE : {};
  const zet = (naam, w) => { const el = f.querySelector(`input[name=${VELD[naam]}][value="${String(w || '').replace(/[^a-z0-9]/g, '')}"]`); if (el) el.checked = true; };
  zet('pakket', q.get('pakket') || eerder.pakket); zet('plan', q.get('plan') || eerder.plan); zet('n', q.get('n') || eerder.n);
  function teken() {
    const pakket = kies('pakket'), plan = kies('plan'), n = +kies('n'), per = plan === 'jaar' ? 'per jaar' : 'per maand';
    for (const el of f.querySelectorAll('[data-prijs]')) el.innerHTML = `${euroC(gezinsprijs(el.dataset.prijs, plan, 1).totaal)} <small>${per} per kind</small>`;
    const g = gezinsprijs(pakket, plan, n);
    document.getElementById('keuzeTekst').textContent = `${PAKKETNAAM[pakket]}, ${per}, ${n} ${n === 1 ? 'kind' : 'kinderen'}.`;
    document.getElementById('opbouw').innerHTML = g.perKind.length > 1 ? g.perKind.map((c, i) =>
      `<div class="rij klein"><span class="ruimte">${i + 1}e kind${i ? ` (${Math.round(TARIEVEN.korting[i] * 100)}% korting)` : ''}</span><span>${euroC(c)}</span></div>`).join('') : '';
    document.getElementById('totaal').innerHTML = `${euroC(g.totaal)} <small>${per}</small>`;
    document.getElementById('planUitleg').textContent = plan === 'jaar'
      ? 'U betaalt één keer per jaar. Opzeggen kan altijd, maar het jaarbedrag wordt niet terugbetaald.'
      : 'U betaalt elke maand en kunt elke maand opzeggen.';
    if (typeof KEUZE !== 'undefined') { Object.assign(KEUZE, { pakket, plan, n }); try { sessionStorage.setItem('opniveau-keuze', JSON.stringify(KEUZE)); } catch (e) {} }
    try { history.replaceState(null, '', `account.html?aanmelden=1&pakket=${pakket}&plan=${plan}&n=${n}`); } catch (e) {}
  }
  f.addEventListener('change', teken);
  f.addEventListener('submit', e => e.preventDefault());
  teken();
})();
