// Prijzen voor op de website van Op Niveau. © 2026 Op Niveau
// LET OP: de server rekent zelf (RekenenopNiveau: platform/supabase/functions/_shared/regels.js).
// Deze kopie is alleen om te tonen. Topo heeft nog geen prijs (null).
'use strict';
const TARIEVEN = {
  proefDagen: 7,
  apps: {
    rekenen:      { naam: 'Rekenen',      maand: 250, jaar: 2000 },
    taal:         { naam: 'Taal',         maand: 250, jaar: 2000 },
    engels:       { naam: 'Engels',       maand: 250, jaar: 2000 },
    geschiedenis: { naam: 'Geschiedenis', maand: 250, jaar: 2000 },
    woordjes:     { naam: 'Woordjes',     maand: 150, jaar: 1200 },
    topo:         { naam: 'Topo',         maand: null, jaar: null },
  },
  combi: { maand: 400, jaar: 3500 },       // Rekenen + Taal samen
  korting: [0, 0.40, 0.50, 0.60],          // 1e kind volle prijs, 2e 40%, 3e 50%, 4e 60%
};
const euro = c => '€' + (c / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');

// prijs per kind (centen) voor een lijst apps; Rekenen + Taal samen = combi
function prijsPerKind(apps, plan, t = TARIEVEN) {
  const set = new Set(apps.filter(a => t.apps[a] && t.apps[a][plan] != null));
  let c = 0;
  if (set.has('rekenen') && set.has('taal')) { c += t.combi[plan]; set.delete('rekenen'); set.delete('taal'); }
  set.forEach(a => { c += t.apps[a][plan]; });
  return c;
}
function gezinsprijs(apps, plan, kinderen, t = TARIEVEN) {
  const n = Math.min(t.korting.length, Math.max(1, kinderen | 0)), basis = prijsPerKind(apps, plan, t);
  const perKind = []; for (let i = 0; i < n; i++) perKind.push(Math.round(basis * (1 - t.korting[i])));
  return { perKind, totaal: perKind.reduce((a, b) => a + b, 0) };
}
if (typeof module !== 'undefined') module.exports = { TARIEVEN, prijsPerKind, gezinsprijs, euro };
