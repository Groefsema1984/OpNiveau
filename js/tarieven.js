// Prijzen voor op de website. © 2026 Op Niveau
// LET OP: de server rekent zelf (platform/supabase/functions/_shared/regels.js). Deze kopie is alleen om te tonen;
// platformtest.mjs controleert dat beide gelijk zijn.
'use strict';
const TARIEVEN = {
  proefDagen: 7,
  pakketten: {
    rekenen: { maand: '2.50', jaar: '20.00' },
    taal:    { maand: '2.50', jaar: '20.00' },
    combi:   { maand: '4.00', jaar: '35.00' },
    woordjes:{ maand: '1.50', jaar: '12.00' },
    engels:  { maand: '2.50', jaar: '20.00' },
    geschiedenis: { maand: '2.50', jaar: '20.00' },
    topo: { maand: '2.50', jaar: '20.00' },
    verkeer: { maand: '2.50', jaar: '20.00' },   // nog niet op de site (OPNIVEAU.toon)
    typen: { maand: '2.50', jaar: '20.00' },   // nog niet op de site (OPNIVEAU.toon)
    natuur: { maand: '2.50', jaar: '20.00' },   // nog niet op de site (OPNIVEAU.toon)
  },
  extra: { woordjes: { maand: '1.50', jaar: '12.00' }, engels: { maand: '2.50', jaar: '20.00' }, geschiedenis: { maand: '2.50', jaar: '20.00' }, topo: { maand: '2.50', jaar: '20.00' }, verkeer: { maand: '2.50', jaar: '20.00' }, typen: { maand: '2.50', jaar: '20.00' }, natuur: { maand: '2.50', jaar: '20.00' } },   // Woordjes, Engels, Geschiedenis, Topo of Verkeer erbij bij een ander pakket, per kind
  // staffel Rekenen, Taal, Topo: Topo erbij bij Rekenen of Taal +€1,50/+€15, bij Rekenen + Taal +€1/+€10 (zie regels.js)
  extraStaffel: { topo: { rekenen: { maand: '1.50', jaar: '15.00' }, taal: { maand: '1.50', jaar: '15.00' }, combi: { maand: '1.00', jaar: '10.00' } } },
  korting: [0, 0.40, 0.50, 0.60],      // 1e kind volle prijs, 2e kind 40% korting, 3e 50%, 4e 60%
};
const PAKKETNAAM = { combi: 'Rekenen + Taal', rekenen: 'Alleen Rekenen', taal: 'Alleen Taal', woordjes: 'Alleen Woordjes', engels: 'Alleen Engels', geschiedenis: 'Alleen Geschiedenis', topo: 'Alleen Topo', verkeer: 'Alleen Verkeer', typen: 'Alleen Typen', natuur: 'Alleen Natuur & Techniek' };
const EXTRAKORT = { woordjes: 'Woordjes', engels: 'Engels', geschiedenis: 'Geschiedenis', topo: 'Topo', verkeer: 'Verkeer', typen: 'Typen', natuur: 'Natuur & Techniek' };
// prijs per kind en totaal in centen; `t` mag ook de prijzen van de server zijn ({pakketten, extra, korting})
// `extra`: lijst van extra modules (bijv. ['woordjes', 'engels']); niet bij het pakket van die app zelf
function extraPrijsSite(x, pakket, plan, t = TARIEVEN) {
  const st = t.extraStaffel && t.extraStaffel[x] && t.extraStaffel[x][pakket];
  return (st || t.extra[x])[plan];
}
function gezinsprijs(pakket, plan, kinderen, t = TARIEVEN, extra = []) {
  const n = Math.min(t.korting.length, Math.max(1, kinderen | 0));
  const ex = (extra || []).filter(x => t.extra && t.extra[x] && x !== pakket);
  const basis = Math.round(parseFloat(t.pakketten[pakket][plan]) * 100) + ex.reduce((s, x) => s + Math.round(parseFloat(extraPrijsSite(x, pakket, plan, t)) * 100), 0);
  const perKind = []; for (let i = 0; i < n; i++) perKind.push(Math.round(basis * (1 - t.korting[i])));
  return { perKind, totaal: perKind.reduce((a, b) => a + b, 0) };
}
const euroC = c => '€' + (c / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');
