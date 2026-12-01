// Gedeelde hulpjes voor het ouderportaal en het beheerscherm. © 2026 Op Niveau
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const C = window.OPNIVEAU || {};
const LIVE = !!(C.supabaseUrl && C.supabaseAnonKey);
const sb = LIVE ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'opniveau-ouder' },
}) : null;

function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function melding(t, fout = false, ms = 5000) {
  const d = document.createElement('div'); d.className = 'melding' + (fout ? ' fout' : ''); d.setAttribute('role', fout ? 'alert' : 'status');
  d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), ms);
}
function toon(el, aan = true) { (typeof el === 'string' ? $(el) : el).classList.toggle('verborgen', !aan); }
const datum = d => d ? new Date(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) : '–';
const euro = v => '€' + Number(v).toFixed(2).replace('.', ',').replace(/,00$/, '');

// serverfunctie aanroepen met het inlogtoken van de ouder
async function functie(naam, body) {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error('Log opnieuw in.');
  const r = await fetch(C.supabaseUrl + '/functions/v1/' + naam, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + data.session.access_token, apikey: C.supabaseAnonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({ ok: false, fout: 'Geen geldig antwoord van de server (' + r.status + ')' }));
  if (!j.ok) throw new Error(j.fout || 'Er ging iets mis.');
  return j;
}

// inloggen met een code per e-mail
function inlogFormulier(naDoen) {
  let mail = '';
  $('#fMail').addEventListener('submit', async e => {
    e.preventDefault(); mail = $('#email').value.trim().toLowerCase();
    const knop = e.submitter; if (knop) knop.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: true } });
    if (knop) knop.disabled = false;
    if (error) return melding(error.status === 429 ? 'Even wachten: er is net al een code gestuurd.' : 'Versturen lukte niet: ' + error.message, true);
    $('#naarMail').textContent = mail; toon('#fMail', false); toon('#fCode'); $('#otp').focus();
  });
  $('#fCode').addEventListener('submit', async e => {
    e.preventDefault();
    const { error } = await sb.auth.verifyOtp({ email: mail, token: $('#otp').value.replace(/\D/g, ''), type: 'email' });
    if (error) return melding('Deze code klopt niet of is verlopen.', true);
    $('#otp').value = ''; naDoen();
  });
  $('#anderMail').addEventListener('click', () => { toon('#fCode', false); toon('#fMail'); });
}
