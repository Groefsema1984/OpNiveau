// Keuze bij het aanmelden (account.html?aanmelden=1): programma, per maand of per jaar en aantal kinderen,
// met een overzicht van wat het kost. De keuze gaat mee naar het ouderportaal (KEUZE in portaal.js). © 2026 Op Niveau
'use strict';
(function () {
  const f = document.getElementById('kiezer'); if (!f) return;
  const VELD = { pakket: 'kPakket', plan: 'kPlan', n: 'kN' };   // eigen namen: het ouderportaal heeft verderop ook velden 'pakket' en 'plan'
  const kies = naam => f.querySelector(`input[name=${VELD[naam]}]:checked`).value;
  const extraVakken = [...f.querySelectorAll('input[name=kExtra]')];
  // Staffel (OPNIVEAU.toon met Rekenen/Taal/Topo): ouders vinken 1, 2 of 3 apps aan; daaruit volgen pakket + extra.
  const TOON = (window.OPNIVEAU || {}).toon, NAAM = { rekenen: 'Rekenen', taal: 'Taal', topo: 'Topo' };
  const appVakken = [];
  if (Array.isArray(TOON) && TOON.includes('topo')) {
    const grid = f.querySelector('.pakketten'), apps = ['rekenen', 'taal', 'topo'].filter(a => TOON.includes(a));
    const box = document.createElement('div'); box.className = 'grid pakketten'; box.id = 'kApps';
    box.innerHTML = apps.map(a => `<label class="pakket app-${a === 'rekenen' ? 'r' : a === 'taal' ? 't' : 'o'}"><input type="checkbox" name="kApp" value="${a}"><span><b>${NAAM[a]} op Niveau</b></span></label>`).join('') +
      '<p class="zacht klein" id="kStaffel"></p>';
    grid.before(box); grid.classList.add('verborgen');
    for (const v of extraVakken) v.closest('label').classList.add('verborgen');
    appVakken.push(...box.querySelectorAll('input[name=kApp]'));
    const kop = f.querySelector('.stapkop'); if (kop) kop.innerHTML = '<b>1</b> Kies 1, 2 of 3 programma\'s';
  }
  // pakket en extra's uit de aangevinkte apps (alleen in de staffel)
  function vanApps() {
    const a = appVakken.filter(v => v.checked).map(v => v.value);
    if (!a.length) { appVakken[0].checked = true; return vanApps(); }
    const pk = a.includes('rekenen') && a.includes('taal') ? 'combi' : a.includes('rekenen') ? 'rekenen' : a.includes('taal') ? 'taal' : 'topo';
    zet('pakket', pk);
    for (const v of extraVakken) v.checked = v.value === 'topo' && pk !== 'topo' && a.includes('topo');
  }
  const q = new URLSearchParams(location.search), eerder = typeof KEUZE !== 'undefined' ? KEUZE : {};
  const zet = (naam, w) => { const el = f.querySelector(`input[name=${VELD[naam]}][value="${String(w || '').replace(/[^a-z0-9]/g, '')}"]`); if (el) el.checked = true; };
  zet('pakket', q.get('pakket') || eerder.pakket); zet('plan', q.get('plan') || eerder.plan); zet('n', q.get('n') || eerder.n);
  const eerderExtra = (q.get('extra') || (eerder.extra || []).join(',')).split(',');
  for (const v of extraVakken) if (eerderExtra.includes(v.value)) v.checked = true;
  if (appVakken.length) {
    const pk = f.querySelector('input[name=kPakket]:checked'), p0 = pk ? pk.value : 'combi';
    const aan = (p0 === 'combi' ? ['rekenen', 'taal'] : [p0]).concat(eerderExtra.includes('topo') ? ['topo'] : []);
    for (const v of appVakken) v.checked = aan.includes(v.value);
  }
  function teken() {
    if (appVakken.length) vanApps();
    const pakket = kies('pakket'), plan = kies('plan'), n = +kies('n'), per = plan === 'jaar' ? 'per jaar' : 'per maand';
    // Woordjes, Engels, Geschiedenis of Topo erbij kan alleen bij een ander pakket dan die app zelf
    for (const v of extraVakken) { const rij = v.closest('label'); rij.classList.toggle('verborgen', pakket === v.value || appVakken.length > 0);
      const pr = rij.querySelector('[data-extraprijs]'); if (pr) pr.textContent = `+${euroC(Math.round(parseFloat(TARIEVEN.extra[v.value][plan]) * 100))} ${per} per kind`; }
    const extra = extraVakken.filter(v => v.checked && v.value !== pakket).map(v => v.value).sort();
    for (const el of f.querySelectorAll('[data-prijs]')) el.innerHTML = `${euroC(gezinsprijs(el.dataset.prijs, plan, 1).totaal)} <small>${per} per kind</small>`;
    const g = gezinsprijs(pakket, plan, n, TARIEVEN, extra);
    document.getElementById('keuzeTekst').textContent = `${PAKKETNAAM[pakket]}${extra.map(x => ' + ' + EXTRAKORT[x]).join('')}, ${per}, ${n} ${n === 1 ? 'kind' : 'kinderen'}.`;
    if (appVakken.length) {
      const a = appVakken.filter(v => v.checked).map(v => NAAM[v.value]);
      document.getElementById('keuzeTekst').textContent = `${a.join(' + ')}, ${per}, ${n} ${n === 1 ? 'kind' : 'kinderen'}.`;
      const st = document.getElementById('kStaffel'), j = plan === 'jaar';
      if (st) st.textContent = j ? 'Per kind: 1 programma €20, 2 programma\'s €35, alle 3 €45 per jaar.' : 'Per kind: 1 programma €2,50, 2 programma\'s €4, alle 3 €5 per maand.';
    }
    document.getElementById('opbouw').innerHTML = g.perKind.length > 1 ? g.perKind.map((c, i) =>
      `<div class="rij klein"><span class="ruimte">${i + 1}e kind${i ? ` (${Math.round(TARIEVEN.korting[i] * 100)}% korting)` : ''}</span><span>${euroC(c)}</span></div>`).join('') : '';
    document.getElementById('totaal').innerHTML = `${euroC(g.totaal)} <small>${per}</small>`;
    document.getElementById('planUitleg').textContent = plan === 'jaar'
      ? 'U betaalt één keer per jaar. Opzeggen kan altijd, maar het jaarbedrag wordt niet terugbetaald.'
      : 'U betaalt elke maand en kunt elke maand opzeggen.';
    if (typeof KEUZE !== 'undefined') { Object.assign(KEUZE, { pakket, plan, n, extra }); try { sessionStorage.setItem('opniveau-keuze', JSON.stringify(KEUZE)); } catch (e) {} }
    try { history.replaceState(null, '', `account.html?aanmelden=1&pakket=${pakket}&plan=${plan}&n=${n}${extra.length ? '&extra=' + extra.join(',') : ''}`); } catch (e) {}
  }
  f.addEventListener('change', teken);
  f.addEventListener('submit', e => e.preventDefault());
  teken();
})();
