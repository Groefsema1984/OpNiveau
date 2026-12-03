#!/usr/bin/env node
// Op Niveau taalcheck: controleert alle zichtbare teksten (vragen, antwoorden,
// uitleg, knoppen en pagina's) op spelling en grammatica met LanguageTool.
// Standaard voor elke Op Niveau-app; zie KWALITEIT.md.
//
//   node tools/taalcheck/taalcheck.mjs            controleren (rood bij nieuwe meldingen)
//   node tools/taalcheck/taalcheck.mjs --akkoord  huidige meldingen goedkeuren (na nakijken!)
//
// Instellingen: taalcheck.json in de hoofdmap van de repo.
// Goedgekeurde meldingen (geen fout, bewust zo): tools/taalcheck/akkoord.txt
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let acorn, walk;
try { acorn = require('acorn'); walk = require('acorn-walk'); }
catch { console.error('Installeer eerst: npm install --no-save acorn@8.14.0 acorn-walk@8.3.4'); process.exit(2); }

const ROOT = process.cwd();
const HIER = path.dirname(new URL(import.meta.url).pathname);
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'taalcheck.json'), 'utf8'));
const AKKOORD = path.join(HIER, 'akkoord.txt');
const RAPPORT = path.join(ROOT, 'taalcheck-rapport.txt');
const akkoordMode = process.argv.includes('--akkoord');

// ---------- 1. bestanden verzamelen ----------
const overslaan = new Set(['node_modules', '.git', 'tools', 'tests', 'huisstijl', 'media', 'play', 'socials', 'platform', 'vendor', 'fonts']);
function verzamel(p, uit) {
  const vol = path.join(ROOT, p);
  if (!fs.existsSync(vol)) return;
  const st = fs.statSync(vol);
  if (st.isFile()) { uit.push(p); return; }
  for (const n of fs.readdirSync(vol).sort()) {
    if (overslaan.has(n) || n.startsWith('.')) continue;
    const q = path.join(p, n);
    const s = fs.statSync(path.join(ROOT, q));
    if (s.isDirectory()) verzamel(q, uit);
    else if (/\.(js|mjs|html)$/.test(n) && !/^app\.[0-9a-f]+\.js$/.test(n) && !/\.min\.js$|supabase|vendor/i.test(q) && !(cfg.negeer || []).some(x => q.startsWith(x))) uit.push(q);
  }
}
const bestanden = [];
for (const p of cfg.bestanden) verzamel(p, bestanden);

// ---------- 2. teksten uit de bestanden halen ----------
const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", euro: '€', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', times: '×', divide: ':', middot: '·', rarr: '→', larr: '←', shy: '' };
function schoon(s) {
  return s
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/\s[\w:-]+=("[^"]*"?|'[^']*'?|[\w-]+)/g, ' ')   // attributen (ook half, uit sjablonen)
    .replace(/^[^<]*?\/?>/, m => /[<\s]$|\w\s*\/?>$/.test(m) && !/[.!?]\s*\/?>$/.test(m) && /^\s*[\w"'-]*\s*\/?>$/.test(m) ? ' ' : m)
    .replace(/<[\w/!][^>]*$/, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d|td|th|section|button|label|option)>/gi, '\n')
    .replace(/<\/?(b|i|u|em|strong|span|sup|sub|small|mark|a|abbr|code|kbd|s)\b[^>]*>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&([a-z]+);/gi, (m, e) => ENT[e.toLowerCase()] ?? ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/\[\[|\]\]|\*\*/g, '')
    .replace(/[ \t ]+/g, ' ');
}
function lijktTekst(s) {
  const t = s.trim();
  if (t.length < 8) return false;
  const woorden = t.match(/[A-Za-zÀ-ÿ]{2,}/g) || [];
  if (woorden.length < 2 || !/\s/.test(t)) return false;
  if (/^[\w.-]+(\s[\w.-]+)*$/.test(t) && !/[A-Z]/.test(t) && woorden.length < 3) return false; // klassenamen
  if (/:not\(|\[data-|^[#.][\w-]+[\s,.#:[]|\bif\(|^[a-z]+\(/.test(t)) return false; // CSS-selectors en code
  if (/[{};]|=>|\bfunction\b|\bvar\(|\bpx\b|\brgba?\(|^\s*[.#][\w-]+\s*\{|:\s*\d+px|\bhttps?:\/\//.test(t)) return false;
  if (/^[\s\w-]*(\d+(px|rem|em|%)\s*)+$/.test(t)) return false;
  const letters = (t.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  return letters / t.length > 0.55;
}
const teksten = new Map(); // tekst -> eerste vindplaats
function voegToe(s, waar) {
  for (const deel of schoon(s).split(/\n+/)) {
    const d = deel.trim();
    if (lijktTekst(d) && !teksten.has(d)) teksten.set(d, waar);
  }
}
// Apps met de Op Niveau-vraagmotor (LDS + maakItem): de inhoud wordt echt gegenereerd, zodat we precies
// controleren wat het kind ziet: vraag, goed antwoord, feedback en uitleg. Bewust foute antwoordopties
// (afleiders) en Saboteur-stappen worden overgeslagen; die horen fout te zijn.
const INHOUD = cfg.inhoud ? path.join('src', fs.existsSync(path.join(ROOT, 'src', 'inhoud')) ? 'inhoud' : 'niveaus') : null;
if (INHOUD) {
  const vm = await import('node:vm');
  const ctx = { console: { log() {}, warn() {}, error() {} }, Math, Date, JSON, Number, String, Object, Array, Set, Map, RegExp, isFinite, isNaN, parseFloat, parseInt,
    setTimeout: () => {}, setInterval: () => {}, clearTimeout: () => {}, window: { addEventListener() {} }, document: { addEventListener() {}, visibilityState: 'visible' },
    localStorage: { getItem() { return null }, setItem() {}, removeItem() {} }, melding() {}, navigator: {} };
  vm.createContext(ctx);
  const SRC = path.join(ROOT, 'src');
  const files = ['core.js', 'svg.js', 'vraag.js', 'adaptief.js'].filter(f => fs.existsSync(path.join(SRC, f))).map(f => path.join(SRC, f))
    .concat(fs.readdirSync(path.join(ROOT, INHOUD)).filter(f => /\.js$/.test(f)).sort().map(f => path.join(ROOT, INHOUD, f)));
  vm.runInContext(files.map(f => fs.readFileSync(f, 'utf8')).join('\n') + '\n;globalThis.LDS=LDS;globalThis.maakItem=maakItem;globalThis.vormen=typeof vormen!=="undefined"?vormen:null;globalThis.TEKSTEN=typeof TEKSTEN!=="undefined"?TEKSTEN:null;', ctx);
  const { LDS, maakItem, vormen, TEKSTEN } = ctx;
  const zaden = cfg.zaden || 6;
  for (const ld of LDS) {
    const waar = `${INHOUD} · ${ld.id}`;
    voegToe(String(ld.naam || ''), waar);
    if (typeof ld.uitleg === 'string') voegToe(ld.uitleg, waar);
    const vs = vormen ? [...new Set(vormen(ld).concat(ld.stappen ? ['faded1'] : []))] : ['mc', 'open', 'faded1'];
    for (let z = 1; z <= zaden; z++) for (const vorm of vs) {
      let it; try { it = maakItem(ld.id, { seed: z * 7919 + 13, vorm, trede: vorm === 'faded1' ? 1 : 3 }); } catch { continue; }
      for (const x of [it.vraag, it.tekst, it.uitleg, it.fbGoed, it.toel, typeof it.antw === 'string' ? it.antw : '']) if (x) voegToe(String(x), waar);
      for (const o of it.opties || []) { if (o.goed) voegToe(String(o.t), waar); if (o.fb) voegToe(String(o.fb), waar); }
      for (const st of it.stappen || []) voegToe(typeof st === 'object' ? String(st.t || st[0] || '') : String(st), waar);
      if (it.check) { voegToe(String(it.check.vraag), waar); for (const o of it.check.opties || []) if (o.goed) voegToe(String(o.t), waar); }
      if (it.sab) voegToe(String(it.sab.intro || ''), waar);
    }
  }
  if (TEKSTEN) for (const t of (Array.isArray(TEKSTEN) ? TEKSTEN : Object.values(TEKSTEN))) voegToe(typeof t === 'string' ? t : [t.titel, t.tekst, t.inhoud, t.t].filter(Boolean).join('\n'), `${INHOUD} · leestekst`);
}
for (const b of bestanden) {
  if (INHOUD && b.startsWith(INHOUD + path.sep)) continue;
  const src = fs.readFileSync(path.join(ROOT, b), 'utf8');
  if (b.endsWith('.html')) {
    const zonderScript = src.replace(/<script[\s\S]*?<\/script>/gi, m => { haalUitJs(m.replace(/^<script[^>]*>|<\/script>$/gi, ''), b); return ' '; });
    voegToe(zonderScript.replace(/<head[\s\S]*?<\/head>/i, ' '), b);
    for (const m of src.matchAll(/<(?:title|meta[^>]+name="description")[^>]*?(?:content="([^"]+)"|>([^<]+)<)/gi)) voegToe(m[1] || m[2] || '', b);
    continue;
  }
  haalUitJs(src, b);
}
function haalUitJs(src, b) {
  let ast;
  for (const sourceType of ['script', 'module']) {
    try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType, locations: true, allowReturnOutsideFunction: true, allowHashBang: true }); break; } catch (e) { ast = null; }
  }
  if (!ast) { console.warn(`  (kon ${b} niet lezen, overgeslagen)`); return; }
  walk.full(ast, n => {
    if (n.type === 'Literal' && typeof n.value === 'string') voegToe(n.value, `${b}:${n.loc.start.line}`);
    else if (n.type === 'TemplateLiteral') {
      // ${...} wordt een neutraal invulwoord, zodat de zin heel blijft
      const delen = n.quasis.map(q => q.value.cooked ?? q.value.raw);
      let s = delen[0];
      for (let i = 1; i < delen.length; i++) {
        const voor = /[A-Za-zÀ-ÿ]$/.test(s) ? ' ' : '', na = /^[A-Za-zÀ-ÿ]/.test(delen[i]) ? ' ' : '';
        s += voor + '3' + na + delen[i];
      }
      voegToe(s, `${b}:${n.loc.start.line}`);
    }
  });
}

// ---------- 3. LanguageTool ----------
const UIT = ['OXFORD_SPELLING_Z_NOT_S', 'EXTREME_ADJECTIVES', 'REP_THANK_YOU_FOR', 'COMMA_COMPOUND_SENTENCE', 'MISSING_COMMA_AFTER_INTRODUCTORY_PHRASE', 
  // opmaak en typografie: geen taalfout
  'WHITESPACE_RULE', 'COMMA_PARENTHESIS_WHITESPACE', 'DOUBLE_PUNCTUATION', 'UNPAIRED_BRACKETS', 'EN_UNPAIRED_BRACKETS', 'EN_UNPAIRED_QUOTES',
  'EN_QUOTES', 'TYPOGRAFISCHE_AANHALINGSTEKENS', 'DASH_RULE', 'EN_DASH_RULE', 'MULTIPLICATION_SIGN', 'PUNCTUATION_PARAGRAPH_END', 'PUNCTUATION_PARAGRAPH_END2',
  // tekstdelen uit sjablonen beginnen soms midden in een zin
  'UPPERCASE_SENTENCE_START', 'NL_UPPERCASE_SENTENCE_START', 'SENTENCE_WHITESPACE', 'EN_SPECIFIC_CASE',
  // stijlregels die bij korte oefenzinnen te veel ruis geven
  'NL_PREFERRED_WORD_RULE', 'TOO_LONG_SENTENCE', 'TOO_LONG_SENTENCE_NL', 'NL_WIKIPEDIA_COMMON_ERRORS', 'EN_PLAIN_ENGLISH_REPLACE',
  'ENGLISH_WORD_REPEAT_BEGINNING_RULE', 'ENGLISH_WORD_REPEAT_RULE', 'WORD_REPEAT_BEGINNING_RULE', 'DUPLICATION_OF_WORDS', 'NL_WORD_REPEAT_BEGINNING_RULE',
  'PUNT_GEEN_HL', 'KOMMA_ONTBR', 'KOMMA_HOOFDZIN',
  // notatie: €2 en € 2 zijn allebei gangbaar; spaties rond leestekens komen vaak uit sjablonen en rekennotatie (12 : 3)
  'EURO', 'MUNTEENHEID_SPATIE', 'LOSSE_LETTERS', 'SPATIE_LEESTEKEN', 'SPATIE_NA', '_10X', 'TM', 'X_HOOG',
  ...(cfg.uit || []),
];
const LT = process.env.LT_URL || 'http://127.0.0.1:8081';
async function ltLeeft() { try { return (await fetch(LT + '/v2/languages')).ok; } catch { return false; } }
async function startLt() {
  if (await ltLeeft()) return null;
  const lib = process.env.LT_LIB || path.join(HIER, 'lt', 'lib');
  if (!fs.existsSync(lib)) {
    console.log('LanguageTool ophalen (eenmalig, via Maven)…');
    // Maven Central hapert soms even: tot drie keer proberen, met de plugin volledig benoemd
    const mvn = () => new Promise(res => spawn('mvn', ['-q', '-B', '-Dmaven.wagon.http.retryHandler.count=3', '-f', path.join(HIER, 'lt-pom.xml'),
      'org.apache.maven.plugins:maven-dependency-plugin:3.8.1:copy-dependencies', `-DoutputDirectory=${lib}`], { stdio: 'inherit' }).on('exit', c => res(c === 0)));
    let gelukt = false;
    for (let poging = 1; poging <= 3 && !gelukt; poging++) {
      gelukt = await mvn();
      if (!gelukt) { fs.rmSync(lib, { recursive: true, force: true }); if (poging < 3) { console.log(`Maven mislukt, opnieuw (poging ${poging + 1} van 3)…`); await new Promise(r => setTimeout(r, 15000)); } }
    }
    if (!gelukt) throw new Error('LanguageTool ophalen via Maven mislukt (3 pogingen)');
  }
  const p = spawn('java', ['-cp', path.join(lib, '*'), 'org.languagetool.server.HTTPServer', '--port', new URL(LT).port || '8081'], { stdio: 'ignore' });
  for (let i = 0; i < 90; i++) { if (await ltLeeft()) return p; await new Promise(r => setTimeout(r, 1000)); }
  throw new Error('LanguageTool start niet');
}

// Engelse of Nederlandse tekst? Alleen nodig voor apps met beide talen.
const EN = /\b(the|and|is|are|you|your|what|this|that|of|to|in|it|with|for|have|has|my|we|they|she|he|can|do|does|don't|I|a|an|on|at|be|was|were|will|would|there)\b/g;
const NL = /\b(de|het|een|en|is|zijn|je|jij|wat|dit|dat|van|naar|in|met|voor|heeft|hebben|mijn|wij|we|zij|ze|hij|kan|kun|doe|niet|ik|op|aan|bij|was|waren|zal|wordt|er|welk|welke|hoe|zin|woord)\b/gi;
function taalVan(t) {
  if (!cfg.talen || cfg.talen.length < 2) return cfg.talen?.[0] || 'nl';
  const e = (t.match(EN) || []).length, n = (t.match(NL) || []).length;
  return e > n ? cfg.talen.find(x => x.startsWith('en')) : cfg.talen.find(x => x === 'nl');
}

async function check(taal, lijst) {
  const uit = [];
  // in blokken van ±8000 tekens; elk stuk is een eigen alinea
  let blok = [], len = 0;
  const blokken = [];
  for (const t of lijst) { if (len + t.length > 8000 && blok.length) { blokken.push(blok); blok = []; len = 0; } blok.push(t); len += t.length + 2; }
  if (blok.length) blokken.push(blok);
  async function doeBlok(bl) {
    const tekst = bl.join('\n\n');
    const starts = []; let o = 0; for (const t of bl) { starts.push(o); o += t.length + 2; }
    const body = new URLSearchParams({ language: taal, text: tekst, disabledRules: UIT.join(','), level: 'default' });
    const r = await fetch(LT + '/v2/check', { method: 'POST', body });
    if (!r.ok) throw new Error('LanguageTool: ' + r.status + ' ' + await r.text());
    const j = await r.json();
    for (const m of j.matches) {
      let i = starts.length - 1; while (i > 0 && starts[i] > m.offset) i--;
      const t = bl[i], off = m.offset - starts[i];
      const fout = t.slice(off, off + m.length);
      if (m.rule.id.startsWith('MORFOLOGIK') && ((cfg.woorden || []).includes(fout) || /\d|[A-Z].*[A-Z]|^[a-z]+[A-Z]/.test(fout))) continue; // codes, afkortingen en codenamen
      uit.push({ regel: m.rule.id, fout, tekst: t, bericht: m.message, voorstel: (m.replacements || []).slice(0, 3).map(x => x.value).join(' / ') });
    }
  }
  // vier blokken tegelijk
  let i = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < blokken.length) await doeBlok(blokken[i++]); }));
  return uit;
}

const sleutel = m => `${m.regel} | ${m.fout} | ${m.tekst.slice(0, 160)}`;
const lt = await startLt();
try {
  const perTaal = {};
  for (const t of teksten.keys()) (perTaal[taalVan(t)] ||= []).push(t);
  let alle = [];
  for (const [taal, lijst] of Object.entries(perTaal)) alle = alle.concat((await check(taal, lijst)).map(m => ({ ...m, taal })));
  // Twee talen in één app (bijv. Engels): een Engels woord in een Nederlandse uitleg is geen spelfout, en andersom.
  if (cfg.talen && cfg.talen.length > 1) {
    const goedIn = {};
    for (const ander of cfg.talen) {
      const woorden = [...new Set(alle.filter(m => m.taal !== ander && m.regel.startsWith('MORFOLOGIK')).map(m => m.fout))];
      const fout = new Set((await check(ander, woorden)).filter(m => m.regel.startsWith('MORFOLOGIK')).map(m => m.fout));
      goedIn[ander] = new Set(woorden.filter(w => !fout.has(w)));
    }
    alle = alle.filter(m => !(m.regel.startsWith('MORFOLOGIK') && cfg.talen.some(a => a !== m.taal && goedIn[a].has(m.fout))));
  }
  const akkoord = new Set(fs.existsSync(AKKOORD) ? fs.readFileSync(AKKOORD, 'utf8').split('\n').filter(l => l && !l.startsWith('#')) : []);
  const nieuw = alle.filter(m => !akkoord.has(sleutel(m)));
  const regels = nieuw.map(m => `${teksten.get(m.tekst)}\n  ${m.regel}: "${m.fout}" → ${m.voorstel || '?'}\n  ${m.bericht}\n  ${m.tekst}\n`);
  // leesniveau-hulp: lange zinnen (alleen ter informatie, maakt de check niet rood)
  const lang = [];
  for (const [t, waar] of teksten) for (const zin of t.split(/(?<=[.!?])\s+/)) { const n = (zin.match(/\S+/g) || []).length; if (n > 25) lang.push(`${waar} (${n} woorden): ${zin}`); }
  fs.writeFileSync(RAPPORT, regels.join('\n') + `\n\n# Lange zinnen (meer dan 25 woorden), ter controle van het leesniveau: ${lang.length}\n` + lang.join('\n') + '\n');
  console.log(`taalcheck: ${teksten.size} teksten uit ${bestanden.length} bestanden, ${alle.length} meldingen, ${alle.length - nieuw.length} goedgekeurd, ${nieuw.length} nieuw`);
  if (akkoordMode) {
    const kop = '# Goedgekeurde taalcheck-meldingen: nagekeken, geen fout (bijv. eigennaam, vakterm of bewust foute zin in een oefening).\n# Elke regel: regel | gemarkeerd woord | tekst\n';
    fs.writeFileSync(AKKOORD, kop + [...new Set([...akkoord, ...alle.map(sleutel)])].sort().join('\n') + '\n');
    console.log('Alle huidige meldingen staan nu in ' + path.relative(ROOT, AKKOORD));
  } else if (nieuw.length) {
    console.log(regels.slice(0, 60).join('\n'));
    console.log(`\n${nieuw.length} nieuwe taalmeldingen (zie taalcheck-rapport.txt). Verbeter de tekst, of zet een melding die echt geen fout is met --akkoord in akkoord.txt.`);
    process.exitCode = 1;
  }
} finally { lt?.kill(); }
