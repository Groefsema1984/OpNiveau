// Bouwt de map www/ voor de winkel-app uit de live bron van op-niveau.nl (repo doorsturen-op-niveau, map app/ + huisstijl/).
// Gebruik: BRON=/pad/naar/doorsturen-op-niveau node scripts/maak-www.mjs
import fs from 'node:fs';
import path from 'node:path';
const BRON = process.env.BRON || '../../doorsturen-op-niveau';
const UIT = 'www';
fs.rmSync(UIT, { recursive: true, force: true });
fs.mkdirSync(path.join(UIT, 'app'), { recursive: true });
fs.cpSync(path.join(BRON, 'app'), path.join(UIT, 'app'), { recursive: true });
fs.cpSync(path.join(BRON, 'huisstijl'), path.join(UIT, 'huisstijl'), { recursive: true });
// Zonder internet laat de app deze pagina zien (server.errorPath).
fs.writeFileSync(path.join(UIT, 'offline.html'), `<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Op Niveau</title>
<body style="margin:0;font-family:system-ui,sans-serif;background:#0C1D48;color:#fff;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px;box-sizing:border-box">
<div><img src="huisstijl/logo/icoon.svg" width="96" height="96" alt=""><h1 style="font-size:1.5rem">Geen internet</h1><p style="color:#C9D2EA">Op Niveau heeft internet nodig om je voortgang op te halen. Controleer de wifi en probeer het opnieuw.</p>
<p><a href="https://op-niveau.nl/app/?winkel=1" style="display:inline-block;background:#F28C28;color:#1B1206;padding:12px 20px;border-radius:12px;font-weight:700;text-decoration:none">Opnieuw proberen</a></p></div></body></html>`);
// Startpagina van de app: meteen door naar het startscherm, in winkel-modus (geen kooplinks).
fs.writeFileSync(path.join(UIT, 'index.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=app/index.html?winkel=1"><title>Op Niveau</title>');
console.log('www klaar uit', BRON);
