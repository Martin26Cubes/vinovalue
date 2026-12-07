// Regression checks for the issues found in code review. Usage: node tests/regressions.cjs [baseUrl]
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const out = [], errors = [];
const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); out.push('✓ ' + m); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  const cellar = () => p.evaluate(() => VV_STORE.data.cellar.map(i => ({ id: i.id, wine: i.wine, qty: i.qty, listed: i.listed || 0, loc: i.loc })));
  const sumQty = c => c.reduce((s, i) => s + i.qty, 0);

  await p.goto(BASE + '#%');
  await p.waitForSelector('.welcome');
  ok(true, 'malformed hash "#%" still renders');
  await p.locator('#demo').click();
  await p.waitForSelector('.hero');
  await p.evaluate(() => { VV_STORE.resetData(true); });
  const before = sumQty(await cellar());

  // Double-tap delivery confirm
  await p.goto(BASE + '#delivery'); await p.waitForSelector('#dgo');
  await p.locator('[data-st="1"]').first().click();
  await p.locator('#dgo').dblclick();
  await p.waitForSelector('[data-cancel]');
  const dels = await p.evaluate(() => VV_STORE.data.deliveries.length);
  ok(dels === 1, 'double-tap creates one delivery');
  const after = sumQty(await cellar());
  ok(after === before - 1, `exactly one bottle left the cellar (${before} → ${after})`);

  // Cancel returns to the original row
  await p.locator('[data-cancel]').click(); await p.locator('.sheet [data-ok]').click();
  const c2 = await cellar();
  ok(sumQty(c2) === before && c2.length === 6, 'cancel returns bottles to the original row');

  // Stale selection is clamped
  await p.goto(BASE + '#delivery'); await p.waitForSelector('#dgo');
  const firstId = await p.locator('[data-st="1"]').first().getAttribute('data-id');
  for (let i = 0; i < 4; i++) await p.locator('[data-st="1"]').first().click();
  await p.evaluate(id => { const i = VV_STORE.data.cellar.find(x => x.id === id); i.qty = 1; VV_STORE.save(); }, firstId);
  await p.goto(BASE + '#cellar'); await p.goto(BASE + '#delivery'); await p.waitForSelector('#dgo');
  ok(await p.locator('.stepper output').first().innerText() === '1', 'stale selection clamped to bottles left');
  await p.locator('#dgo').click(); await p.waitForSelector('[data-cancel]');
  const row = (await cellar()).find(i => i.id === firstId);
  ok(row.qty === 0, 'no bottles created from nothing (row now 0)');

  // Double-tap sell request
  await p.evaluate(() => VV_STORE.resetData(true));
  const tig = (await cellar()).find(i => i.wine === 'tig20');
  await p.goto(BASE + '#sell-' + tig.id); await p.waitForSelector('#list');
  await p.locator('#list').dblclick();
  await p.waitForSelector('[data-snext]');
  const st = await p.evaluate(() => ({ n: VV_STORE.data.sales.length, listed: VV_STORE.data.cellar.find(i => i.wine === 'tig20').listed }));
  ok(st.n === 1 && st.listed === 6, 'double-tap sell creates one listing of 6');

  // Sample cellar not duplicated
  await p.evaluate(() => VV_STORE.loadSample());
  ok((await cellar()).length === 6, 'loading the sample twice does not duplicate it');

  // Demo email reserved
  await p.evaluate(() => { VV_STORE.logOut(); });
  const err = await p.evaluate(() => VV_STORE.signUp({ name: 'X', email: 'demo@vinovalue.example', password: '12345678' }).then(() => 'ok', e => e.message));
  ok(err.includes('reserved'), 'demo email is reserved');

  await b.close();
  console.log(out.join('\n'));
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No page errors.');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log(out.join('\n')); console.error(e.message, errors); process.exit(1); });
