#!/usr/bin/env node
// Vino Value — data source smoke tests (v2).
// One small, polite, read-only request per free/public source named in the data source report.
// Each test has an expectation on the CONTENT, not just the HTTP status:
//   PASS      = HTTP 2xx and the expectation holds
//   DEGRADED  = HTTP 2xx but the expectation fails (empty feed, 0 rows, NaN ...)
//   FAIL      = non-2xx, timeout or network error
// Tests marked critical make the process exit 1 when not PASS (so the workflow turns red).
// Usage: node tools/source-smoke.mjs [--out results.md] [--json results.json]
// Node 18+, no dependencies.

import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const UA = 'VinoValue-source-smoke/0.2 (+https://vinovalue.26cubes.com)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const NOW = Date.now();

async function get(url, { accept = '*/*', timeout = 30000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: ctl.signal, redirect: 'follow' });
    return { status: res.status, text: await res.text(), headers: res.headers };
  } finally { clearTimeout(t); }
}

// opts: { critical, expect(value) -> bool, expectText, accept, timeout, retries }
async function test(id, source, url, check, opts = {}) {
  const started = Date.now();
  let status = 'FAIL', http = '-', observed = '', sha = '';
  const tries = 1 + (opts.retries ?? 1);
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const r = await get(url, opts);
      http = String(r.status);
      sha = createHash('sha256').update(r.text).digest('hex').slice(0, 16);
      if (r.status >= 200 && r.status < 300) {
        try {
          const value = await check(r);
          observed = typeof value === 'string' ? value : value.text;
          status = (opts.expect ? opts.expect(value, r) : true) ? 'PASS' : 'DEGRADED';
        } catch (e) {
          status = 'DEGRADED'; observed = `unparsable content (${e.message.slice(0, 80)}): ` + r.text.slice(0, 80);
        }
        break;
      }
      observed = `HTTP ${r.status}: ` + r.text.slice(0, 120);
      const retryAfter = Number(r.headers.get('retry-after')) || 0;
      if (attempt < tries && (r.status === 429 || r.status >= 500)) await sleep(Math.min(Math.max(retryAfter * 1000, 6000 * attempt), 60000));
      else break;
    } catch (e) {
      observed = `${e.name}: ${e.message}`.slice(0, 200);
      if (attempt < tries) await sleep(5000 * attempt);
    }
  }
  const ms = Date.now() - started;
  const row = { id, source, critical: !!opts.critical, status, http, ms, sha256_16: sha, expected: opts.expectText || '2xx', observed: String(observed).replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, 400), url };
  results.push(row);
  console.error(`${status.padEnd(8)} ${id}${row.critical ? '*' : ' '} ${source} (${http}, ${ms} ms) ${row.observed}`);
  await sleep(1500);
}

// --- helpers -------------------------------------------------------------
function csvRows(text) { // quoted fields may contain commas and quotes
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
function rss(xml) {
  const items = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || [];
  const first = items[0] || '';
  const title = (first.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) || [])[1]?.trim();
  const date = (first.match(/<(?:pubDate|updated|published|dc:date)>([^<]+)</) || [])[1]?.trim();
  const ts = date ? Date.parse(date) : NaN;
  const future = Number.isFinite(ts) && ts > NOW + 3600e3;
  return { n: items.length, future, text: items.length ? `${items.length} items; latest "${title}" (${date || 'no date'})${future ? ' [FUTURE-DATED]' : ''}` : `no <item>/<entry> found (${xml.length} bytes, starts "${xml.slice(0, 60)}")` };
}
function robots(text) { // RFC 9309: consecutive user-agent lines form one group; empty Disallow = allow all
  const groups = []; let cur = null, lastWasUA = false, globalDelay = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!lastWasUA) groups.push(cur = { agents: [], disallow: [], delay: null }); cur.agents.push(v.toLowerCase()); lastWasUA = true; continue; }
    lastWasUA = false;
    if (!cur) { if (k === 'crawl-delay') globalDelay = Number(v); continue; }
    if (k === 'disallow' && v) cur.disallow.push(v);
    if (k === 'crawl-delay') cur.delay = Number(v);
  }
  const stars = groups.filter((g) => g.agents.includes('*')); // RFC 9309: groups for the same agent are merged
  const star = { disallow: stars.flatMap((g) => g.disallow), delay: stars.map((g) => g.delay).find((d) => d != null) ?? globalDelay };
  const ai = ['claudebot', 'gptbot', 'ccbot', 'anthropic-ai'].filter((a) => groups.some((g) => g.agents.includes(a) && g.disallow.includes('/')));
  return { text: `* : ${star.disallow.length} disallowed paths${star.disallow.includes('/') ? ' (whole site)' : ''}, crawl-delay ${star.delay ?? 'none'}; AI bots blocked from whole site: ${ai.join(', ') || 'none'}` };
}
const sparql = (q) => 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q);
const J = { accept: 'application/json' };
const SJ = { accept: 'application/sparql-results+json', timeout: 70000 };
const day = (d) => new Date(d).toISOString().slice(0, 10);

// --- FX and macro -----------------------------------------------------------
await test('FX-1', 'ECB reference FX (SDMX API)',
  'https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP+CHF+HKD.EUR.SP00.A?lastNObservations=1&format=csvdata',
  (r) => { const rows = csvRows(r.text); const v = Object.fromEntries(rows.map((x) => [x.CURRENCY, Number(x.OBS_VALUE)])); return { v, text: rows.map((x) => `${x.CURRENCY}=${x.OBS_VALUE} (${x.TIME_PERIOD})`).join('; ') }; },
  { expectText: '4 rates; USD 0.8-1.5, GBP 0.7-1.0', expect: ({ v }) => v.USD > 0.8 && v.USD < 1.5 && v.GBP > 0.7 && v.GBP < 1.0 && v.CHF > 0.7 && v.HKD > 5 });

await test('FX-1b', 'ECB daily reference rates (XML file)',
  'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml',
  (r) => { const d = (r.text.match(/time=['"]([\d-]+)/) || [])[1]; const v = Object.fromEntries(['USD', 'GBP', 'CHF', 'HKD'].map((c) => [c, Number((r.text.match(new RegExp(`currency=['"]${c}['"] rate=['"]([\\d.]+)`)) || [])[1])])); return { v, d, text: Object.entries(v).map(([k, x]) => `${k}=${x}`).join('; ') + ` (${d})` }; },
  { critical: true, expectText: 'rates in range, date within 5 days', expect: ({ v, d }) => v.USD > 0.8 && v.USD < 1.5 && v.GBP > 0.7 && v.GBP < 1.0 && NOW - Date.parse(d) < 5 * 864e5 });

await test('FX-2', 'ECB HICP Germany, annual rate',
  'https://data-api.ecb.europa.eu/service/data/ICP/M.DE.N.000000.4.ANR?lastNObservations=1&format=csvdata',
  (r) => { const x = csvRows(r.text)[0] || {}; return { v: Number(x.OBS_VALUE), p: x.TIME_PERIOD, text: `HICP DE ${x.TIME_PERIOD}: ${x.OBS_VALUE}%` }; },
  { expectText: 'number between -5 and 15, period within 4 months', expect: ({ v, p }) => v > -5 && v < 15 && NOW - Date.parse(p + '-01') < 125 * 864e5, retries: 2 });

// --- Appellations / master data ------------------------------------------------
await test('GI-1', 'EU eAmbrosia GI register (single GI)',
  'https://webgate.ec.europa.eu/eambrosia-api/api/v1/geographical-indications/EUGI00000001005',
  (r) => { const j = JSON.parse(r.text); const n = (j.protectedNames || [])[0]; const name = String(n?.name || n); return { name, j, text: `${name} | ${j.giType} | ${j.productType} | ${(j.countries || []).join(',')} | protected ${j.euProtectionDate}` }; },
  { ...J, critical: true, expectText: 'Saumur-Champigny, PDO, WINE', expect: ({ name, j }) => /Saumur-Champigny/.test(name) && j.giType === 'PDO' && j.productType === 'WINE' });

await test('GI-2', 'EU eAmbrosia change feed, last 30 days (needs modifiedOnFrom AND modifiedOnTo)',
  `https://webgate.ec.europa.eu/eambrosia-api/api/v1/geographical-indications?modifiedOnFrom=${day(NOW - 30 * 864e5)}&modifiedOnTo=${day(NOW)}`,
  (r) => { const j = JSON.parse(r.text); const arr = Array.isArray(j) ? j : (j.content || j.items || []); const shape = Array.isArray(j) ? 'plain array, no paging fields' : `object{${Object.keys(j).slice(0, 6).join(',')}}`; const wines = arr.filter((g) => g.productType === 'WINE').length; return { n: arr.length, text: `${arr.length} GIs changed, ${wines} wine; response: ${shape}` }; },
  { ...J, critical: true, expectText: '>= 1 changed GI', expect: ({ n }) => n >= 1 });

await test('MD-1', 'Wikidata SPARQL: winery items (P31 = Q156362, direct)',
  sparql('SELECT (COUNT(DISTINCT ?w) AS ?n) WHERE { ?w wdt:P31 wd:Q156362 }'),
  (r) => { const n = Number(JSON.parse(r.text).results.bindings[0].n.value); return { n, text: `winery items: ${n}` }; },
  { ...SJ, expectText: '> 1000', expect: ({ n }) => n > 1000 });

await test('MD-2', 'Wikidata: external-ID properties (LWIN, VIVC, eAmbrosia, Wine-Searcher, Vivino)',
  sparql('SELECT ?p ?l WHERE { ?p a wikibase:Property; rdfs:label ?l. FILTER(LANG(?l)="en") FILTER(CONTAINS(LCASE(?l),"lwin") || CONTAINS(LCASE(?l),"vivc") || CONTAINS(LCASE(?l),"eambrosia") || CONTAINS(LCASE(?l),"wine-searcher") || CONTAINS(LCASE(?l),"vivino")) }'),
  (r) => { const b = JSON.parse(r.text).results.bindings.map((x) => `${x.p.value.split('/').pop()} ${x.l.value}`); return { b, text: b.join('; ') || 'none found' }; },
  { ...SJ, expectText: 'P3904 and P9854 present', expect: ({ b }) => b.some((x) => x.startsWith('P3904')) && b.some((x) => x.startsWith('P9854')) });

await test('MD-2b', 'Wikidata: grape-variety items with VIVC ID (P3904); GI items with eAmbrosia ID (P9854)',
  sparql('SELECT (COUNT(DISTINCT ?g) AS ?grapes) (COUNT(DISTINCT ?a) AS ?gis) WHERE { { ?g wdt:P3904 ?v } UNION { ?a wdt:P9854 ?e } }'),
  (r) => { const b = JSON.parse(r.text).results.bindings[0]; const g = Number(b.grapes.value), a = Number(b.gis.value); return { g, a, text: `${g} grape-variety items with a VIVC ID; ${a} GI items with an eAmbrosia ID` }; },
  { ...SJ, expectText: 'both > 500', expect: ({ g, a }) => g > 500 && a > 500 });

await test('MD-3', 'UC Davis AVA boundaries (GeoJSON, CC0)',
  'https://raw.githubusercontent.com/UCDavisLibrary/ava/master/avas_aggregated_files/avas.geojson',
  (r) => { const n = JSON.parse(r.text).features.length; return { n, text: `${n} AVA polygons` }; },
  { expectText: '>= 250', expect: ({ n }) => n >= 250 });

// --- Signals ---------------------------------------------------------------------
await test('TR-1', 'UN Comtrade preview: France wine exports 2023 (HS 2204) to World/DE/US/UK/CN',
  'https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=251&period=2023&cmdCode=2204&flowCode=X&partnerCode=0,276,842,826,156',
  (r) => { const d = JSON.parse(r.text).data || []; return { n: d.length, text: d.map((x) => `${x.partnerCode}=${(x.primaryValue / 1e6).toFixed(0)}M USD`).join('; ') }; },
  { ...J, expectText: '5 partner rows', expect: ({ n }) => n === 5 });

await test('WX-1', 'Open-Meteo historical weather: Pauillac Apr-Sep 2022 (free tier is non-commercial)',
  'https://archive-api.open-meteo.com/v1/archive?latitude=45.2&longitude=-0.75&start_date=2022-04-01&end_date=2022-09-30&daily=temperature_2m_max,temperature_2m_mean,precipitation_sum&timezone=Europe%2FParis',
  (r) => { const d = JSON.parse(r.text).daily; const n = d.time.length; const mean = d.temperature_2m_mean.reduce((a, b) => a + b, 0) / n; const rain = d.precipitation_sum.reduce((a, b) => a + b, 0); const hot = d.temperature_2m_max.filter((t) => t >= 35).length; return { n, mean, text: `${n} days, mean ${mean.toFixed(1)} C, rain ${rain.toFixed(0)} mm, days >=35 C: ${hot}` }; },
  { ...J, expectText: '183 days, mean 15-25 C', expect: ({ n, mean }) => n === 183 && mean > 15 && mean < 25 });

await sleep(6000); // GDELT allows at most one request per 5 s; shared CI IPs are often throttled
await test('NW-1', 'GDELT DOC 2.0 article list, English (unreliable from shared CI IPs)',
  'https://api.gdeltproject.org/api/v2/doc/doc?query=%22wine%20investment%22%20sourcelang:english&mode=artlist&format=json&maxrecords=5&timespan=1m',
  (r) => { const a = JSON.parse(r.text).articles || []; return { n: a.length, text: a.map((x) => `${x.domain} (${x.language})`).join('; ') || 'no articles' }; },
  { ...J, expectText: '>= 1 article', expect: ({ n }) => n >= 1, retries: 2 });
await sleep(6000);
await test('NW-2', 'GDELT DOC 2.0 volume timeline, German (Wein + Geldanlage/Investment)',
  'https://api.gdeltproject.org/api/v2/doc/doc?query=Wein%20(Geldanlage%20OR%20Investment%20OR%20Weininvestment)%20sourcelang:german&mode=timelinevol&format=json&timespan=3m',
  (r) => { const s = JSON.parse(r.text).timeline?.[0]?.data || []; const nz = s.filter((x) => x.value > 0).length; return { n: s.length, nz, text: `${s.length} daily points, ${nz} non-zero, max ${s.length ? Math.max(...s.map((x) => x.value)) : 'n/a'}` }; },
  { ...J, expectText: '>= 30 points, >= 1 non-zero', expect: ({ n, nz }) => n >= 30 && nz >= 1, retries: 2 });

// --- News feeds ------------------------------------------------------------------
for (const [id, name, url, critical] of [
  ['NW-3', 'Liv-ex blog RSS', 'https://www.liv-ex.com/feed/', true],
  ['NW-4', 'Decanter RSS', 'https://www.decanter.com/feed', true],
  ['NW-5', 'The Drinks Business RSS', 'https://www.thedrinksbusiness.com/feed/', false],
  ['NW-6', 'Falstaff RSS (DE)', 'https://www.falstaff.com/feed', false],
  ['NW-7', 'Meininger RSS (DE; items can be future-dated, ingest must clamp)', 'https://www.meininger.de/rss.xml', false],
  ['NW-8', 'Wine-Searcher news RSS', 'https://www.wine-searcher.com/rss/news', false],
]) await test(id, name, url, (r) => rss(r.text), { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml', critical, expectText: '>= 1 item, not future-dated', expect: (x) => x.n >= 1 && !x.future });

// --- Licence wording monitors and partner pages -----------------------------------------
await test('PX-1', 'Liv-ex LWIN page: licence wording', 'https://www.liv-ex.com/lwin/',
  (r) => { const m = r.text.match(/[^<>]{0,80}Creative Commons[^<>]{0,120}/i); return { m, text: m ? m[0].trim() : 'no "Creative Commons" text' }; },
  { expectText: 'mentions Creative Commons', expect: ({ m }) => !!m });
await test('PX-1b', 'Liv-ex display requirements page', 'https://www.liv-ex.com/display-requirements/',
  (r) => { const m = /Redistribution Licen[cs]e/i.test(r.text); return { m, text: m ? 'mentions Redistribution Licence' : 'wording not found (changed?)' }; },
  { expectText: 'mentions Redistribution Licence', expect: ({ m }) => m });
await test('PX-2', 'Bordeaux Index LiveTrade API page', 'https://bordeauxindex.com/livetrade/api',
  (r) => { const t = (r.text.match(/<title>([^<]*)<\/title>/i) || [, ''])[1]; return { t, text: t || 'no title' }; },
  { expectText: 'title mentions API', expect: ({ t }) => /API/i.test(t) });

// --- robots.txt compliance register ---------------------------------------------------
for (const [id, host] of [['RB-1', 'www.wine-searcher.com'], ['RB-2', 'www.idealwine.com'], ['RB-3', 'www.vivino.com'], ['RB-4', 'www.liv-ex.com'], ['RB-5', 'www.sothebys.com']]) {
  await test(id, `robots.txt ${host}`, `https://${host}/robots.txt`, (r) => robots(r.text), { expectText: 'plain-text robots file with user-agent lines', expect: (x, r) => /user-agent\s*:/i.test(r.text) && !/^\s*</.test(r.text) });
}

// --- output ----------------------------------------------------------------------------
const count = (s) => results.filter((r) => r.status === s).length;
const critFail = results.filter((r) => r.critical && r.status !== 'PASS');
const runId = process.env.GITHUB_RUN_ID || 'local';
const sha = (process.env.GITHUB_SHA || 'local').slice(0, 7);
const md = [
  `# Vino Value source smoke test — ${new Date().toISOString()}`,
  '',
  `Run ${runId} · script commit ${sha} · ${count('PASS')} PASS, ${count('DEGRADED')} DEGRADED, ${count('FAIL')} FAIL of ${results.length} · critical tests not passing: ${critFail.map((r) => r.id).join(', ') || 'none'}`,
  '',
  '| ID | Source | Critical | Result | HTTP | ms | Expected | Observed | Body sha256/16 |',
  '|---|---|---|---|---|---|---|---|---|',
  ...results.map((r) => `| ${r.id} | ${r.source} | ${r.critical ? 'yes' : ''} | ${r.status} | ${r.http} | ${r.ms} | ${r.expected} | ${r.observed} | ${r.sha256_16} |`),
  '',
].join('\n');
console.log(md);
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
if (arg('--out')) writeFileSync(arg('--out'), md);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ run: runId, sha, at: new Date().toISOString(), results }, null, 2));
process.exitCode = critFail.length ? 1 : 0;
