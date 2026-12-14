// Alleen-lezen: toont de keuringsstatus (App Store + TestFlight). Wijzigt niets.
// Geheimen via env: ASC_KEY (p8), ASC_KEY_ID, ASC_ISSUER. Logt geen geheimen.
import crypto from 'node:crypto';
import fs from 'node:fs';

const BUNDLE = 'nl.opniveau.app';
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
const app = (await api('GET', '/v1/apps?filter[bundleId]=' + BUNDLE)).data[0];
const v = (await api('GET', '/v1/apps/' + app.id + '/appStoreVersions?filter[platform]=IOS&limit=5')).data;
for (const x of v) console.log('App Store versie ' + x.attributes.versionString + ': ' + x.attributes.appStoreState);
const b = (await api('GET', '/v1/builds?filter[app]=' + app.id + '&limit=5&sort=-uploadedDate&include=buildBetaDetail')).data;
for (const x of b) console.log('build ' + x.attributes.version + ': ' + x.attributes.processingState);
const s = (await api('GET', '/v1/betaAppReviewSubmissions?filter[build]=' + b.map(x => x.id).join(','))).data;
for (const x of s) console.log('bètakeuring: ' + x.attributes.betaReviewState + ' (' + x.attributes.submittedDate + ')');
const g = (await api('GET', '/v1/betaGroups?filter[app]=' + app.id)).data;
for (const x of g) console.log('groep ' + x.attributes.name + ': link ' + (x.attributes.publicLinkEnabled ? x.attributes.publicLink : 'uit'));
// Beschikbaarheid per land (contentStatuses laat zien waarom een land niet werkt)
try {
  const av = (await api('GET', '/v1/apps/' + app.id + '/appAvailabilityV2')).data;
  console.log('nieuwe landen automatisch: ' + av.attributes?.availableInNewTerritories);
  let url = '/v2/appAvailabilities/' + av.id + '/territoryAvailabilities?limit=200&include=territory', tel = {}, nl = [];
  while (url) {
    const j = await api('GET', url);
    for (const t of j.data) {
      const k = (t.attributes.available ? 'aan' : 'uit') + ' ' + (t.attributes.contentStatuses || []).join('+');
      tel[k] = (tel[k] || 0) + 1;
      const terr = t.relationships?.territory?.data?.id;
      if (['NLD', 'BEL', 'USA', 'GBR'].includes(terr) || !terr) nl.push(terr + ' ' + JSON.stringify(t.attributes));
    }
    url = j.links?.next ? j.links.next.replace('https://api.appstoreconnect.apple.com', '') : null;
  }
  console.log('landen per status: ' + JSON.stringify(tel));
  for (const x of nl.slice(0, 6)) console.log('  ' + x);
} catch (e) { console.log('beschikbaarheid: ' + e.message); }
// Team ID (openbaar, staat in elke ondertekende app) uit het profiel van de CI: nodig voor apple-app-site-association.
try {
  const p = (await api('GET', '/v1/profiles?filter[name]=' + encodeURIComponent('OpNiveau CI App Store'))).data[0];
  const raw = p ? Buffer.from(p.attributes.profileContent, 'base64').toString('latin1') : '';
  const m = /<key>TeamIdentifier<\/key>\s*<array>\s*<string>([A-Z0-9]{10})<\/string>/.exec(raw);
  console.log('Team ID: ' + (m ? m[1] : 'niet gevonden'));
  const bid = (await api('GET', '/v1/bundleIds?filter[identifier]=' + BUNDLE)).data.find(b => b.attributes.identifier === BUNDLE);
  const caps = (await api('GET', '/v1/bundleIds/' + bid.id + '/bundleIdCapabilities')).data.map(c => c.attributes.capabilityType);
  console.log('mogelijkheden app-ID: ' + (caps.join(', ') || 'geen'));
} catch (e) { console.log('Team ID: ' + e.message); }
