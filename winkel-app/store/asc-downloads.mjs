// Downloads uit App Store Connect (App Analytics, rapport "App Downloads Standard").
// Zet één keer een doorlopende rapportaanvraag klaar; Apple maakt daarna elke dag een rapport (eerste data na 1-2 dagen).
// Toont alleen totalen per week en per soort download (geen persoonsgegevens). Start: verhoog downloads-run.txt.
// Geheimen via env: ASC_KEY (p8), ASC_KEY_ID, ASC_ISSUER. Logt geen geheimen.
import crypto from 'node:crypto';
import fs from 'node:fs';

const BUNDLE = process.env.BUNDLE || 'nl.opniveau.app';
import zlib from 'node:zlib';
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
const app = (await api('GET', '/v1/apps?filter[bundleId]=' + BUNDLE)).data[0];
let req = (await api('GET', '/v1/apps/' + app.id + '/analyticsReportRequests?filter[accessType]=ONGOING')).data.find(r => !r.attributes.stoppedDueToInactivity);
if (!req) {
  req = (await api('POST', '/v1/analyticsReportRequests', { data: { type: 'analyticsReportRequests', attributes: { accessType: 'ONGOING' }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
  console.log('✓ doorlopende rapportaanvraag aangemaakt; Apple levert de eerste cijfers over 1-2 dagen');
}
const rep = (await api('GET', '/v1/analyticsReportRequests/' + req.id + '/reports?filter[name]=' + encodeURIComponent('App Downloads Standard'))).data[0];
if (!rep) { console.log('Nog geen rapport "App Downloads Standard" beschikbaar. Probeer het over een dag opnieuw.'); process.exit(0); }
const inst = [];
let url = '/v1/analyticsReports/' + rep.id + '/instances?filter[granularity]=DAILY&limit=200';
while (url) { const j = await api('GET', url); inst.push(...j.data); url = j.links?.next ? j.links.next.replace('https://api.appstoreconnect.apple.com', '') : null; }
const perDag = {}, soort = {}, land = {};
for (const i of inst) {
  for (const seg of (await api('GET', '/v1/analyticsReportInstances/' + i.id + '/segments')).data) {
    const buf = Buffer.from(await (await fetch(seg.attributes.url)).arrayBuffer());
    const txt = zlib.gunzipSync(buf).toString('utf8').trim().split('\n');
    const kop = txt.shift().split('\t').map(x => x.replace(/"/g, ''));
    const k = (n) => kop.indexOf(n);
    for (const regel of txt) {
      const v = regel.split('\t').map(x => x.replace(/"/g, ''));
      const n = Number(v[k('Counts')]) || 0, d = v[k('Date')], s = v[k('Download Type')];
      perDag[d] ??= { eerste: 0, opnieuw: 0 };
      if (/first/i.test(s)) perDag[d].eerste += n; else perDag[d].opnieuw += n;
      soort[s] = (soort[s] || 0) + n;
      if (/first/i.test(s)) land[v[k('Territory')]] = (land[v[k('Territory')]] || 0) + n;
    }
  }
}
const dagen = Object.keys(perDag).sort();
if (!dagen.length) { console.log('Rapport bestaat, maar nog zonder dagen. Probeer het morgen opnieuw.'); process.exit(0); }
// week = maandag t/m zondag
const week = (d) => { const t = new Date(d + 'T12:00:00Z'); const w = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - w); return t.toISOString().slice(0, 10); };
const perWeek = {};
for (const d of dagen) { const w = week(d); perWeek[w] ??= { eerste: 0, opnieuw: 0 }; perWeek[w].eerste += perDag[d].eerste; perWeek[w].opnieuw += perDag[d].opnieuw; }
console.log('DOWNLOADS ' + BUNDLE + ' (' + dagen[0] + ' t/m ' + dagen.at(-1) + ')');
for (const [w, x] of Object.entries(perWeek).sort()) console.log('week vanaf ' + w + ': ' + x.eerste + ' eerste downloads, ' + x.opnieuw + ' opnieuw');
for (const d of dagen.slice(-7)) console.log('  ' + d + ': ' + perDag[d].eerste + ' eerste, ' + perDag[d].opnieuw + ' opnieuw');
console.log('totaal eerste downloads: ' + dagen.reduce((a, d) => a + perDag[d].eerste, 0));
console.log('per land (eerste): ' + Object.entries(land).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l, n]) => l + ' ' + n).join(', '));
console.log('soorten: ' + Object.entries(soort).map(([s, n]) => s + ' ' + n).join(', '));
