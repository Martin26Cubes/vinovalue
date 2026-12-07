// End-to-end walk-through as an iPhone 16 user (390x844 @3x, touch).
// Usage: npx http-server -p 8080 . & ; node tests/e2e.cjs [baseUrl]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const IPHONE16 = {
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
};
const errors = [], log = [];
let n = 0;
function ok(cond, msg) { if (!cond) throw new Error('FAILED: ' + msg); log.push('✓ ' + msg); }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ctx = await browser.newContext(IPHONE16);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const shot = async name => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(SHOTS, `${String(++n).padStart(2, '0')}-${name}.png`), fullPage: false }); };
  const noOverflow = async where => { const w = await page.evaluate(() => document.documentElement.scrollWidth); ok(w <= 390, `no sideways scrolling on ${where} (width ${w})`); };
  const tap = async sel => { await page.locator(sel).first().tap(); const m = sel.match(/href="#([^"]+)"/); if (m) { await page.waitForFunction(h => location.hash === '#' + h || document.querySelector('.welcome, .hero'), m[1]); await page.waitForTimeout(80); } };
  const tapText = t => page.getByText(t, { exact: true }).first().tap();
  const title = () => page.locator('.top .ttl').first().innerText();

  await page.goto(BASE);
  await page.waitForSelector('.welcome');
  ok(await page.getByText('Fine wine, understood as an asset.').isVisible(), 'welcome screen shows');
  await noOverflow('welcome'); await shot('welcome');

  // --- Sign up with validation
  await tap('a[href="#signup"]');
  await page.waitForSelector('#f');
  await tap('#f button[type=submit]');
  ok(await page.locator('#err').isVisible(), 'empty sign-up shows an error');
  await page.fill('[name=name]', 'Martin Tester');
  await page.fill('[name=email]', 'martin.tester@example.com');
  await page.fill('[name=password]', 'short');
  await page.locator('[name=ack]').check();
  await tap('#f button[type=submit]');
  ok((await page.locator('#err').innerText()).includes('8 characters'), 'short password rejected');
  await page.fill('[name=password]', 'cellar-2026!');
  await shot('signup');
  await tap('#f button[type=submit]');
  await page.waitForSelector('.prog');
  ok(await page.locator('.prog').isVisible(), 'onboarding opens');
  await shot('onboarding-1');
  for (let i = 0; i < 5; i++) { await page.locator('.opt').nth(2 > (await page.locator('.opt').count()) - 1 ? 0 : 2).tap(); await tap('#next'); }
  ok((await page.locator('h1').innerText()).includes('sample cellar'), 'last onboarding step offers sample cellar');
  await page.locator('.opt').nth(1).tap();
  await shot('onboarding-sample');
  await tap('#next');
  await page.waitForSelector('.hero');
  ok((await page.locator('.hero .big').innerText()).startsWith('€'), 'home shows portfolio value after sample load');
  await noOverflow('home'); await shot('home');
  await page.locator('[data-hr="10"]').tap();
  ok(await page.locator('#idxchart svg polyline.hist').count() === 1, 'home index chart renders');
  const box = await page.locator('#idxchart svg').boundingBox();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  ok(await page.locator('#idxchart .tip').isVisible(), 'chart tooltip appears on hover/drag');
  await page.locator('.cards-x a').first().scrollIntoViewIfNeeded();
  await shot('home-learn');
  await page.locator('.cards-x a').first().tap();
  ok((await page.locator('h1').innerText()).length > 5, 'learn article opens');
  await page.goBack();

  // --- Search
  await tap('.tabbar a[href="#search"]');
  await page.waitForSelector('#res .item');
  const total = await page.locator('#res .item').count();
  ok(total >= 40, `search lists the catalogue (${total} wines)`);
  await page.selectOption('#fr', 'Piedmont');
  ok(await page.locator('#res .item').count() === 3, 'region filter Piedmont gives 3 wines');
  await page.selectOption('#fr', 'All');
  await page.selectOption('#fg', 'Pinot Noir');
  await page.locator('[data-type="Red"]').tap();
  const pn = await page.locator('#res .item').count();
  ok(pn >= 4, `grape + type filter works (${pn})`);
  await page.selectOption('#fg', 'All'); await page.locator('[data-type="All"]').tap();
  await page.selectOption('#fv', '1980');
  ok(await page.locator('#res .item').count() === 3, '1980s vintage filter');
  await page.selectOption('#fv', 'All');
  await page.locator('[data-per="120"]').tap();
  await page.fill('#q', 'zzzz');
  ok(await page.locator('#reset').isVisible(), 'empty search shows clear-filters');
  await page.locator('#reset').tap();
  await page.fill('#q', 'barolo');
  ok(await page.locator('#res .item').count() === 2, 'text search "barolo"');
  await noOverflow('search'); await shot('search');
  await page.fill('#q', 'latour');
  await page.locator('#res .item').first().tap();
  await page.waitForSelector('#wchart svg');
  ok((await title()).includes('Latour'), 'wine page opens');
  await page.locator('[data-rg="50Y"]').tap();
  const t50 = await page.locator('#wchart text').allTextContents();
  ok(t50.some(t => t.startsWith('198')), '50-year chart shows 1980s axis labels');
  await shot('wine-50y');
  await page.locator('[data-rg="Custom"]').tap();
  await page.selectOption('#from', '2000');
  await page.selectOption('#to', '2015');
  const sub = await page.locator('main').innerText();
  ok(sub.includes('Jan 2000') && sub.includes('Dec 2015'), 'custom period Jan 2000 – Dec 2015 applied');
  await noOverflow('wine'); await shot('wine-custom');
  await page.locator('#watch').tap();
  ok(await page.locator('#watch').getAttribute('aria-pressed') === 'true', 'watchlist toggle on');
  await page.locator('#buy').tap();
  await page.waitForSelector('.sheet #go');
  await page.locator('.sheet [data-q="1"]').tap();
  ok((await page.locator('.sheet output').innerText()) === '2', 'buy quantity stepper (expensive wine starts at 1 bottle)');
  await shot('buy-sheet');
  await page.locator('.sheet #go').tap();
  await page.waitForSelector('#savenote');
  ok((await page.locator('.facts').first().innerText()).includes('2'), 'bought wine appears in cellar detail');

  // --- Cellar
  await tap('.tabbar a[href="#cellar"]');
  await page.waitForSelector('.tiles');
  const bottles1 = +(await page.locator('.tile b').first().innerText());
  ok(bottles1 === 39 + 2, `cellar shows ${bottles1} bottles`);
  await noOverflow('cellar'); await shot('cellar');
  await page.locator('[data-loc="home"]').tap();
  ok(await page.locator('main .item').count() === 1, 'home-cellar filter');
  await page.locator('[data-loc="all"]').tap();
  await tap('a[href="#cellar-add-new"]');
  await page.fill('#q', 'nothing like this');
  await tap('a[href="#cellar-add-custom"]');
  await tap('#f button[type=submit]');
  ok(await page.locator('#err').isVisible(), 'custom wine requires a name');
  await page.fill('[name=name]', 'Weingut Test Spätburgunder <b>GG</b>');
  await page.fill('[name=vintage]', '2018');
  await page.fill('[name=qty]', '3');
  await page.fill('[name=paid]', '45');
  await page.selectOption('[name=loc]', 'home');
  await shot('add-custom');
  await tap('#f button[type=submit]');
  await page.waitForSelector('#savenote');
  ok((await page.locator('h1').innerText()).includes('<b>GG</b>'), 'user text is escaped, not rendered as HTML');
  await page.locator('[data-star="4"]').tap();
  ok(await page.locator('[data-star="4"]').getAttribute('aria-pressed') === 'true', 'rating saved');
  await page.fill('#note', 'Lovely with dinner.');
  await page.locator('#savenote').tap();
  await shot('bottle-custom');

  // Delivery from bond
  await tap('.tabbar a[href="#cellar"]');
  await page.locator('main .item', { hasText: 'Léoville' }).first().tap();
  await page.waitForSelector('[data-pre]');
  await page.locator('[data-pre]').tap();
  await page.waitForSelector('#dgo');
  ok(await page.locator('#dgo').isEnabled(), 'pre-selected bottle enables delivery');
  await page.locator('[data-st="1"]').first().tap();
  await page.fill('[name=line]', 'Hauptstraße 1');
  await page.fill('[name=zip]', '10115');
  await page.fill('[name=city]', 'Berlin');
  await page.locator('[data-sp="exp"]').tap();
  ok((await page.locator('#dsum').innerText()).includes('express'), 'express delivery pricing');
  await noOverflow('delivery'); await shot('delivery');
  await page.locator('#dgo').tap();
  await page.waitForSelector('[data-next]');
  for (let i = 0; i < 3; i++) await page.locator('[data-next]').first().tap();
  await shot('deliveries');
  await page.locator('[data-recv]').first().tap();
  ok((await page.locator('.card').first().innerText()).includes('Received'), 'delivery received');
  await tap('.tabbar a[href="#cellar"]');
  const lv = await page.locator('main .item', { hasText: 'Léoville' }).allInnerTexts(); ok(lv.length === 2, 'delivered bottles moved to home cellar: ' + JSON.stringify(lv));

  // --- Portfolio
  await tap('.tabbar a[href="#portfolio"]');
  await page.waitForSelector('#pchart svg');
  ok(await page.locator('#pchart polygon.band').count() === 1, 'portfolio projection range drawn');
  await page.locator('[data-pr="50Y"]').tap();
  const pt = await page.locator('#pchart text').allTextContents();
  ok(pt.some(t => /^19[78]\d$/.test(t)), '50-year portfolio history shown: ' + pt.join(','));
  await noOverflow('portfolio'); await shot('portfolio');
  const opts = await page.locator('#show option').allInnerTexts();
  await page.selectOption('#show', { label: opts.find(o => o.includes('Margaux')) });
  ok(await page.locator('#pchart line.cost').count() === 1, 'single-holding view shows purchase line');
  await shot('portfolio-holding');
  await page.selectOption('#show', 'all');
  await page.locator('a[href^="#sell-"]').first().tap();
  await page.waitForSelector('#list');
  await page.locator('[data-r="auction"]').tap();
  if (await page.locator('[data-q="-1"]').isEnabled()) await page.locator('[data-q="-1"]').tap();
  await shot('sell');
  await page.locator('#list').tap();
  await page.waitForSelector('[data-snext]');
  await page.locator('[data-snext]').first().tap();
  await page.locator('[data-saccept]').first().tap();
  await page.locator('.sheet [data-ok]').tap();
  ok((await page.locator('.pill', { hasText: 'Sold' }).count()) === 1, 'sale completed');
  await shot('portfolio-sold');

  // --- Community
  await tap('.tabbar a[href="#community"]');
  ok(await page.locator('main .card').count() >= 2, 'feed shows posts from followed blogs');
  await shot('community-feed');
  await page.locator('[data-tab="blogs"]').tap();
  await page.locator('[data-follow="burgundybrief"]').tap();
  ok(await page.locator('[data-follow="burgundybrief"]').getAttribute('aria-pressed') === 'true', 'follow a blog');
  await page.locator('[data-tab="feed"]').tap();
  await page.locator('main .card').first().tap();
  await page.waitForSelector('article.post', { timeout: 5000 });
  ok(await page.locator('article.post p').count() >= 1, 'post opens');
  await page.goBack();
  await page.locator('[data-tab="groups"]').tap();
  await page.locator('a[href="#group-g1"]').tap();
  await page.waitForSelector('#join');
  await page.locator('#join').tap();
  await page.fill('#msg', 'Hello from my iPhone!');
  await page.locator('#comp button').tap();
  ok(await page.locator('.msg.me').count() === 1, 'message sent');
  await page.waitForSelector('#typing:not([hidden])');
  await page.waitForTimeout(1900);
  const last = await page.locator('.msg').last().innerText();
  ok(!last.includes('Hello from my iPhone'), 'a member replies');
  await noOverflow('group chat'); await shot('group-chat');
  await page.goto(BASE + '#group-new');
  await page.fill('[name=name]', 'Rhône value hunters');
  await page.fill('[name=desc]', 'Syrah and Grenache under €200.');
  await tap('#f button[type=submit]');
  await page.waitForSelector('#comp');
  ok((await title()) === 'Rhône value hunters', 'group created and opened');

  // --- Profile, log out, log back in
  await page.goto(BASE + '#profile');
  await page.fill('#pname', 'Martin T.');
  await page.locator('#save').tap();
  await shot('profile');
  await page.locator('#out').tap();
  await page.waitForSelector('.welcome');
  await tap('a[href="#login"]');
  await page.fill('[name=email]', 'martin.tester@example.com');
  await page.fill('[name=password]', 'wrong-password');
  await tap('#f button[type=submit]');
  ok(await page.locator('#err').isVisible(), 'wrong password rejected');
  await page.fill('[name=password]', 'cellar-2026!');
  await tap('#f button[type=submit]');
  await page.waitForSelector('.hero');
  await tap('.tabbar a[href="#cellar"]');
  ok(+(await page.locator('.tile b').first().innerText()) > 30, 'data persisted after log out and log in');
  await page.reload();
  await page.waitForSelector('.tiles');
  ok(true, 'session survives reload');

  // --- Demo account and dark mode
  await page.goto(BASE + '#profile'); await page.locator('#out').tap();
  await page.waitForSelector('#demo'); await page.locator('#demo').tap();
  await page.waitForSelector('.hero');
  ok((await page.locator('main p.muted').first().innerText()).includes('Alex'), 'demo account opens');
  await page.emulateMedia({ colorScheme: 'dark' });
  await tap('.tabbar a[href="#portfolio"]'); await page.waitForSelector('#pchart svg');
  await shot('portfolio-dark');
  await page.emulateMedia({ colorScheme: 'light' });

  await browser.close();
  console.log(log.join('\n'));
  console.log(errors.length ? '\nERRORS:\n' + errors.join('\n') : '\nNo console or page errors.');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log(log.join('\n')); console.error(e.message); console.error(errors.join('\n')); process.exit(1); });
