// Ouderportaal: abonnement, kinderen, koppelen en gegevens. © 2026 Op Niveau
'use strict';
const GROEPEN = ['groep 3', 'groep 4', 'groep 5', 'groep 6', 'groep 7', 'groep 8',
  'klas 1 vmbo', 'klas 2 vmbo', 'klas 3 vmbo', 'klas 4 vmbo', 'klas 1 havo', 'klas 2 havo', 'klas 3 havo', 'klas 4 havo', 'klas 5 havo',
  'klas 1 vwo', 'klas 2 vwo', 'klas 3 vwo', 'klas 4 vwo', 'klas 5 vwo', 'klas 6 vwo'];
const APPNAAM = { rekenen: 'Rekenen op Niveau', taal: 'Taal op Niveau', woordjes: 'Woordjes op Niveau', engels: 'Engels op Niveau', geschiedenis: 'Geschiedenis op Niveau', topo: 'Topo op Niveau', typen: 'Typen op Niveau', natuur: 'Natuur & Techniek op Niveau' };
const PAKKET = { combi: { naam: 'Rekenen + Taal', apps: ['rekenen', 'taal'] }, rekenen: { naam: 'Alleen Rekenen', apps: ['rekenen'] }, taal: { naam: 'Alleen Taal', apps: ['taal'] }, woordjes: { naam: 'Alleen Woordjes', apps: ['woordjes'] }, engels: { naam: 'Alleen Engels', apps: ['engels'] }, geschiedenis: { naam: 'Alleen Geschiedenis', apps: ['geschiedenis'] }, topo: { naam: 'Alleen Topo', apps: ['topo'] }, typen: { naam: 'Alleen Typen', apps: ['typen'] }, natuur: { naam: 'Alleen Natuur & Techniek', apps: ['natuur'] } };
// extra modules bij een pakket (de prijs komt van de server)
const EXTRA_NAAM = { woordjes: 'Woordjes op Niveau', engels: 'Engels op Niveau', geschiedenis: 'Geschiedenis op Niveau', topo: 'Topo op Niveau', typen: 'Typen op Niveau', natuur: 'Natuur & Techniek op Niveau' };
const EXTRA_INFO = {
  woordjes: { kort: 'Woordjes', uitleg: 'Woordjes Engels, Duits, Frans en Spaans leren voor de middelbare school', bewaard: 'De woordenlijsten blijven bewaard als u het later weer aanzet.' },
  engels:   { kort: 'Engels', uitleg: 'Engels luisteren, lezen, grammatica en spreken op het eigen niveau, van groep 3 tot het eindexamen', bewaard: 'De voortgang blijft bewaard als u het later weer aanzet.' },
  geschiedenis: { kort: 'Geschiedenis', uitleg: 'De tien tijdvakken en de Canon van Nederland, van groep 5 tot klas 3', bewaard: 'De voortgang blijft bewaard als u het later weer aanzet.' },
  topo: { kort: 'Topo', uitleg: 'Topografie van Nederland, Europa en de wereld op een echte kaart, van groep 4 tot de brugklas', bewaard: 'De voortgang blijft bewaard als u het later weer aanzet.' },
  natuur: { kort: 'Natuur & Techniek', uitleg: 'Je lichaam, dieren en planten, stoffen, energie, aarde en techniek, met proefjes, van groep 3 tot klas 3', bewaard: 'De voortgang blijft bewaard als u het later weer aanzet.' },
  typen: { kort: 'Typen', uitleg: 'Blind typen met tien vingers, van de thuisrij tot het typdiploma, van groep 5 tot de brugklas', bewaard: 'De voortgang blijft bewaard als u het later weer aanzet.' },
};
const PER = { maand: 'per maand', jaar: 'per jaar' };
let ST = null, KIND_BEWERK = null;
// de keuze van de prijzenpagina (pakket en termijn) onthouden we tot het aanmelden klaar is
const KEUZE = (() => {
  const q = new URLSearchParams(location.search), k = {};
  try { Object.assign(k, JSON.parse(sessionStorage.getItem('opniveau-keuze') || '{}')); } catch (e) {}
  if (PAKKET[q.get('pakket')]) k.pakket = q.get('pakket');
  if (PER[q.get('plan')]) k.plan = q.get('plan');
  if (/^[1-4]$/.test(q.get('n') || '')) k.n = +q.get('n');
  if (q.has('extra')) k.extra = q.get('extra').split(',').filter(x => EXTRA_NAAM[x]);
  try { sessionStorage.setItem('opniveau-keuze', JSON.stringify(k)); } catch (e) {}
  return k;
})();

async function laad() {
  const { data } = await sb.auth.getSession();
  if (!data.session) { toon('#inlog'); toon('#portaal', false); toon('#uitlog', false); return; }
  toon('#inlog', false); toon('#portaal'); toon('#uitlog');
  $('#wieBen').textContent = 'Ingelogd als ' + data.session.user.email;
  try {
    const [st, kin, vg, ap] = await Promise.all([
      functie('ouder', { actie: 'status' }),
      sb.from('kinderen').select('id, naam, groep, aangemaakt').order('aangemaakt'),
      sb.from('voortgang').select('kind_id, app, staat, bijgewerkt'),
      sb.from('apparaten').select('id, kind_id, omschrijving, aangemaakt, laatst_gezien, ingetrokken').is('ingetrokken', null).order('aangemaakt'),
    ]);
    for (const r of [kin, vg, ap]) if (r.error) throw r.error;
    ST = { st, kinderen: kin.data, voortgang: vg.data, apparaten: ap.data };
    tekenStappen(); tekenAbonnement(); tekenKinderen();
    $('#weekmail').checked = st.weekmail !== false;
  } catch (e) { melding(e.message, true); }
}

// ---------- wat moet de ouder nog doen? ----------
function tekenStappen() {
  const { st, kinderen, apparaten } = ST, ab = st.abonnement;
  const loopt = ab && ['proef', 'actief', 'achterstand', 'opgezegd'].includes(ab.status) && st.toegang.ok;
  const stappen = [
    ['Account gemaakt', true, 'U bent ingelogd.'],
    ['Kind toevoegen', kinderen.length > 0, 'Klik bij "Kinderen" op "Kind toevoegen". Alleen een voornaam of bijnaam en de groep of klas.'],
    ['Gratis proefweek starten', !!loopt, 'Kies bij "Abonnement" een pakket en start de proefweek. U betaalt eenmalig €0,01 met iDEAL.'],
    ['Apparaat van uw kind koppelen', apparaten.length > 0, 'Klik bij uw kind op "Koppel apparaat" en typ de code in op de iPad of laptop van uw kind.'],
  ];
  const nu = stappen.findIndex(s => !s[1]);
  toon('#stappen', nu >= 0);
  $('#stapLijst').innerHTML = stappen.map(([t, klaar, uitleg], i) =>
    `<li class="${klaar ? 'klaar' : i === nu ? 'nu' : ''}"><b class="nr">${klaar ? '✓' : i + 1}</b><span><b>${t}</b>${i === nu ? `<br><span class="klein zacht">${uitleg}</span>` : ''}</span></li>`).join('');
}

// ---------- abonnement ----------
const STATUS = {
  proef: ['Gratis proefweek', 'ok'], actief: ['Actief', 'ok'], achterstand: ['Betaling mislukt', 'let'],
  opgezegd: ['Opgezegd', 'let'], beeindigd: ['Gestopt', 'uit'], wacht_op_betaling: ['Wacht op betaling', 'let'],
};
const extraVan = ab => (ab && Array.isArray(ab.extra) ? ab.extra : []).filter(x => EXTRA_NAAM[x] && x !== ab.pakket);
// welke apps horen bij het abonnement (pakket + extra's)
const appsVan = ab => ab ? (PAKKET[ab.pakket] || PAKKET.combi).apps.concat(extraVan(ab)) : [];
const kinderTekst = n => n === 1 ? '1 kind' : n + ' kinderen';
function tekenAbonnement() {
  const { st } = ST, ab = st.abonnement, el = $('#abonnement'), p = st.prijzen, n = Math.max(1, ST.kinderen.length);
  const loopt = ab && ['proef', 'actief', 'achterstand'].includes(ab.status) && st.toegang.ok;
  let h = '<h2>Abonnement</h2>';
  if (ab && ab.status !== 'beeindigd') {
    const [t, k] = STATUS[ab.status] || [ab.status, ''];
    const pk = PAKKET[ab.pakket] ? ab.pakket : 'combi', per = PER[ab.plan] || '';
    const ex = extraVan(ab);
    const bedrag = ab.bedrag ? euro(ab.bedrag) : euroC(gezinsprijs(pk, ab.plan, n, p.pakketten ? p : TARIEVEN, ex).totaal);
    h += `<p class="rij"><span class="status ${k}">${esc(t)}</span><span><b>${PAKKET[pk].naam}${ex.map(x => ' + ' + EXTRA_NAAM[x].replace(' op Niveau', '')).join('')}</b> · ${bedrag} ${per} voor ${kinderTekst(ST.kinderen.length || 1)}</span></p>`;
    if (ab.status === 'proef') h += `<p>Uw gratis proefweek loopt tot en met <b>${datum(ab.proef_eind)}</b>. Daarna wordt ${bedrag} ${per} automatisch afgeschreven. Zegt u voor die datum op, dan betaalt u niets.</p>`;
    if (ab.status === 'actief') h += `<p>Betaald tot ${datum(ab.betaald_tot)}. Daarna wordt het automatisch verlengd.</p>`;
    if (ab.status === 'achterstand') h += st.toegang.ok
      ? `<p><b>De laatste betaling is niet gelukt.</b> Uw kinderen kunnen nog oefenen tot en met ${datum(st.toegang.tot - 864e5)}. Betaal hieronder met iDEAL om door te gaan.</p>`
      : '<p><b>De laatste betaling is niet gelukt</b>, daarom is het oefenen gepauzeerd. De voortgang van uw kinderen is bewaard. Betaal hieronder met iDEAL en ze kunnen direct verder.</p>';
    if (ab.status === 'opgezegd') h += st.toegang.ok ? `<p>U heeft opgezegd. Uw kinderen kunnen oefenen tot en met ${datum(ab.betaald_tot)}.</p>` : '<p>Uw abonnement is gestopt.</p>';
    if (ab.status === 'wacht_op_betaling') h += '<p class="concept" aria-live="polite"><b>Even geduld, we controleren uw betaling.</b> Deze pagina werkt zichzelf bij zodra de betaling binnen is; dat duurt meestal een paar seconden. U hoeft niets te doen. <button class="knop zacht klein" id="vernieuw">Nu controleren</button></p>';
    if (loopt) h += `<p class="klein zacht">Voegt u een kind toe of haalt u er een weg, dan past het bedrag zich aan vanaf de volgende afschrijving (2e kind 40% korting, 3e 50%, 4e 60%).</p>`;
    // Woordjes, Engels, Geschiedenis of Topo op Niveau erbij nemen of stoppen (niet bij het pakket van die app zelf)
    if (loopt) for (const x of Object.keys(EXTRA_INFO)) if (pk !== x && p.extra && p.extra[x] && (zichtbaar(x) || ex.includes(x))) {
      const aan = ex.includes(x), plus = euroC(gezinsprijs(pk, ab.plan, n, p, [x]).totaal - gezinsprijs(pk, ab.plan, n, p).totaal), I = EXTRA_INFO[x];
      h += aan
        ? `<p class="klein"><b>${EXTRA_NAAM[x]}</b> staat aan. <button class="knop zacht klein extraKnop" data-module="${x}" data-aan="0">${I.kort} stoppen</button><br><span class="zacht">Stopt u, dan is de volgende afschrijving ${plus} lager.</span></p>`
        : `<p class="klein"><b>${EXTRA_NAAM[x]} erbij?</b> ${I.uitleg}, voor ${plus} ${per} extra. <button class="knop zacht klein extraKnop" data-module="${x}" data-aan="1">${I.kort} erbij nemen</button><br><span class="zacht">U kunt het meteen gebruiken; het extra bedrag gaat mee vanaf de volgende afschrijving.</span></p>`;
    }
    if (loopt) h += `<details><summary>Abonnement opzeggen</summary><p>${ab.plan === 'jaar'
      ? 'U kunt altijd opzeggen. Het jaar wordt dan niet verlengd. Het jaarbedrag wordt niet terugbetaald; uw kinderen houden toegang tot het einde van het betaalde jaar.'
      : 'U houdt toegang tot het einde van de periode die u al betaald heeft. Daarna wordt er niets meer afgeschreven.'}</p><p><button class="knop zacht klein" id="opzeggen">Abonnement opzeggen</button></p></details>`;
  }
  if (!loopt || ab.status === 'achterstand') {
    const proef = st.proefMogelijk, geenKind = !ST.kinderen.length;
    const kPakket = [(ab && ab.status === 'achterstand' && ab.pakket) || KEUZE.pakket || 'combi'].map(x => zichtbaar(x) || (ab && ab.status === 'achterstand') ? x : 'combi')[0], kPlan = (ab && ab.status === 'achterstand' && ab.plan) || KEUZE.plan || 'maand';
    const prijsVan = (id, plan) => euroC(gezinsprijs(id, plan, n, p).totaal);
    h += `<p>${proef ? `<b>Probeer het ${p.proef.dagen} dagen gratis.</b> Kies wat er daarna gebeurt:` : 'Kies uw abonnement:'}</p>
      ${geenKind ? '<p class="concept">Voeg eerst hieronder bij "Kinderen" uw kind toe. Daarna kunt u starten.</p>' : ''}
      <p class="label">Pakket <span class="zacht klein">(prijs voor ${kinderTekst(n)}${n > 1 ? ', met gezinskorting' : ''})</span></p>
      ${Object.entries(PAKKET).filter(([id]) => p.pakketten && p.pakketten[id] && zichtbaar(id)).map(([id, x]) => `<label class="vink"><input type="radio" name="pakket" value="${id}" ${id === kPakket ? 'checked' : ''}> <span><b>${x.naam}</b>: ${prijsVan(id, 'maand')} per maand of ${prijsVan(id, 'jaar')} per jaar${id === 'combi' ? ' <span class="status ok">voordeligst</span>' : ''}</span></label>`).join('')}
      ${Object.keys(EXTRA_INFO).filter(x => p.extra && p.extra[x] && zichtbaar(x)).map(x => `<label class="vink extraRij${kPakket === x ? ' verborgen' : ''}" data-module="${x}"><input type="checkbox" class="vExtra" value="${x}" ${(KEUZE.extra || (ab && ab.status === 'achterstand' ? extraVan(ab) : [])).includes(x) ? 'checked' : ''}> <span><b>${EXTRA_NAAM[x]} erbij</b>: ${euroC(gezinsprijs('combi', 'maand', n, p, [x]).totaal - gezinsprijs('combi', 'maand', n, p).totaal)} per maand of ${euroC(gezinsprijs('combi', 'jaar', n, p, [x]).totaal - gezinsprijs('combi', 'jaar', n, p).totaal)} per jaar extra. <span class="zacht klein">${EXTRA_INFO[x].uitleg}.</span></span></label>`).join('')}
      <p class="label">Betalen</p>
      <label class="vink"><input type="radio" name="plan" value="maand" ${kPlan === 'maand' ? 'checked' : ''}> <span><b>Per maand</b>, elke maand opzegbaar</span></label>
      <label class="vink"><input type="radio" name="plan" value="jaar" ${kPlan === 'jaar' ? 'checked' : ''}> <span><b>Per jaar</b>, voordeliger. Opzeggen kan altijd, maar het betaalde jaarbedrag wordt niet terugbetaald.</span></label>
      <label class="vink"><input type="checkbox" id="vAkkoord"> <span>Ik ga akkoord met de <a href="voorwaarden.html" target="_blank">algemene voorwaarden</a> en heb de <a href="privacy.html" target="_blank">privacyverklaring</a> gelezen.</span></label>
      <label class="vink"><input type="checkbox" id="vDirect"> <span>Ik wil direct beginnen. Bedenk ik me binnen 14 dagen, dan betaal ik alleen voor de dagen die ik al gebruikte${proef ? ' na de gratis proefweek. Ik weet dat na de proefweek automatisch het gekozen bedrag wordt afgeschreven tot ik opzeg' : ''}.</span></label>
      <p><button class="knop" id="startKnop" ${geenKind ? 'disabled' : ''}>${proef ? `Start ${p.proef.dagen} dagen gratis` : 'Betaal met iDEAL'}</button></p>
      <p class="klein zacht">${proef ? 'U gaat naar iDEAL en betaalt eenmalig €0,01. Daarmee bevestigt u uw bankrekening en geeft u toestemming voor de automatische incasso na de proefweek.' : 'U betaalt via Mollie met iDEAL. Daarmee geeft u ook toestemming voor de automatische incasso van de volgende periodes.'}</p>`;
  }
  el.innerHTML = h;
  const k = $('#startKnop'); if (k) k.onclick = start;
  for (const xk of el.querySelectorAll('.extraKnop')) xk.onclick = wisselExtra;
  for (const r of el.querySelectorAll('input[name=pakket]')) r.onchange = () => { for (const x of el.querySelectorAll('.extraRij')) x.classList.toggle('verborgen', r.value === x.dataset.module); };
  const o = $('#opzeggen'); if (o) o.onclick = opzeggen;
  const v = $('#vernieuw'); if (v) v.onclick = laad;
}
async function start(e) {
  if (!$('#vAkkoord').checked || !$('#vDirect').checked) return melding('Zet eerst beide vinkjes.', true);
  e.target.disabled = true;
  try {
    const plan = document.querySelector('input[name=plan]:checked').value, pakket = document.querySelector('input[name=pakket]:checked').value;
    const extra = [...document.querySelectorAll('.vExtra')].filter(v => v.checked && v.value !== pakket).map(v => v.value).sort();
    const j = await functie('ouder', { actie: 'start', pakket, plan, extra, akkoord: ST.st.voorwaarden, directStarten: true });
    if (!/^https:\/\/([a-z0-9-]+\.)*mollie\.com\//.test(j.betaalUrl)) throw new Error('Onverwachte betaallink');
    location.href = j.betaalUrl;
  } catch (err) { e.target.disabled = false; melding(err.message, true); }
}
async function wisselExtra(e) {
  const aan = e.target.dataset.aan === '1', module = e.target.dataset.module;
  if (!EXTRA_INFO[module]) return;
  if (!aan && !confirm(`${EXTRA_NAAM[module]} stoppen? ${EXTRA_INFO[module].bewaard}`)) return;
  e.target.disabled = true;
  try {
    await functie('ouder', { actie: 'extra', module, aan });
    melding(aan ? `${EXTRA_NAAM[module]} staat aan. Koppel hieronder het apparaat van uw kind.` : `${EXTRA_NAAM[module]} is gestopt.`);
    await laad();
  } catch (err) { e.target.disabled = false; melding(err.message, true); }
}
async function opzeggen(e) {
  if (!confirm('Weet u zeker dat u wilt opzeggen?')) return;
  e.target.disabled = true;
  try { await functie('ouder', { actie: 'opzeggen' }); melding('Uw abonnement is opgezegd. U ontvangt geen nieuwe afschrijvingen.'); await laad(); }
  catch (err) { e.target.disabled = false; melding(err.message, true); }
}

// ---------- kinderen ----------
function samenvatting(s, app) {
  if (!s) return 'nog niet geoefend';
  if (app === 'woordjes') {
    const lijsten = Object.values(s.lijsten || {}).filter(l => l && !l.weg), weken = Object.keys(s.week || {}).sort(), wk = weken.length ? s.week[weken.at(-1)] : null;
    const proef = Array.isArray(s.proef) && s.proef.length ? s.proef[s.proef.length - 1] : null;
    return [lijsten.length === 1 ? '1 woordenlijst' : lijsten.length + ' woordenlijsten', (wk ? wk.aantal || 0 : 0) + ' woordjes geoefend in de laatste week',
      proef && proef.cijfer ? 'laatste proefoverhoring ' + String(proef.cijfer).replace('.', ',') : 'nog geen proefoverhoring'].join(' · ');
  }
  const weken = Object.keys(s.week || {}).sort(), dezeWeek = weken.length ? Math.round((s.week[weken.at(-1)] || 0) / 60) : 0;
  return [s.niv ? 'niveau ' + s.niv : 'instaptoets nog niet gedaan', (s.aantal || 0) + ' opgaven', dezeWeek + ' min. in de laatste week'].join(' · ');
}
function tekenKinderen() {
  const { kinderen, voortgang, apparaten, st } = ST, el = $('#kinderen');
  if (!kinderen.length) { el.innerHTML = '<p class="zacht">Nog geen kinderen toegevoegd.</p>'; return; }
  el.innerHTML = kinderen.map(k => {
    // apps van het abonnement, plus apps waarin het kind al eerder oefende
    const inAbo = appsVan(st.abonnement), getoond = Object.keys(APPNAAM).filter(a => (inAbo.length ? inAbo : ['rekenen', 'taal']).includes(a) || voortgang.some(x => x.kind_id === k.id && x.app === a));
    const apps = getoond.map(a => {
      const v = voortgang.find(x => x.kind_id === k.id && x.app === a);
      return `<p class="klein"><b>${APPNAAM[a]}:</b> ${esc(samenvatting(v && v.staat, a))}${v ? ' · laatst ' + datum(v.bijgewerkt) : ''}
        ${st.toegang.ok && inAbo.includes(a) ? `<button class="knop zacht klein" data-koppel="${esc(k.id)}" data-app="${a}">Koppel apparaat</button>` : ''}</p>`;
    }).join('');
    const ap = apparaten.filter(a => a.kind_id === k.id).map(a => `<li>${esc(a.omschrijving)} · gekoppeld ${datum(a.aangemaakt)}${a.laatst_gezien ? ' · laatst gebruikt ' + datum(a.laatst_gezien) : ''} <button class="knop zacht klein" data-intrek="${esc(a.id)}">Ontkoppelen</button></li>`).join('');
    return `<div class="kaart"><div class="rij"><h3 class="ruimte m0">${esc(k.naam)} <span class="zacht klein">${esc(k.groep)}</span></h3>
      <button class="knop zacht klein" data-bewerk="${esc(k.id)}">Wijzigen</button><button class="knop zacht klein" data-wis="${esc(k.id)}">Verwijderen</button></div>
      ${apps}${ap ? '<p class="klein zacht">Gekoppelde apparaten:</p><ul class="klein">' + ap + '</ul>' : ''}</div>`;
  }).join('');
}
function kindFormulier(k) {
  KIND_BEWERK = k ? k.id : null;
  $('#kNaam').value = k ? k.naam : ''; $('#kGroep').value = k ? k.groep : '';
  toon('#fKind'); $('#kNaam').focus();
}
async function bewaarKind(e) {
  e.preventDefault();
  const rij = { naam: $('#kNaam').value.trim(), groep: $('#kGroep').value };
  if (!rij.naam || /[<>"&]/.test(rij.naam)) return melding('Vul een voornaam of bijnaam in (zonder tekens als < en >).', true);
  if (!GROEPEN.includes(rij.groep)) return melding('Kies de groep of klas.', true);
  try {
    if (KIND_BEWERK) { const r = await sb.from('kinderen').update(rij).eq('id', KIND_BEWERK); if (r.error) throw r.error; }
    else await functie('ouder', Object.assign({ actie: 'kind_toevoegen' }, rij));
  } catch (err) { return melding('Opslaan lukte niet: ' + err.message, true); }
  toon('#fKind', false); await laad();
}
async function wisKind(id) {
  const k = ST.kinderen.find(x => x.id === id);
  if (!confirm(`${k.naam} en alle voortgang definitief verwijderen?`)) return;
  try { await functie('ouder', { actie: 'kind_verwijderen', kind: id }); } catch (err) { return melding(err.message, true); }
  melding('Verwijderd.'); await laad();
}
let klok = null;
async function koppel(kind, app) {
  try {
    const j = await functie('ouder', { actie: 'koppelcode', kind, app });
    $('#kpNaam').textContent = ST.kinderen.find(x => x.id === kind).naam;
    $('#kpApp').textContent = APPNAAM[app];
    $('#kpCode').textContent = j.code; $('#kpCode').classList.remove('verlopen');
    $('#kpLink').textContent = j.link; $('#kpLink').href = j.link;
    $('#kpNieuw').onclick = () => koppel(kind, app);
    $('#koppelKaart').hidden = false; $('#koppelKaart').scrollIntoView({ behavior: 'smooth' });
    // aftellen; is de code verlopen, dan maakt de ouder met één klik een nieuwe
    clearInterval(klok);
    const tot = j.verloopt || Date.now() + 15 * 60e3;
    const tik = () => {
      const s = Math.max(0, Math.round((tot - Date.now()) / 1000));
      if (s > 0) { $('#kpGeldig').textContent = `Deze code werkt één keer en is nog ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} minuten geldig.`; $('#kpNieuw').textContent = 'Andere code maken'; return; }
      clearInterval(klok); $('#kpCode').classList.add('verlopen');
      $('#kpGeldig').textContent = 'Deze code is verlopen. Geen probleem: maak een nieuwe code en typ die in op het apparaat van uw kind.';
      $('#kpNieuw').textContent = 'Nieuwe code maken';
    };
    tik(); klok = setInterval(tik, 1000);
  } catch (e) { melding(e.message, true); }
}
async function trekIn(id) {
  if (!confirm('Dit apparaat ontkoppelen? Op dat apparaat wordt dan niets meer opgeslagen.')) return;
  const r = await sb.rpc('trek_apparaat_in', { apparaat: id });
  if (r.error) return melding(r.error.message, true);
  melding('Ontkoppeld.'); await laad();
}

// ---------- gegevens ----------
async function exporteer() {
  try {
    const j = await functie('ouder', { actie: 'export' });
    const blob = new Blob([JSON.stringify(j.export, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mijn-gegevens-op-niveau.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (e) { melding(e.message, true); }
}
async function weekmailZetten() {
  const aan = $('#weekmail').checked;
  try { await functie('ouder', { actie: 'weekmail', aan }); melding(aan ? 'U krijgt voortaan elke week een overzicht.' : 'U krijgt geen weekoverzicht meer.'); }
  catch (e) { $('#weekmail').checked = !aan; melding(e.message, true); }
}
async function verwijder() {
  if ($('#bevestig').value.trim() !== 'VERWIJDER') return melding('Typ VERWIJDER om te bevestigen.', true);
  try { await functie('ouder', { actie: 'verwijderen', bevestig: 'VERWIJDER' }); await sb.auth.signOut(); alert('Uw account en alle gegevens zijn verwijderd.'); location.href = './'; }
  catch (e) { melding(e.message, true); }
}

// ---------- opstart ----------
(async function () {
  if (!LIVE) { toon('#nietLive'); return; }
  $('#kGroep').innerHTML = '<option value="">Kies…</option>' + GROEPEN.map(g => `<option>${g}</option>`).join('');
  const aanmelden = new URLSearchParams(location.search).has('aanmelden');
  $('#inlogKop').textContent = aanmelden ? 'Aanmelden' : 'Inloggen';
  toon('#aanmeldUitleg', aanmelden); toon('#aanmeldVervolg', aanmelden); toon('#inlogUitleg', !aanmelden);
  if (KEUZE.pakket) $('#gekozen').textContent = `Uw keuze: ${PAKKET[KEUZE.pakket].naam}${(KEUZE.extra || []).filter(x => x !== KEUZE.pakket).map(x => ' + ' + EXTRA_INFO[x].kort).join('')}, ${PER[KEUZE.plan || 'maand']}. U kunt dit straks nog wijzigen.`;
  $('#wissel').innerHTML = aanmelden ? 'Heeft u al een account? <a href="account.html">Inloggen</a>' : 'Nog geen account? <a href="account.html?aanmelden=1">Aanmelden</a> (eerst 7 dagen gratis)';
  inlogFormulier(laad);
  $('#uitlog').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  $('#kindNieuwKnop').onclick = () => kindFormulier(null);
  $('#kindAnnuleer').onclick = () => toon('#fKind', false);
  $('#fKind').addEventListener('submit', bewaarKind);
  $('#export').onclick = exporteer;
  $('#weekmail').onchange = weekmailZetten;
  $('#verwijder').onclick = verwijder;
  $('#kpSluit').onclick = () => { $('#koppelKaart').hidden = true; clearInterval(klok); };
  $('#kpKopieer').onclick = () => navigator.clipboard.writeText($('#kpLink').href).then(() => melding('Link gekopieerd.'));
  $('#kinderen').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.koppel) koppel(b.dataset.koppel, b.dataset.app);
    if (b.dataset.bewerk) kindFormulier(ST.kinderen.find(x => x.id === b.dataset.bewerk));
    if (b.dataset.wis) wisKind(b.dataset.wis);
    if (b.dataset.intrek) trekIn(b.dataset.intrek);
  });
  await laad();
  // terug van Mollie: de webhook is meestal binnen een paar seconden verwerkt
  // en ook als de ouder later terugkomt terwijl de betaling nog loopt: zelf blijven controleren (hooguit 5 minuten)
  const terug = new URLSearchParams(location.search).get('betaling') === 'terug';
  if (terug) history.replaceState(null, '', 'account.html');
  const wacht = () => ST && ST.st.abonnement && ST.st.abonnement.status === 'wacht_op_betaling';
  if (wacht()) {
    for (let i = 0; i < 100 && wacht(); i++) { await new Promise(r => setTimeout(r, i < 20 ? 2000 : 5000)); if (!document.hidden) await laad(); }
    if (ST && ST.st.toegang.ok) { melding('Gelukt, uw betaling is binnen! Koppel nu het apparaat van uw kind.'); try { sessionStorage.removeItem('opniveau-keuze'); } catch (e) {} }
  }
})();
