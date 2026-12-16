// Zet een nieuwe App Store-versie klaar (teksten, ondertitel, build, keurdersnotitie) en stuurt hem in bij INDIENEN=1.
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
const VERSIE = T.volgende_versie;
const app = (await api('GET', '/v1/apps?filter[bundleId]=' + BUNDLE)).data[0];
const vers = (await api('GET', '/v1/apps/' + app.id + '/appStoreVersions?filter[platform]=IOS&limit=20')).data;
let v = vers.find(x => x.attributes.versionString === VERSIE);
const vorige = vers.find(x => x.attributes.versionString !== VERSIE && x.attributes.appStoreState === 'READY_FOR_SALE') || vers.find(x => x.attributes.versionString !== VERSIE);
if (!v) {
  v = (await api('POST', '/v1/appStoreVersions', { data: { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: VERSIE, releaseType: 'MANUAL', copyright: T.copyright }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
  ok('versie ' + VERSIE + ' aangemaakt');
} else ok('versie ' + VERSIE + ' bestaat: ' + v.attributes.appStoreState);

// teksten van de versie
try {
  const locs = (await api('GET', '/v1/appStoreVersions/' + v.id + '/appStoreVersionLocalizations')).data;
  const nl = locs.find(l => l.attributes.locale === 'nl-NL') || locs[0];
  await api('PATCH', '/v1/appStoreVersionLocalizations/' + nl.id, { data: { type: 'appStoreVersionLocalizations', id: nl.id, attributes: {
    description: T.beschrijving, keywords: T.trefwoorden, promotionalText: T.promotietekst, supportUrl: T.supportUrl, marketingUrl: T.marketingUrl, whatsNew: T.nieuw_in_versie } } });
  ok('beschrijving, trefwoorden, wat is er nieuw');
} catch (e) { fout('teksten', e); }

// ondertitel (app-info die bij de nieuwe versie hoort)
try {
  const infos = (await api('GET', '/v1/apps/' + app.id + '/appInfos')).data;
  const info = infos.find(i => !['READY_FOR_SALE', 'READY_FOR_DISTRIBUTION'].includes(i.attributes.appStoreState || i.attributes.state)) || infos[0];
  const locs = (await api('GET', '/v1/appInfos/' + info.id + '/appInfoLocalizations')).data;
  const nl = locs.find(l => l.attributes.locale === 'nl-NL') || locs[0];
  await api('PATCH', '/v1/appInfoLocalizations/' + nl.id, { data: { type: 'appInfoLocalizations', id: nl.id, attributes: { subtitle: T.ondertitel_volgende } } });
  ok('ondertitel: ' + T.ondertitel_volgende);
} catch (e) { fout('ondertitel', e); }

// keurdersnotitie: nieuwe tekst (1.2: één code voor alle vakken); de code zelf vult Sander in App Store Connect in, nooit in deze openbare repo
try {
  let oud = null, det = null;
  try { oud = (await api('GET', '/v1/appStoreVersions/' + vorige.id + '/appStoreReviewDetail')).data; } catch {}
  try { det = (await api('GET', '/v1/appStoreVersions/' + v.id + '/appStoreReviewDetail')).data; } catch {}
  const a = oud ? oud.attributes : {};
  const notes = (det && det.attributes.notes) ? det.attributes.notes : (T.review.notitie_extra + '\n\n' + T.review.notitie);
  const attrs = { contactFirstName: a.contactFirstName || T.review.voornaam, contactLastName: a.contactLastName || T.review.achternaam, contactEmail: a.contactEmail || T.review.email, contactPhone: a.contactPhone || undefined, demoAccountRequired: false, notes };
  if (det) await api('PATCH', '/v1/appStoreReviewDetails/' + det.id, { data: { type: 'appStoreReviewDetails', id: det.id, attributes: attrs } });
  else await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: attrs, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
  ok('keurdersnotitie (' + notes.length + ' tekens, telefoon ' + (attrs.contactPhone ? 'ja' : 'nee') + ')');
} catch (e) { fout('keurdersnotitie', e); }

// build koppelen: nieuwste verwerkte build met dit versienummer
let build = null;
try {
  const pre = (await api('GET', '/v1/preReleaseVersions?filter[app]=' + app.id + '&filter[version]=' + VERSIE + '&filter[platform]=IOS')).data[0];
  if (pre) {
    const b = (await api('GET', '/v1/builds?filter[preReleaseVersion]=' + pre.id + '&sort=-uploadedDate&limit=5')).data;
    console.log('builds ' + VERSIE + ': ' + b.map(x => x.attributes.version + '=' + x.attributes.processingState).join(', '));
    build = b.find(x => x.attributes.processingState === 'VALID');
  }
  if (build) {
    if (build.attributes.usesNonExemptEncryption == null) await api('PATCH', '/v1/builds/' + build.id, { data: { type: 'builds', id: build.id, attributes: { usesNonExemptEncryption: false } } });
    await api('PATCH', '/v1/appStoreVersions/' + v.id + '/relationships/build', { data: { type: 'builds', id: build.id } });
    ok('build ' + build.attributes.version + ' gekoppeld');
  } else console.log('… nog geen verwerkte build voor ' + VERSIE);
} catch (e) { fout('build', e); }

// insturen
if (process.env.INDIENEN === '1') {
  let rd = null; try { rd = (await api('GET', '/v1/appStoreVersions/' + v.id + '/appStoreReviewDetail')).data; } catch {}
  if (!build) fout('insturen', new Error('geen build'));
  else if (!rd || /\(code\)/.test(rd.attributes.notes || '')) fout('insturen', new Error('keurderscode staat nog niet in de notitie (vul hem in App Store Connect in)'));
  else try {
    const open = (await api('GET', '/v1/reviewSubmissions?filter[app]=' + app.id + '&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW')).data[0];
    const sub = open || (await api('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
    try { await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } }, appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } }); } catch (e) { console.log('item: ' + e.message); }
    await api('PATCH', '/v1/reviewSubmissions/' + sub.id, { data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } } });
    ok('INGESTUURD: versie ' + VERSIE);
  } catch (e) { fout('insturen', e); }
}
const nu = (await api('GET', '/v1/appStoreVersions/' + v.id)).data;
console.log('stand: ' + nu.attributes.versionString + ' ' + nu.attributes.appStoreState);
