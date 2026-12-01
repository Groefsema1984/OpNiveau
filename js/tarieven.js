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
  },
  korting: [0, 0.40, 0.50, 0.60],      // 1e kind volle prijs, 2e kind 40% korting, 3e 50%, 4e 60%
};
const PAKKETNAAM = { combi: 'Rekenen + Taal', rekenen: 'Alleen Rekenen', taal: 'Alleen Taal' };
// prijs per kind en totaal in centen; `t` mag ook de prijzen van de server zijn ({pakketten, korting})
function gezinsprijs(pakket, plan, kinderen, t = TARIEVEN) {
  const n = Math.min(t.korting.length, Math.max(1, kinderen | 0)), basis = Math.round(parseFloat(t.pakketten[pakket][plan]) * 100);
  const perKind = []; for (let i = 0; i < n; i++) perKind.push(Math.round(basis * (1 - t.korting[i])));
  return { perKind, totaal: perKind.reduce((a, b) => a + b, 0) };
}
const euroC = c => '€' + (c / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');
