// Beheerscherm (alleen voor beheerders, altijd met tweestapsverificatie). © 2026 Op Niveau
'use strict';
let factor = null;
async function stap() {
  const { data } = await sb.auth.getSession();
  ['#inlog', '#mfa', '#dash'].forEach(s => toon(s, false)); toon('#uitlog', !!data.session);
  if (!data.session) return toon('#inlog');
  const aal = (await sb.auth.mfa.getAuthenticatorAssuranceLevel()).data;
  if (aal.currentLevel !== 'aal2') {
    const f = (await sb.auth.mfa.listFactors()).data;
    const bestaand = (f.totp || []).find(x => x.status === 'verified');
    if (bestaand) { factor = bestaand.id; toon('#mfaNieuw', false); }
    else {
      for (const oud of (f.all || []).filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: oud.id });
      const n = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Beheer ' + new Date().toISOString().slice(0, 10) });
      if (n.error) return melding(n.error.message, true);
      factor = n.data.id; $('#mfaQr').src = n.data.totp.qr_code; $('#mfaGeheim').textContent = n.data.totp.secret; toon('#mfaNieuw');
    }
    return toon('#mfa');
  }
  toon('#dash'); await overzicht();
}
async function overzicht() {
  const { data, error } = await sb.rpc('beheer_overzicht');
  if (error) { toon('#dash', false); return melding('Geen toegang tot beheer met dit account.', true, 8000); }
  const ps = data.per_status || {}, pp = data.per_plan || {};
  const c = [['Gezinnen', data.ouders], ['Kinderen', data.kinderen], ['In proef', ps.proef || 0], ['Betalend', (ps.actief || 0) + (ps.achterstand || 0)],
    ['Achterstand', ps.achterstand || 0], ['Opgezegd', ps.opgezegd || 0], ['Maand / jaar', (pp.maand || 0) + ' / ' + (pp.jaar || 0)], ['Rekenen / Taal / combi', ((data.per_pakket || {}).rekenen || 0) + ' / ' + ((data.per_pakket || {}).taal || 0) + ' / ' + ((data.per_pakket || {}).combi || 0)],
    ['Terugkerend per maand', euro(Number(data.mrr).toFixed(2))], ['Ontvangen 30 dagen', euro(Number(data.omzet_30d).toFixed(2))],
    ['Ontvangen totaal', euro(Number(data.omzet_totaal).toFixed(2))], ['Actief laatste 7 dagen', data.actief_7d],
    ['Rekenen / Taal', ((data.per_app || {}).rekenen || 0) + ' / ' + ((data.per_app || {}).taal || 0)]];
  $('#cijfers').innerHTML = c.map(([k, v]) => `<div class="kaart"><div class="zacht klein">${esc(k)}</div><div class="cijfer">${esc(v)}</div></div>`).join('');
  $('#ouders').innerHTML = '<tr><th>E-mail</th><th>Sinds</th><th>Status</th><th>Pakket</th><th>Plan</th><th>Tot</th><th>Kinderen</th></tr>' +
    data.recent.map(o => `<tr><td>${esc(o.email)}</td><td>${datum(o.aangemaakt)}</td><td>${esc(o.status || '–')}</td><td>${esc(o.pakket || '–')}</td><td>${esc(o.plan || '–')}</td><td>${datum(o.betaald_tot)}</td><td>${esc(o.kinderen)}</td></tr>`).join('');
  $('#log').innerHTML = '<tr><th>Tijd</th><th>Soort</th><th>Details</th></tr>' +
    data.logboek.map(l => `<tr><td>${new Date(l.tijd).toLocaleString('nl-NL')}</td><td>${esc(l.soort)}</td><td><code>${esc(JSON.stringify(l.details))}</code></td></tr>`).join('');
}
(async function () {
  if (!LIVE) return toon('#nietLive');
  inlogFormulier(stap);
  $('#uitlog').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  $('#fMfa').addEventListener('submit', async e => {
    e.preventDefault();
    const r = await sb.auth.mfa.challengeAndVerify({ factorId: factor, code: $('#mfaCode').value.replace(/\D/g, '') });
    if (r.error) return melding('Code klopt niet.', true);
    $('#mfaCode').value = ''; stap();
  });
  stap();
})();
