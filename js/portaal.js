// Ouderportaal: abonnement, kinderen, koppelen en gegevens. © 2026 Op Niveau
'use strict';
const GROEPEN = ['groep 3', 'groep 4', 'groep 5', 'groep 6', 'groep 7', 'groep 8',
  'klas 1 vmbo', 'klas 2 vmbo', 'klas 3 vmbo', 'klas 4 vmbo', 'klas 1 havo', 'klas 2 havo', 'klas 3 havo', 'klas 4 havo', 'klas 5 havo',
  'klas 1 vwo', 'klas 2 vwo', 'klas 3 vwo', 'klas 4 vwo', 'klas 5 vwo', 'klas 6 vwo'];
const APPNAAM = { rekenen: 'Rekenen op Niveau', taal: 'Taal op Niveau' };
const PAKKET = { combi: { naam: 'Rekenen + Taal', apps: ['rekenen', 'taal'] }, rekenen: { naam: 'Alleen Rekenen', apps: ['rekenen'] }, taal: { naam: 'Alleen Taal', apps: ['taal'] } };
const prijs = (p, pakket, plan) => euro(p.pakketten[pakket][plan]) + (plan === 'jaar' ? ' per jaar' : ' per maand');
let ST = null, KIND_BEWERK = null;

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
    tekenAbonnement(); tekenKinderen();
  } catch (e) { melding(e.message, true); }
}

// ---------- abonnement ----------
const STATUS = {
  proef: ['Proefperiode', 'ok'], actief: ['Actief', 'ok'], achterstand: ['Betaling mislukt', 'let'],
  opgezegd: ['Opgezegd', 'let'], beeindigd: ['Gestopt', 'uit'], wacht_op_betaling: ['Wacht op betaling', 'let'],
};
function tekenAbonnement() {
  const { st } = ST, ab = st.abonnement, el = $('#abonnement'), p = st.prijzen;
  const loopt = ab && ['proef', 'actief', 'achterstand'].includes(ab.status) && st.toegang.ok;
  let h = '<h2>Abonnement</h2>';
  if (ab && ab.status !== 'beeindigd') {
    const [t, k] = STATUS[ab.status] || [ab.status, ''];
    const pk = PAKKET[ab.pakket] ? ab.pakket : 'combi';
    h += `<p class="rij"><span class="status ${k}">${esc(t)}</span><span><b>${PAKKET[pk].naam}</b> · ${prijs(p, pk, ab.plan)}</span></p>`;
    if (ab.status === 'proef') h += `<p>Uw proef loopt tot en met <b>${datum(ab.proef_eind)}</b>. Daarna wordt ${prijs(p, pk, ab.plan)} automatisch afgeschreven. Zegt u voor die datum op, dan betaalt u niets meer.</p>`;
    if (ab.status === 'actief') h += `<p>Betaald tot ${datum(ab.betaald_tot)}. Daarna wordt automatisch verlengd.</p>`;
    if (ab.status === 'achterstand') h += st.toegang.ok
      ? `<p><b>De laatste betaling is niet gelukt.</b> Uw kinderen kunnen nog oefenen tot en met ${datum(st.toegang.tot - 864e5)}. Betaal hieronder met iDEAL om door te gaan.</p>`
      : '<p><b>De laatste betaling is niet gelukt</b>, daarom is het oefenen gepauzeerd. De voortgang van uw kinderen is bewaard. Betaal hieronder met iDEAL en ze kunnen direct verder.</p>';
    if (ab.status === 'opgezegd') h += st.toegang.ok ? `<p>U heeft opgezegd. Uw kinderen kunnen oefenen tot en met ${datum(ab.betaald_tot)}.</p>` : '<p>Uw abonnement is gestopt.</p>';
    if (ab.status === 'wacht_op_betaling') h += '<p>We wachten op de bevestiging van uw betaling. Dit duurt meestal een paar seconden. <button class="knop zacht klein" id="vernieuw">Vernieuwen</button></p>';
    if (loopt) h += '<details><summary>Abonnement opzeggen</summary><p>U houdt toegang tot het einde van de periode die u al betaald heeft. Daarna wordt er niets meer afgeschreven.</p><p><button class="knop zacht klein" id="opzeggen">Abonnement opzeggen</button></p></details>';
  }
  if (!loopt || ab.status === 'achterstand') {
    const proef = st.proefMogelijk;
    h += `<p>${proef ? `Probeer het <b>${p.proef.dagen} dagen voor ${euro(p.proef.bedrag)}</b>. Kies wat u daarna wilt:` : 'Kies uw abonnement:'}</p>
      <p class="label">Pakket</p>
      ${Object.entries(PAKKET).map(([id, x], i) => `<label class="vink"><input type="radio" name="pakket" value="${id}" ${i ? '' : 'checked'}> <span><b>${x.naam}</b>: ${prijs(p, id, 'maand')} of ${prijs(p, id, 'jaar')}${id === 'combi' ? ' <span class="status ok">voordeligst</span>' : ''}</span></label>`).join('')}
      <p class="label">Betalen</p>
      <label class="vink"><input type="radio" name="plan" value="maand" checked> <span><b>Per maand</b>, maandelijks opzegbaar</span></label>
      <label class="vink"><input type="radio" name="plan" value="jaar"> <span><b>Per jaar</b> (voordeliger dan per maand)</span></label>
      <label class="vink"><input type="checkbox" id="vAkkoord"> <span>Ik ga akkoord met de <a href="voorwaarden.html" target="_blank">algemene voorwaarden</a> en heb de <a href="privacy.html" target="_blank">privacyverklaring</a> gelezen.</span></label>
      <label class="vink"><input type="checkbox" id="vDirect"> <span>Ik wil direct beginnen. Ik weet dat ik daardoor mijn herroepingsrecht verlies zodra de dienst geleverd is${proef ? ', en dat na de proef automatisch het gekozen bedrag wordt afgeschreven tot ik opzeg' : ''}.</span></label>
      <p><button class="knop" id="startKnop">${proef ? 'Start proef: betaal ' + euro(p.proef.bedrag) + ' met iDEAL' : 'Betaal met iDEAL'}</button></p>
      <p class="klein zacht">U betaalt via Mollie. Met deze iDEAL-betaling geeft u ook toestemming voor de automatische incasso van het abonnement.</p>`;
  }
  el.innerHTML = h;
  const k = $('#startKnop'); if (k) k.onclick = start;
  const o = $('#opzeggen'); if (o) o.onclick = opzeggen;
  const v = $('#vernieuw'); if (v) v.onclick = laad;
}
async function start(e) {
  if (!$('#vAkkoord').checked || !$('#vDirect').checked) return melding('Zet eerst beide vinkjes.', true);
  e.target.disabled = true;
  try {
    const plan = document.querySelector('input[name=plan]:checked').value, pakket = document.querySelector('input[name=pakket]:checked').value;
    const j = await functie('ouder', { actie: 'start', pakket, plan, akkoord: ST.st.voorwaarden, directStarten: true });
    if (!/^https:\/\/([a-z0-9-]+\.)*mollie\.com\//.test(j.betaalUrl)) throw new Error('Onverwachte betaallink');
    location.href = j.betaalUrl;
  } catch (err) { e.target.disabled = false; melding(err.message, true); }
}
async function opzeggen(e) {
  if (!confirm('Weet u zeker dat u wilt opzeggen?')) return;
  e.target.disabled = true;
  try { await functie('ouder', { actie: 'opzeggen' }); melding('Uw abonnement is opgezegd. U ontvangt geen nieuwe afschrijvingen.'); await laad(); }
  catch (err) { e.target.disabled = false; melding(err.message, true); }
}

// ---------- kinderen ----------
function samenvatting(s) {
  if (!s) return 'nog niet geoefend';
  const weken = Object.keys(s.week || {}).sort(), dezeWeek = weken.length ? Math.round((s.week[weken.at(-1)] || 0) / 60) : 0;
  return [s.niv ? 'niveau ' + s.niv : 'instaptoets nog niet gedaan', (s.aantal || 0) + ' opgaven', dezeWeek + ' min. in de laatste week'].join(' · ');
}
function tekenKinderen() {
  const { kinderen, voortgang, apparaten, st } = ST, el = $('#kinderen');
  if (!kinderen.length) { el.innerHTML = '<p class="zacht">Nog geen kinderen toegevoegd.</p>'; return; }
  el.innerHTML = kinderen.map(k => {
    const apps = ['rekenen', 'taal'].map(a => {
      const v = voortgang.find(x => x.kind_id === k.id && x.app === a);
      return `<p class="klein"><b>${APPNAAM[a]}:</b> ${esc(samenvatting(v && v.staat))}${v ? ' · laatst ' + datum(v.bijgewerkt) : ''}
        ${st.toegang.ok && (PAKKET[(st.abonnement || {}).pakket] || PAKKET.combi).apps.includes(a) ? `<button class="knop zacht klein" data-koppel="${esc(k.id)}" data-app="${a}">Koppel apparaat</button>` : ''}</p>`;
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
  const r = KIND_BEWERK ? await sb.from('kinderen').update(rij).eq('id', KIND_BEWERK) : await sb.from('kinderen').insert(rij);
  if (r.error) return melding(/4 kinderen/.test(r.error.message) ? 'U kunt hooguit 4 kinderen toevoegen.' : 'Opslaan lukte niet: ' + r.error.message, true);
  toon('#fKind', false); await laad();
}
async function wisKind(id) {
  const k = ST.kinderen.find(x => x.id === id);
  if (!confirm(`${k.naam} en alle voortgang definitief verwijderen?`)) return;
  const r = await sb.from('kinderen').delete().eq('id', id);
  if (r.error) return melding(r.error.message, true);
  melding('Verwijderd.'); await laad();
}
async function koppel(kind, app) {
  try {
    const j = await functie('ouder', { actie: 'koppelcode', kind, app });
    $('#kpNaam').textContent = ST.kinderen.find(x => x.id === kind).naam;
    $('#kpApp').textContent = APPNAAM[app];
    $('#kpCode').textContent = j.code;
    $('#kpLink').textContent = j.link; $('#kpLink').href = j.link;
    $('#koppelKaart').hidden = false; $('#koppelKaart').scrollIntoView({ behavior: 'smooth' });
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
async function verwijder() {
  if ($('#bevestig').value.trim() !== 'VERWIJDER') return melding('Typ VERWIJDER om te bevestigen.', true);
  try { await functie('ouder', { actie: 'verwijderen', bevestig: 'VERWIJDER' }); await sb.auth.signOut(); alert('Uw account en alle gegevens zijn verwijderd.'); location.href = './'; }
  catch (e) { melding(e.message, true); }
}

// ---------- opstart ----------
(async function () {
  if (!LIVE) { toon('#nietLive'); return; }
  $('#kGroep').innerHTML = '<option value="">Kies…</option>' + GROEPEN.map(g => `<option>${g}</option>`).join('');
  inlogFormulier(laad);
  $('#uitlog').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  $('#kindNieuwKnop').onclick = () => kindFormulier(null);
  $('#kindAnnuleer').onclick = () => toon('#fKind', false);
  $('#fKind').addEventListener('submit', bewaarKind);
  $('#export').onclick = exporteer;
  $('#verwijder').onclick = verwijder;
  $('#kpSluit').onclick = () => { $('#koppelKaart').hidden = true; };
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
  if (new URLSearchParams(location.search).get('betaling') === 'terug') {
    history.replaceState(null, '', 'account.html');
    for (let i = 0; i < 10 && ST && ST.st.abonnement && ST.st.abonnement.status === 'wacht_op_betaling'; i++) { await new Promise(r => setTimeout(r, 2000)); await laad(); }
    if (ST && ST.st.toegang.ok) melding('Gelukt! Voeg nu uw kind toe en koppel het apparaat.');
  }
})();
