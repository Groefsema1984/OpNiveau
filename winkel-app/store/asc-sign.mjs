// Maakt via de App Store Connect API een distributiecertificaat + App Store-profiel
// en zet ze klaar op de Mac-runner. Logt geen geheimen.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync as run } from 'node:child_process';

const BUNDLE = 'nl.opniveau.app', PROFIEL = 'OpNiveau CI App Store';
const W = process.env.WERK; // tijdelijke map
const b64 = (b) => Buffer.from(b).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' }));
  const p = b64(JSON.stringify({ iss: process.env.ASC_ISSUER, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }));
  return h + '.' + p + '.' + b64(crypto.sign('sha256', Buffer.from(h + '.' + p), { key: process.env.ASC_KEY, dsaEncoding: 'ieee-p1363' }));
}
const TOKEN = jwt();
async function api(method, path, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + path, { method, headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch {}
  if (!r.ok) throw new Error(method + ' ' + path.split('?')[0] + ' -> ' + r.status + ' ' + (j?.errors || []).map(x => x.code + ': ' + x.detail).join(' / '));
  return j;
}

// 1. Sleutel + CSR
run('openssl', ['genrsa', '-out', W + '/dist.key', '2048'], { stdio: 'ignore' });
run('openssl', ['req', '-new', '-key', W + '/dist.key', '-out', W + '/dist.csr', '-subj', '/CN=Op Niveau CI/C=NL'], { stdio: 'ignore' });
const csr = fs.readFileSync(W + '/dist.csr', 'utf8');

// 2. Certificaat. Sander koos 7-12: bij elke upload het vorige distributiecertificaat
// intrekken (de sleutel ervan bestaat niet meer; builds bij Apple merken daar niets van).
for (const c of (await api('GET', '/v1/certificates?filter[certificateType]=DISTRIBUTION&limit=50')).data) {
  await api('DELETE', '/v1/certificates/' + c.id);
  console.log('vorig distributiecertificaat ingetrokken');
}
const cert =(await api('POST', '/v1/certificates', { data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: csr } } })).data;
fs.writeFileSync(W + '/dist.cer', Buffer.from(cert.attributes.certificateContent, 'base64'));
console.log('✓ certificaat');

// 3. Profiel (eigen CI-profiel met dezelfde naam wordt vervangen)
const bid = (await api('GET', '/v1/bundleIds?filter[identifier]=' + BUNDLE)).data.find(b => b.attributes.identifier === BUNDLE);
// Directe links (applinks:op-niveau.nl) vragen de mogelijkheid "Associated Domains" op het app-ID, anders weigert het profiel ze.
{ const caps = (await api('GET', '/v1/bundleIds/' + bid.id + '/bundleIdCapabilities')).data.map(c => c.attributes.capabilityType);
  if (!caps.includes('ASSOCIATED_DOMAINS')) { await api('POST', '/v1/bundleIdCapabilities', { data: { type: 'bundleIdCapabilities', attributes: { capabilityType: 'ASSOCIATED_DOMAINS' }, relationships: { bundleId: { data: { type: 'bundleIds', id: bid.id } } } } }); console.log('✓ mogelijkheid Associated Domains aangezet'); }
  else console.log('✓ Associated Domains staat al aan'); }
for (const p of (await api('GET', '/v1/profiles?filter[name]=' + encodeURIComponent(PROFIEL))).data) await api('DELETE', '/v1/profiles/' + p.id);
const prof = (await api('POST', '/v1/profiles', { data: { type: 'profiles', attributes: { name: PROFIEL, profileType: 'IOS_APP_STORE' },
  relationships: { bundleId: { data: { type: 'bundleIds', id: bid.id } }, certificates: { data: [{ type: 'certificates', id: cert.id }] } } } })).data;
const dir = process.env.HOME + '/Library/MobileDevice/Provisioning Profiles';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/' + prof.attributes.uuid + '.mobileprovision', Buffer.from(prof.attributes.profileContent, 'base64'));
fs.writeFileSync(W + '/profiel-uuid.txt', prof.attributes.uuid);
console.log('✓ profiel');
