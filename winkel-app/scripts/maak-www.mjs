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
// Startpagina van de app: meteen door naar het startscherm, in winkel-modus (geen kooplinks).
fs.writeFileSync(path.join(UIT, 'index.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=app/index.html?winkel=1"><title>Op Niveau</title>');
console.log('www klaar uit', BRON);
