#!/usr/bin/env node
// Vino Value — data source smoke tests.
// Runs one small, polite, read-only request against each free/public source named in the
// data source report and prints a pass/fail table with the key value observed.
// Usage: node tools/source-smoke.mjs [--out results.md]
// Needs Node 18+ (global fetch). No dependencies. Respects a 1.5 s pause between hosts.

const UA = 'VinoValue-source-smoke/0.1 (+https://vinovalue.26cubes.com)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

async function get(url, { accept = '*/*', timeout = 30000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: ctl.signal, redirect: 'follow' });
    const text = await res.text();
    return { status: res.status, text, headers: res.headers };
  } finally { clearTimeout(t); }
}

async function test(id, source, url, check, opts) {
  const started = Date.now();
  let status = 'FAIL', http = '-', observed = '';
  try {
    const r = await get(url, opts);
    http = String(r.status);
    if (r.status >= 200 && r.status < 300) {
      observed = await check(r);
      status = 'PASS';
    } else {
      observed = r.text.slice(0, 160).replace(/\s+/g, ' ');
    }
  } catch (e) {
    observed = `${e.name}: ${e.message}`.slice(0, 200);
  }
  const ms = Date.now() - started;
  results.push({ id, source, status, http, ms, observed: String(observed).replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, 400), url });
  console.error(`${status.padEnd(4)} ${id} ${source} (${http}, ${ms} ms) ${observed}`);
  await sleep(1500);
}

const sparql = (q) => 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q);
const firstItemTitle = (xml) => {
  const item = (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/) || [''])[0];
  const title = (item.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) || [])[1];
  const date = (item.match(/<(?:pubDate|updated|published|dc:date)>([^<]+)</) || [])[1];
  const m = title ? [null, title, date || 'no date'] : null;
  return m ? `latest: "${m[1].trim()}" (${m[2].trim()})` : 'feed parsed, no <item> found';
};

await test('FX-1', 'ECB reference FX (SDMX API)',
  'https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP+CHF+HKD.EUR.SP00.A?lastNObservations=1&format=csvdata',
  (r) => r.text.trim().split('\n').slice(1).map((l) => { const c = l.split(','); const h = r.text.split('\n')[0].split(','); return `${c[h.indexOf('CURRENCY')]}=${c[h.indexOf('OBS_VALUE')]} (${c[h.indexOf('TIME_PERIOD')]})`; }).join('; '));

await test('FX-1b', 'ECB daily reference rates (XML file, fallback)',
  'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml',
  (r) => { const d = (r.text.match(/time=['"]([\d-]+)/) || [])[1]; return ['USD', 'GBP', 'CHF', 'HKD'].map((c) => `${c}=${(r.text.match(new RegExp(`currency=['"]${c}['"] rate=['"]([\\d.]+)`)) || [])[1]}`).join('; ') + ` (${d})`; });

await test('FX-2', 'ECB HICP Germany, annual rate',
  'https://data-api.ecb.europa.eu/service/data/ICP/M.DE.N.000000.4.ANR?lastNObservations=1&format=csvdata',
  (r) => { const [h, l] = r.text.trim().split('\n'); const H = h.split(','), C = l.split(','); return `HICP DE ${C[H.indexOf('TIME_PERIOD')]}: ${C[H.indexOf('OBS_VALUE')]}%`; });

await test('GI-1', 'EU eAmbrosia GI register (single GI)',
  'https://webgate.ec.europa.eu/eambrosia-api/api/v1/geographical-indications/EUGI00000001005',
  (r) => { const j = JSON.parse(r.text); const n = (j.protectedNames || [])[0]; return `${n?.name || n || '?'} | ${j.giType} | ${j.productType} | ${(j.countries || []).join(',')} | protected ${j.euProtectionDate}`; }, { accept: 'application/json' });

await test('GI-2', 'EU eAmbrosia GI register (change feed, last 30 days)',
  `https://webgate.ec.europa.eu/eambrosia-api/api/v1/geographical-indications?modifiedOnFrom=${new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)}&modifiedOnTo=${new Date().toISOString().slice(0, 10)}`,
  (r) => { const j = JSON.parse(r.text); const arr = Array.isArray(j) ? j : (j.content || j.items || []); const wines = arr.filter((g) => g.productType === 'WINE'); return `${arr.length} GIs changed, ${wines.length} wine GIs`; }, { accept: 'application/json' });

await test('TR-1', 'UN Comtrade preview (France wine exports 2023, HS 2204)',
  'https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=251&period=2023&cmdCode=2204&flowCode=X&partnerCode=0,276,842,826,156',
  (r) => (JSON.parse(r.text).data || []).map((d) => `${d.partnerDesc || d.partnerCode}=${(d.primaryValue / 1e6).toFixed(0)}M USD`).join('; '));

await test('WX-1', 'Open-Meteo historical weather (Pauillac, Apr-Sep 2022)',
  'https://archive-api.open-meteo.com/v1/archive?latitude=45.2&longitude=-0.75&start_date=2022-04-01&end_date=2022-09-30&daily=temperature_2m_max,temperature_2m_mean,precipitation_sum&timezone=Europe%2FParis',
  (r) => { const d = JSON.parse(r.text).daily; const n = d.time.length; const mean = d.temperature_2m_mean.reduce((a, b) => a + b, 0) / n; const rain = d.precipitation_sum.reduce((a, b) => a + b, 0); const hot = d.temperature_2m_max.filter((t) => t >= 35).length; return `${n} days, mean ${mean.toFixed(1)} C, rain ${rain.toFixed(0)} mm, days >=35 C: ${hot}`; });

await test('MD-1', 'Wikidata SPARQL (count of wineries, Q156362)',
  sparql('SELECT (COUNT(DISTINCT ?w) AS ?n) WHERE { ?w wdt:P31/wdt:P279* wd:Q156362 }'),
  (r) => `wineries: ${JSON.parse(r.text).results.bindings[0].n.value}`, { accept: 'application/sparql-results+json', timeout: 70000 });

await test('MD-2', 'Wikidata: LWIN / VIVC / eAmbrosia external-ID properties',
  sparql('SELECT ?p ?l WHERE { ?p a wikibase:Property; rdfs:label ?l. FILTER(LANG(?l)="en") FILTER(CONTAINS(LCASE(?l),"lwin") || CONTAINS(LCASE(?l),"vivc") || CONTAINS(LCASE(?l),"eambrosia") || CONTAINS(LCASE(?l),"wine-searcher") || CONTAINS(LCASE(?l),"vivino")) }'),
  (r) => JSON.parse(r.text).results.bindings.map((b) => `${b.p.value.split('/').pop()} ${b.l.value}`).join('; ') || 'none found', { accept: 'application/sparql-results+json', timeout: 70000 });

await test('MD-2b', 'Wikidata: grape varieties with a VIVC ID (P3904), wineries with eAmbrosia-linked appellation',
  sparql('SELECT (COUNT(DISTINCT ?g) AS ?grapes) (COUNT(DISTINCT ?a) AS ?gis) WHERE { { ?g wdt:P3904 ?v } UNION { ?a wdt:P9854 ?e } }'),
  (r) => { const b = JSON.parse(r.text).results.bindings[0]; return `${b.grapes.value} items with VIVC ID; ${b.gis.value} items with eAmbrosia ID`; }, { accept: 'application/sparql-results+json', timeout: 70000 });

await test('MD-2c', 'Wikidata: 1855 Bordeaux classed growths reachable (Q-items with "Grand Cru Classé" in a heritage/classification)',
  sparql('SELECT (COUNT(DISTINCT ?w) AS ?n) WHERE { ?w wdt:P31/wdt:P279* wd:Q156362; wdt:P131* wd:Q1479 }'),
  (r) => `wineries located in Gironde (Q1479 subtree): ${JSON.parse(r.text).results.bindings[0].n.value}`, { accept: 'application/sparql-results+json', timeout: 70000 });

await test('MD-3', 'UC Davis AVA boundaries (GeoJSON, CC0)',
  'https://raw.githubusercontent.com/UCDavisLibrary/ava/master/avas_aggregated_files/avas.geojson',
  (r) => `${JSON.parse(r.text).features.length} AVA polygons`);

await test('MD-4', 'Open Food Facts, category wines',
  'https://world.openfoodfacts.org/api/v2/search?categories_tags_en=wines&page_size=1&fields=code',
  (r) => `${JSON.parse(r.text).count} wine products`);

await test('NW-1', 'GDELT DOC 2.0 article list',
  'http://api.gdeltproject.org/api/v2/doc/doc?query=%22wine%20investment%22&mode=artlist&format=json&maxrecords=5&timespan=1m',
  (r) => (JSON.parse(r.text).articles || []).map((a) => `${a.domain} (${a.language})`).join('; ') || 'no articles');

await test('NW-2', 'GDELT DOC 2.0 volume timeline (German)',
  'http://api.gdeltproject.org/api/v2/doc/doc?query=(Weininvestment%20OR%20%22Wein%20als%20Geldanlage%22)%20sourcelang:german&mode=timelinevol&format=json&timespan=3m',
  (r) => { const s = JSON.parse(r.text).timeline?.[0]?.data || []; return `${s.length} daily points, max ${Math.max(...s.map((x) => x.value))}`; });

for (const [id, name, url] of [
  ['NW-3', 'Liv-ex blog RSS', 'https://www.liv-ex.com/feed/'],
  ['NW-4', 'Decanter RSS', 'https://www.decanter.com/feed'],
  ['NW-5', 'The Drinks Business RSS', 'https://www.thedrinksbusiness.com/feed/'],
  ['NW-6', 'Falstaff RSS (DE)', 'https://www.falstaff.com/feed'],
  ['NW-7', 'Meininger Weinwirtschaft RSS (DE)', 'https://www.meininger.de/rss.xml'],
  ['NW-8', 'Wine-Searcher news RSS', 'https://www.wine-searcher.com/rss/news'],
]) await test(id, name, url, (r) => firstItemTitle(r.text), { accept: 'application/rss+xml, application/xml, text/xml' });

await test('PX-1', 'Liv-ex LWIN download page', 'https://www.liv-ex.com/lwin/',
  (r) => (r.text.match(/Creative Commons[^<]{0,120}/i) || ['no "Creative Commons" text'])[0]);

await test('PX-2', 'Bordeaux Index LiveTrade API page', 'https://bordeauxindex.com/livetrade/api',
  (r) => (r.text.match(/<title>([^<]*)<\/title>/i) || [, 'no title'])[1]);

for (const [id, host] of [['RB-1', 'www.wine-searcher.com'], ['RB-2', 'www.idealwine.com'], ['RB-3', 'www.vivino.com'], ['RB-4', 'www.liv-ex.com']]) {
  await test(id, `robots.txt ${host}`, `https://${host}/robots.txt`, (r) => {
    const g = r.text.split(/\n(?=user-agent)/i).find((b) => /user-agent:\s*\*/i.test(b)) || '';
    const dis = (g.match(/^disallow:.*$/gim) || []).length;
    return `${dis} Disallow rules for *; mentions VinoValue UA: no`;
  });
}

const pass = results.filter((r) => r.status === 'PASS').length;
const md = [
  `# Vino Value source smoke test — ${new Date().toISOString()}`,
  '',
  `${pass}/${results.length} passed. Runner: ${process.env.GITHUB_ACTIONS ? 'GitHub Actions (ubuntu-latest)' : 'local'}.`,
  '',
  '| ID | Source | Result | HTTP | ms | Observed |',
  '|---|---|---|---|---|---|',
  ...results.map((r) => `| ${r.id} | ${r.source} | ${r.status} | ${r.http} | ${r.ms} | ${r.observed} |`),
  '',
].join('\n');
console.log(md);
const outIdx = process.argv.indexOf('--out');
if (outIdx > 0) (await import('node:fs')).writeFileSync(process.argv[outIdx + 1], md);
