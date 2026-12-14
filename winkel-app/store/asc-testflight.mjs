// Vult de App Store-pagina via de App Store Connect API (Node 24, geen pakketten).
// Geheimen via env: ASC_KEY (p8), ASC_KEY_ID, ASC_ISSUER. Logt geen geheimen.
import crypto from 'node:crypto';
import fs from 'node:fs';

const BUNDLE = 'nl.opniveau.app';
const T = JSON.parse(fs.readFileSync(new URL('./asc-teksten.json', import.meta.url)));
const b64 = (b) => Buffer.from(b).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' }));
  const p = b64(JSON.stringify({ iss: process.env.ASC_ISSUER, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }));
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + p), { key: process.env.ASC_KEY, dsaEncoding: 'ieee-p1363' });
  return h + '.' + p + '.' + b64(sig);
}
const TOKEN = jwt();
async function api(method, path, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + path, {
    method, headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch {}
  if (!r.ok) {
    const e = new Error(method + ' ' + path.split('?')[0] + ' -> ' + r.status + ' ' + (j?.errors || []).map(x => x.code + ': ' + x.detail).join(' / '));
    e.status = r.status; throw e;
  }
  return j;
}
const ok = (s) => console.log('✓ ' + s);
const fout = (s, e) => { console.log('✗ ' + s + ': ' + e.message); process.exitCode = 1; };


const app = (await api('GET', '/v1/apps?filter[bundleId]=' + BUNDLE)).data[0];
ok('app ' + app.id);
const LOC = 'nl-NL', GROEP = 'Familie en vrienden', BOUW = process.env.BOUW || (String(await import('node:fs').then(f => f.readFileSync(new URL('./testflight-run.txt', import.meta.url), 'utf8'))).match(/bouw\s+(\d+)/i) || [0, '8'])[1];
const WAT = 'Nieuw in 1.2: tik in WhatsApp op een koppellink van je ouder, dan opent meteen deze app. Of tik op Koppelen en scan de QR-code met de camera. Klopt er iets niet? Maak een schermafbeelding en stuur die als feedback.';

// 1. Testinformatie (taal, feedbackadres, beschrijving)
try {
  const l = (await api('GET', '/v1/apps/' + app.id + '/betaAppLocalizations')).data;
  const attrs = { feedbackEmail: T.review.email, description: T.ondertitel ? T.ondertitel + '. ' + WAT : WAT, privacyPolicyUrl: T.privacyUrl || 'https://op-niveau.nl/privacy.html', marketingUrl: 'https://op-niveau.nl/' };
  const nl = l.find(x => x.attributes.locale === LOC);
  if (nl) await api('PATCH', '/v1/betaAppLocalizations/' + nl.id, { data: { type: 'betaAppLocalizations', id: nl.id, attributes: attrs } });
  else await api('POST', '/v1/betaAppLocalizations', { data: { type: 'betaAppLocalizations', attributes: { ...attrs, locale: LOC }, relationships: { app: { data: { type: 'apps', id: app.id } } } } });
  ok('testinformatie');
} catch (e) { fout('testinformatie', e); }

// 2. Gegevens voor de bètakeuring: overgenomen uit de keurdersnotitie van de App Store-versie (codes en telefoon staan niet in de repo)
try {
  const v = (await api('GET', '/v1/apps/' + app.id + '/appStoreVersions?filter[platform]=IOS&limit=1')).data[0];
  const rd = (await api('GET', '/v1/appStoreVersions/' + v.id + '/appStoreReviewDetail')).data.attributes;
  const bd = (await api('GET', '/v1/apps/' + app.id + '/betaAppReviewDetail')).data;
  await api('PATCH', '/v1/betaAppReviewDetails/' + bd.id, { data: { type: 'betaAppReviewDetails', id: bd.id, attributes: {
    contactFirstName: rd.contactFirstName, contactLastName: rd.contactLastName, contactEmail: rd.contactEmail, contactPhone: rd.contactPhone,
    demoAccountRequired: false, notes: rd.notes } } });
  ok('gegevens bètakeuring' + (rd.contactPhone ? '' : ' (telefoon ontbreekt!)'));
} catch (e) { fout('gegevens bètakeuring', e); }

// 3. Build
let build = null;
try {
  build = (await api('GET', '/v1/builds?filter[app]=' + app.id + '&filter[version]=' + BOUW + '&limit=1')).data[0];
  ok('build ' + BOUW + ' (' + build.attributes.processingState + ', versleuteling: ' + build.attributes.usesNonExemptEncryption + ')');
  if (build.attributes.usesNonExemptEncryption == null) {
    await api('PATCH', '/v1/builds/' + build.id, { data: { type: 'builds', id: build.id, attributes: { usesNonExemptEncryption: false } } });
    ok('exportverklaring: geen eigen versleuteling');
  }
  const bl = (await api('GET', '/v1/builds/' + build.id + '/betaBuildLocalizations')).data;
  const b = bl.find(x => x.attributes.locale === LOC);
  if (b) await api('PATCH', '/v1/betaBuildLocalizations/' + b.id, { data: { type: 'betaBuildLocalizations', id: b.id, attributes: { whatsNew: WAT } } });
  else await api('POST', '/v1/betaBuildLocalizations', { data: { type: 'betaBuildLocalizations', attributes: { locale: LOC, whatsNew: WAT }, relationships: { build: { data: { type: 'builds', id: build.id } } } } });
  ok('wat testen');
} catch (e) { fout('build', e); }

// 4. Externe groep met openbare link
let groep = null, gs = [];
try {
  gs = (await api('GET', '/v1/apps/' + app.id + '/betaGroups')).data;
  groep = gs.find(g => g.attributes.name === GROEP);
  if (!groep) groep = (await api('POST', '/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: GROEP, publicLinkEnabled: true, publicLinkLimitEnabled: true, publicLinkLimit: 30, feedbackEnabled: true }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
  else if (!groep.attributes.publicLinkEnabled) groep = (await api('PATCH', '/v1/betaGroups/' + groep.id, { data: { type: 'betaGroups', id: groep.id, attributes: { publicLinkEnabled: true, publicLinkLimitEnabled: true, publicLinkLimit: 30 } } })).data;
  ok('groep "' + GROEP + '"');
  if (build) { await api('POST', '/v1/betaGroups/' + groep.id + '/relationships/builds', { data: [{ type: 'builds', id: build.id }] }); ok('build in groep'); }
  // Ook in de interne groep(en), zodat interne testers meteen de nieuwe build krijgen
  for (const g of gs.filter(g => g.attributes.isInternalGroup)) {
    try { await api('POST', '/v1/betaGroups/' + g.id + '/relationships/builds', { data: [{ type: 'builds', id: build.id }] }); ok('build in interne groep "' + g.attributes.name + '"'); }
    catch (e) { ok('interne groep "' + g.attributes.name + '": ' + (e.message || e).slice(0, 120)); }
  }
} catch (e) { fout('groep', e); }

// 5. Insturen voor bètakeuring
try {
  if (build) { await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions', relationships: { build: { data: { type: 'builds', id: build.id } } } } }); ok('ingestuurd voor bètakeuring'); }
} catch (e) { if (/ALREADY|already/i.test(e.message)) ok('al ingestuurd'); else fout('insturen bètakeuring', e); }
try {
  if (build) { const s = (await api('GET', '/v1/builds/' + build.id + '/buildBetaDetail')).data.attributes; ok('status extern: ' + s.externalBuildState); }
  if (groep) { const g = (await api('GET', '/v1/betaGroups/' + groep.id)).data.attributes; ok('openbare link: ' + g.publicLink); }
} catch (e) { fout('status', e); }
