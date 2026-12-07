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

// 1. Inhoudsrechten
try {
  await api('PATCH', '/v1/apps/' + app.id, { data: { type: 'apps', id: app.id, attributes: { contentRightsDeclaration: 'USES_THIRD_PARTY_CONTENT' } } });
  ok('inhoudsrechten');
} catch (e) { fout('inhoudsrechten', e); }

// 2. App-info: privacy-URL (nl-NL) + leeftijd
const infos = (await api('GET', '/v1/apps/' + app.id + '/appInfos')).data;
const info = infos.find(i => i.attributes.appStoreState !== 'READY_FOR_SALE') || infos[0];
try {
  const locs = (await api('GET', '/v1/appInfos/' + info.id + '/appInfoLocalizations')).data;
  const nl = locs.find(l => l.attributes.locale === 'nl-NL') || locs[0];
  await api('PATCH', '/v1/appInfoLocalizations/' + nl.id, { data: { type: 'appInfoLocalizations', id: nl.id, attributes: { privacyPolicyUrl: T.privacyUrl, subtitle: T.ondertitel } } });
  ok('privacy-URL en ondertitel');
} catch (e) { fout('privacy-URL', e); }

try {
  const decl = (await api('GET', '/v1/appInfos/' + info.id + '/ageRatingDeclaration')).data;
  const sla = new Set(['kidsAgeBand', 'ageRatingOverride', 'ageRatingOverrideV2', 'koreaAgeRatingOverride', 'developerAgeRatingInfoUrl']);
  const ENUM = new Set(['alcoholTobaccoOrDrugUseOrReferences','contests','gamblingSimulated','gunsOrOtherWeapons','medicalOrTreatmentInformation','profanityOrCrudeHumor','sexualContentGraphicAndNudity','sexualContentOrNudity','horrorOrFearThemes','matureOrSuggestiveThemes','violenceCartoonOrFantasy','violenceRealistic','violenceRealisticProlongedGraphicOrSadistic']);
  const attrs = {};
  const BOOL = ['advertising','ageAssurance','gambling','healthOrWellnessTopics','lootBox','messagingAndChat','parentalControls','socialMedia','unrestrictedWebAccess','userGeneratedContent','datingAndRelationships','sharedLocation'];
  for (const k of Object.keys(decl.attributes)) { if (ENUM.has(k)) attrs[k] = 'NONE'; else if (BOOL.includes(k)) attrs[k] = false; }
  await api('PATCH', '/v1/ageRatingDeclarations/' + decl.id, { data: { type: 'ageRatingDeclarations', id: decl.id, attributes: attrs } });
  ok('leeftijd: ' + Object.keys(attrs).length + ' vragen op nee/geen');
} catch (e) { fout('leeftijd', e); }

// 3. Versie 1.0: teksten, copyright
const vers = (await api('GET', '/v1/apps/' + app.id + '/appStoreVersions?filter[platform]=IOS')).data;
const v = vers.find(x => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'].includes(x.attributes.appStoreState || x.attributes.appVersionState)) || vers[0];
try {
  await api('PATCH', '/v1/appStoreVersions/' + v.id, { data: { type: 'appStoreVersions', id: v.id, attributes: { copyright: T.copyright, releaseType: 'MANUAL' } } });
  ok('copyright en handmatig uitbrengen');
} catch (e) { fout('versie', e); }
try {
  const locs = (await api('GET', '/v1/appStoreVersions/' + v.id + '/appStoreVersionLocalizations')).data;
  const nl = locs.find(l => l.attributes.locale === 'nl-NL') || locs[0];
  await api('PATCH', '/v1/appStoreVersionLocalizations/' + nl.id, { data: { type: 'appStoreVersionLocalizations', id: nl.id, attributes: {
    description: T.beschrijving, keywords: T.trefwoorden, promotionalText: T.promotietekst, supportUrl: T.supportUrl, marketingUrl: T.marketingUrl } } });
  ok('beschrijving, trefwoorden, promotietekst, links');
} catch (e) { fout('beschrijving', e); }

// 4. Notitie voor de keurder
try {
  const attrs = { contactFirstName: T.review.voornaam, contactLastName: T.review.achternaam, contactEmail: T.review.email, demoAccountRequired: false, notes: T.review.notitie };
  if (process.env.ASC_TEL) attrs.contactPhone = process.env.ASC_TEL;
  let det = null;
  try { det = (await api('GET', '/v1/appStoreVersions/' + v.id + '/appStoreReviewDetail')).data; } catch {}
  // Bestaande notitie (met echte koppelcodes, alleen in App Store Connect) nooit overschrijven.
  if (det && det.attributes && det.attributes.notes) { delete attrs.notes; delete attrs.contactFirstName; delete attrs.contactLastName; delete attrs.contactEmail; }
  if (det) await api('PATCH', '/v1/appStoreReviewDetails/' + det.id, { data: { type: 'appStoreReviewDetails', id: det.id, attributes: attrs } });
  else await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: attrs, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
  ok('notitie voor de keurder' + (attrs.contactPhone ? '' : ' (telefoon nog leeg)'));
} catch (e) { fout('notitie keurder', e); }

// 5. Prijs: gratis
try {
  const pp = (await api('GET', '/v1/apps/' + app.id + '/appPricePoints?filter[territory]=NLD&limit=200')).data;
  const gratis = pp.find(p => Number(p.attributes.customerPrice) === 0);
  await api('POST', '/v1/appPriceSchedules', {
    data: { type: 'appPriceSchedules', relationships: {
      app: { data: { type: 'apps', id: app.id } },
      baseTerritory: { data: { type: 'territories', id: 'NLD' } },
      manualPrices: { data: [{ type: 'appPrices', id: '${prijs}' }] } } },
    included: [{ type: 'appPrices', id: '${prijs}', attributes: { startDate: null }, relationships: { appPricePoint: { data: { type: 'appPricePoints', id: gratis.id } } } }],
  });
  ok('prijs: gratis');
} catch (e) { fout('prijs', e); }

// 6. Beschikbaarheid: alle landen
try {
  let bestaat = null;
  try { bestaat = (await api('GET', '/v1/apps/' + app.id + '/appAvailabilityV2')).data; } catch {}
  if (bestaat) ok('beschikbaarheid stond al');
  else {
    const terr = []; let url = '/v1/territories?limit=200';
    while (url) { const r = await api('GET', url); terr.push(...r.data); url = r.links?.next ? r.links.next.replace('https://api.appstoreconnect.apple.com', '') : null; }
    await api('POST', '/v2/appAvailabilities', {
      data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true }, relationships: {
        app: { data: { type: 'apps', id: app.id } },
        territoryAvailabilities: { data: terr.map((t, i) => ({ type: 'territoryAvailabilities', id: '${t' + i + '}' })) } } },
      included: terr.map((t, i) => ({ type: 'territoryAvailabilities', id: '${t' + i + '}', attributes: { available: true }, relationships: { territory: { data: { type: 'territories', id: t.id } } } })),
    });
    ok('beschikbaarheid: ' + terr.length + ' landen');
  }
} catch (e) { fout('beschikbaarheid', e); }
// China (vasteland) niet: Apple eist daar een veiligheidsbeoordeling en AIGC-verklaring
try {
  const av = (await api('GET', '/v1/apps/' + app.id + '/appAvailabilityV2')).data;
  let url = '/v2/appAvailabilities/' + av.id + '/territoryAvailabilities?limit=200&include=territory', chn = null;
  while (url && !chn) { const j = await api('GET', url); chn = j.data.find(t => t.relationships?.territory?.data?.id === 'CHN'); url = j.links?.next ? j.links.next.replace('https://api.appstoreconnect.apple.com', '') : null; }
  if (!chn) ok('China staat niet in de lijst');
  else if (chn.attributes.available === false) ok('China stond al uit');
  else { await api('PATCH', '/v1/territoryAvailabilities/' + chn.id, { data: { type: 'territoryAvailabilities', id: chn.id, attributes: { available: false } } }); ok('China (vasteland) uitgezet'); }
} catch (e) { fout('China uitzetten', e); }

// 7. Stand builds
try {
  const b = (await api('GET', '/v1/builds?filter[app]=' + app.id + '&sort=-uploadedDate&limit=3')).data;
  ok('builds: ' + (b.map(x => x.attributes.version + ' ' + x.attributes.processingState).join(', ') || 'nog geen'));
} catch (e) { fout('builds', e); }
