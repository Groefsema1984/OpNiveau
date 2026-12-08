// Brengt de goedgekeurde App Store-versie uit (alleen bij PENDING_DEVELOPER_RELEASE).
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
const v = (await api('GET', '/v1/apps/' + app.id + '/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PENDING_DEVELOPER_RELEASE&limit=1')).data[0];
if (!v) { console.log('Geen versie die wacht op uitbrengen.'); process.exit(0); }
await api('POST', '/v1/appStoreVersionReleaseRequests', { data: { type: 'appStoreVersionReleaseRequests', relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
console.log('✓ versie ' + v.attributes.versionString + ' uitgebracht. Link: https://apps.apple.com/nl/app/id' + app.id);
