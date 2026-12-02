// Welke programma's de site laat zien: OPNIVEAU.toon in config.js (bijv. ['rekenen', 'taal']).
// Zonder lijst laat de site alles zien. Programma's die nog niet gelanceerd zijn, staan zo nergens op de site.
// © 2026 Op Niveau
'use strict';
function zichtbaar(id) {
  const t = (window.OPNIVEAU || {}).toon;
  if (!Array.isArray(t)) return true;
  return id === 'combi' ? t.includes('rekenen') && t.includes('taal') : t.includes(id);
}
document.querySelectorAll('[data-toon]').forEach(e => { if (!zichtbaar(e.dataset.toon)) e.remove(); });
