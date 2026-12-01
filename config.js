// Instellingen van de ouderomgeving. Deze waarden zijn openbaar (de anon-sleutel mag in de browser staan;
// de beveiliging zit in Row Level Security en in de serverfuncties). Leeg = de omgeving is nog niet live.
window.OPNIVEAU = {
  supabaseUrl: 'https://pgdnappzbdlukhtjpkhk.supabase.co',   // project Op Niveau (EU, Ierland)
  supabaseAnonKey: 'sb_publishable_YJh51gvIeYXdC2mkO5r-sA_Py5yhB4I',   // openbare publishable key
  apps: {
    rekenen: 'https://rekenenopniveau.nl/',
    taal: 'https://taal-op-niveau.nl/',
  },
};
// Het portaal werkt alleen op https://taalenrekenenopniveau.nl (de server accepteert alleen dat adres).
// Komt iemand binnen via http:// of www., dan sturen we hem meteen door.
(function () {
  const l = location;
  if (/(^|\.)taalenrekenenopniveau\.nl$/.test(l.hostname) && (l.protocol !== 'https:' || l.hostname !== 'taalenrekenenopniveau.nl'))
    l.replace('https://taalenrekenenopniveau.nl' + l.pathname + l.search + l.hash);
})();
