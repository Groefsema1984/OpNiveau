// Zet de schermafbeeldingen (winkel-app/store/plaatjes/) op de App Store-pagina (nl-NL) via de App Store Connect API.
// Vervangt bestaande plaatjes van dezelfde schermsoort. Geheimen via env: ASC_KEY, ASC_KEY_ID, ASC_ISSUER.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const BUNDLE = 'nl.opniveau.app';
const MAP = path.join(path.dirname(new URL(import.meta.url).pathname), 'plaatjes');
const SOORT = { 'iphone-6.9': 'APP_IPHONE_67', 'ipad-13': 'APP_IPAD_PRO_3GEN_129' };
const b64 = (b) => Buffer.from(b).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' }));
  const p = b64(JSON.stringify({ iss: process.env.ASC_ISSUER, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }));
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + p), { key: process.env.ASC_KEY, dsaEncoding: 'ieee-p1363' });
  return h + '.' + p + '.' + b64(sig);
}
const TOKEN = jwt();
async function api(method, p, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + p, { method, headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch {}
  if (!r.ok) throw new Error(method + ' ' + p.split('?')[0] + ' -> ' + r.status + ' ' + (j?.errors || []).map(x => x.code + ': ' + x.detail).join(' / '));
  return j;
}
const app = (await api('GET', '/v1/apps?filter[bundleId]=' + BUNDLE)).data[0];
const versies = (await api('GET', '/v1/apps/' + app.id + '/appStoreVersions?filter[platform]=IOS&limit=10')).data;
const versie = versies.find(v => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'].includes(v.attributes.appStoreState)) || versies[0];
console.log('versie', versie.attributes.versionString, versie.attributes.appStoreState);
const locs = (await api('GET', '/v1/appStoreVersions/' + versie.id + '/appStoreVersionLocalizations')).data;
const loc = locs.find(l => l.attributes.locale === 'nl-NL') || locs[0];
const sets = (await api('GET', '/v1/appStoreVersionLocalizations/' + loc.id + '/appScreenshotSets')).data;

for (const [voor, soort] of Object.entries(SOORT)) {
  const bestanden = fs.readdirSync(MAP).filter(f => f.startsWith(voor + '-') && f.endsWith('.png')).sort();
  let set = sets.find(s => s.attributes.screenshotDisplayType === soort);
  if (set) {
    const oud = (await api('GET', '/v1/appScreenshotSets/' + set.id + '/appScreenshots')).data;
    for (const o of oud) await api('DELETE', '/v1/appScreenshots/' + o.id);
    console.log(soort + ': ' + oud.length + ' oude plaatjes weg');
  } else {
    set = (await api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: soort }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } } } })).data;
  }
  for (const f of bestanden) {
    const buf = fs.readFileSync(path.join(MAP, f));
    const s = (await api('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } })).data;
    for (const op of s.attributes.uploadOperations) {
      const headers = {}; for (const h of op.requestHeaders || []) headers[h.name] = h.value;
      const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
      if (!r.ok) throw new Error('upload ' + f + ' -> ' + r.status);
    }
    const md5 = crypto.createHash('md5').update(buf).digest('hex');
    await api('PATCH', '/v1/appScreenshots/' + s.id, { data: { type: 'appScreenshots', id: s.id, attributes: { uploaded: true, sourceFileChecksum: md5 } } });
    console.log('✓ ' + soort + ' ' + f);
  }
}
// even wachten en de verwerking nakijken
await new Promise(r => setTimeout(r, 20000));
for (const s of (await api('GET', '/v1/appStoreVersionLocalizations/' + loc.id + '/appScreenshotSets')).data) {
  const pl = (await api('GET', '/v1/appScreenshotSets/' + s.id + '/appScreenshots')).data;
  console.log(s.attributes.screenshotDisplayType + ': ' + pl.map(p => p.attributes.fileName + '=' + (p.attributes.assetDeliveryState?.state || '?')).join(', '));
}
