/* Vino Value — mock data.
   Everything here is invented sample data for a prototype: prices, histories,
   projections, blogs, posts, groups and members. It is not market data or advice. */
(function () {
  'use strict';

  const START_YEAR = 1976;                    // 50 years of history
  const NOW = (2026 - START_YEAR) * 12 + 11;  // month index of Dec 2026
  const AS_OF = 'Dec 2026';

  // Illustrative fine-wine market curve (index level at January of each year).
  const MARKET = [
    [1976, 6], [1980, 9], [1985, 12], [1988, 17], [1991, 15], [1995, 19], [1998, 27], [2001, 25],
    [2005, 38], [2008, 58], [2009, 52], [2011, 100], [2014, 76], [2016, 82], [2018, 96],
    [2020, 101], [2022, 138], [2023, 133], [2024, 116], [2025, 106], [2026, 103], [2027, 104]
  ];
  const mkt = new Float64Array(NOW + 1);
  for (let t = 0; t <= NOW; t++) {
    const y = START_YEAR + t / 12;
    let i = 0;
    while (i < MARKET.length - 2 && y >= MARKET[i + 1][0]) i++;
    const [y0, v0] = MARKET[i], [y1, v1] = MARKET[i + 1];
    const f = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    mkt[t] = Math.exp(Math.log(v0) + (Math.log(v1) - Math.log(v0)) * f);
  }

  function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  // [id, name, producer, region, country, appellation, grape, type, vintage, €/bottle, score, drink window, liquidity, drift, beta, low, base, high]
  const RAW = [
    ['lafite82', 'Château Lafite Rothschild', 'Château Lafite Rothschild', 'Bordeaux', 'France', 'Pauillac', 'Cabernet Sauvignon', 'Red', 1982, 4350, 99, '1995–2040', 'High', .012, 1.05, .01, .045, .08],
    ['lafite18', 'Château Lafite Rothschild', 'Château Lafite Rothschild', 'Bordeaux', 'France', 'Pauillac', 'Cabernet Sauvignon', 'Red', 2018, 690, 99, '2030–2070', 'High', -.01, 1.1, 0, .04, .075],
    ['latour61', 'Château Latour', 'Château Latour', 'Bordeaux', 'France', 'Pauillac', 'Cabernet Sauvignon', 'Red', 1961, 5900, 100, '1980–2035', 'Medium', .015, .95, .01, .045, .08],
    ['margaux00', 'Château Margaux', 'Château Margaux', 'Bordeaux', 'France', 'Margaux', 'Cabernet Sauvignon', 'Red', 2000, 1150, 100, '2015–2060', 'High', .004, 1.0, .01, .045, .08],
    ['mouton86', 'Château Mouton Rothschild', 'Château Mouton Rothschild', 'Bordeaux', 'France', 'Pauillac', 'Cabernet Sauvignon', 'Red', 1986, 1250, 100, '2005–2050', 'High', .006, 1.0, .01, .045, .08],
    ['petrus90', 'Pétrus', 'Pétrus', 'Bordeaux', 'France', 'Pomerol', 'Merlot', 'Red', 1990, 6400, 99, '2005–2045', 'Medium', .02, .95, .015, .05, .09],
    ['lb16', 'Château Léoville-Barton', 'Château Léoville-Barton', 'Bordeaux', 'France', 'Saint-Julien', 'Cabernet Sauvignon', 'Red', 2016, 98, 98, '2028–2060', 'High', .002, 1.0, .005, .05, .085],
    ['pb19', 'Château Pichon Baron', 'Château Pichon Baron', 'Bordeaux', 'France', 'Pauillac', 'Cabernet Sauvignon', 'Red', 2019, 130, 97, '2030–2065', 'High', -.005, 1.0, 0, .045, .08],
    ['lynch10', 'Château Lynch-Bages', 'Château Lynch-Bages', 'Bordeaux', 'France', 'Pauillac', 'Cabernet Sauvignon', 'Red', 2010, 175, 97, '2022–2055', 'High', -.002, 1.0, .005, .04, .075],
    ['cheval15', 'Château Cheval Blanc', 'Château Cheval Blanc', 'Bordeaux', 'France', 'Saint-Émilion', 'Cabernet Franc', 'Red', 2015, 720, 98, '2027–2060', 'High', .005, 1.0, .01, .045, .08],
    ['hb09', 'Château Haut-Brion', 'Château Haut-Brion', 'Bordeaux', 'France', 'Pessac-Léognan', 'Merlot', 'Red', 2009, 780, 100, '2022–2060', 'High', .006, 1.0, .01, .045, .08],
    ['palmer05', 'Château Palmer', 'Château Palmer', 'Bordeaux', 'France', 'Margaux', 'Merlot', 'Red', 2005, 420, 96, '2018–2045', 'Medium', .008, 1.0, .01, .045, .08],
    ['yquem01', 'Château d’Yquem', 'Château d’Yquem', 'Bordeaux', 'France', 'Sauternes', 'Sémillon', 'Sweet', 2001, 560, 100, '2010–2070', 'Medium', .01, .8, .005, .04, .07],
    ['echez15', 'Échezeaux Grand Cru', 'Domaine de la Romanée-Conti', 'Burgundy', 'France', 'Vosne-Romanée', 'Pinot Noir', 'Red', 2015, 2900, 97, '2025–2050', 'Medium', .045, 1.2, .02, .06, .11],
    ['rousseau10', 'Chambertin Grand Cru', 'Domaine Armand Rousseau', 'Burgundy', 'France', 'Gevrey-Chambertin', 'Pinot Noir', 'Red', 2010, 3400, 99, '2022–2050', 'Low', .05, 1.2, .02, .065, .12],
    ['jad19', 'Clos de Vougeot Grand Cru', 'Louis Jadot', 'Burgundy', 'France', 'Côte de Nuits', 'Pinot Noir', 'Red', 2019, 115, 95, '2027–2045', 'Medium', .02, 1.1, .005, .05, .09],
    ['musigny05', 'Musigny Grand Cru', 'Joseph Drouhin', 'Burgundy', 'France', 'Chambolle-Musigny', 'Pinot Noir', 'Red', 2005, 1450, 97, '2018–2045', 'Low', .04, 1.15, .015, .055, .1],
    ['pucelles17', 'Puligny-Montrachet 1er Cru Les Pucelles', 'Domaine Leflaive', 'Burgundy', 'France', 'Puligny-Montrachet', 'Chardonnay', 'White', 2017, 640, 96, '2022–2035', 'Medium', .035, 1.1, .01, .05, .09],
    ['dp13', 'Dom Pérignon', 'Moët & Chandon', 'Champagne', 'France', 'Champagne', 'Chardonnay', 'Sparkling', 2013, 205, 97, '2024–2045', 'High', .01, .9, 0, .045, .08],
    ['dp96', 'Dom Pérignon', 'Moët & Chandon', 'Champagne', 'France', 'Champagne', 'Chardonnay', 'Sparkling', 1996, 640, 98, '2006–2035', 'Medium', .02, .9, .01, .05, .085],
    ['krug08', 'Krug Vintage', 'Krug', 'Champagne', 'France', 'Champagne', 'Pinot Noir', 'Sparkling', 2008, 360, 98, '2020–2045', 'High', .02, .9, .01, .05, .085],
    ['cristal14', 'Cristal', 'Louis Roederer', 'Champagne', 'France', 'Champagne', 'Pinot Noir', 'Sparkling', 2014, 290, 97, '2024–2045', 'High', .01, .9, .005, .045, .08],
    ['salon02', 'Salon Le Mesnil', 'Salon', 'Champagne', 'France', 'Blanc de Blancs', 'Chardonnay', 'Sparkling', 2002, 1350, 99, '2015–2050', 'Low', .03, .9, .01, .055, .1],
    ['landonne15', 'Côte-Rôtie La Landonne', 'E. Guigal', 'Rhône', 'France', 'Côte-Rôtie', 'Syrah', 'Red', 2015, 520, 100, '2028–2060', 'Medium', .005, .9, .005, .04, .075],
    ['beauc10', 'Châteauneuf-du-Pape', 'Château de Beaucastel', 'Rhône', 'France', 'Châteauneuf-du-Pape', 'Grenache', 'Red', 2010, 150, 97, '2020–2045', 'Medium', 0, .9, 0, .035, .07],
    ['chapelle90', 'Hermitage La Chapelle', 'Paul Jaboulet Aîné', 'Rhône', 'France', 'Hermitage', 'Syrah', 'Red', 1990, 980, 99, '2005–2040', 'Low', .01, .85, .005, .04, .075],
    ['sas19', 'Sassicaia', 'Tenuta San Guido', 'Tuscany', 'Italy', 'Bolgheri', 'Cabernet Sauvignon', 'Red', 2019, 245, 98, '2027–2055', 'High', .015, 1.0, .01, .055, .095],
    ['sas85', 'Sassicaia', 'Tenuta San Guido', 'Tuscany', 'Italy', 'Bolgheri', 'Cabernet Sauvignon', 'Red', 1985, 3100, 100, '1995–2035', 'Low', .03, .9, .01, .05, .09],
    ['tig20', 'Tignanello', 'Antinori', 'Tuscany', 'Italy', 'Toscana IGT', 'Sangiovese', 'Red', 2020, 130, 96, '2026–2045', 'High', .01, .95, .01, .05, .09],
    ['orn16', 'Ornellaia', 'Tenuta dell’Ornellaia', 'Tuscany', 'Italy', 'Bolgheri', 'Merlot', 'Red', 2016, 290, 98, '2025–2050', 'High', .012, 1.0, .01, .05, .09],
    ['masseto15', 'Masseto', 'Tenuta dell’Ornellaia', 'Tuscany', 'Italy', 'Toscana IGT', 'Merlot', 'Red', 2015, 980, 99, '2025–2055', 'Medium', .025, 1.0, .01, .055, .095],
    ['biondi10', 'Brunello di Montalcino Riserva', 'Biondi-Santi', 'Tuscany', 'Italy', 'Montalcino', 'Sangiovese', 'Red', 2010, 520, 98, '2025–2060', 'Medium', .02, .95, .01, .05, .09],
    ['monf13', 'Barolo Riserva Monfortino', 'Giacomo Conterno', 'Piedmont', 'Italy', 'Barolo', 'Nebbiolo', 'Red', 2013, 1350, 99, '2030–2070', 'Low', .035, 1.05, .015, .06, .11],
    ['vie19', 'Barolo Rocche di Castiglione', 'Vietti', 'Piedmont', 'Italy', 'Barolo', 'Nebbiolo', 'Red', 2019, 115, 97, '2029–2055', 'Medium', .025, 1.0, .01, .06, .11],
    ['gaja16', 'Barbaresco', 'Gaja', 'Piedmont', 'Italy', 'Barbaresco', 'Nebbiolo', 'Red', 2016, 260, 97, '2026–2050', 'Medium', .02, 1.0, .01, .055, .1],
    ['unico11', 'Vega Sicilia Único', 'Vega Sicilia', 'Spain', 'Spain', 'Ribera del Duero', 'Tempranillo', 'Red', 2011, 450, 98, '2025–2060', 'Medium', .01, .85, .005, .045, .08],
    ['pingus16', 'Pingus', 'Dominio de Pingus', 'Spain', 'Spain', 'Ribera del Duero', 'Tempranillo', 'Red', 2016, 980, 98, '2026–2050', 'Low', .015, .9, .005, .045, .085],
    ['opus18', 'Opus One', 'Opus One Winery', 'California', 'USA', 'Napa Valley', 'Cabernet Sauvignon', 'Red', 2018, 390, 97, '2026–2050', 'High', -.002, .95, 0, .04, .075],
    ['eagle12', 'Screaming Eagle Cabernet Sauvignon', 'Screaming Eagle', 'California', 'USA', 'Oakville', 'Cabernet Sauvignon', 'Red', 2012, 3600, 99, '2022–2045', 'Low', .02, 1.05, .01, .05, .09],
    ['montebello13', 'Monte Bello', 'Ridge Vineyards', 'California', 'USA', 'Santa Cruz Mountains', 'Cabernet Sauvignon', 'Red', 2013, 240, 99, '2025–2055', 'Medium', .008, .9, .005, .045, .08],
    ['grange10', 'Penfolds Grange', 'Penfolds', 'Australia', 'Australia', 'South Australia', 'Syrah', 'Red', 2010, 760, 100, '2022–2060', 'Medium', .0, .85, 0, .04, .075],
    ['grange76', 'Penfolds Grange', 'Penfolds', 'Australia', 'Australia', 'South Australia', 'Syrah', 'Red', 1976, 1150, 99, '1990–2030', 'Low', .005, .8, 0, .035, .07],
    ['taylor77', 'Taylor’s Vintage Port', 'Taylor’s', 'Portugal', 'Portugal', 'Douro', 'Touriga Nacional', 'Fortified', 1977, 330, 97, '1995–2050', 'Medium', .0, .7, 0, .03, .06],
    ['graham94', 'Graham’s Vintage Port', 'Graham’s', 'Portugal', 'Portugal', 'Douro', 'Touriga Nacional', 'Fortified', 1994, 150, 96, '2010–2050', 'Medium', -.003, .7, 0, .03, .06],
    ['egon15', 'Scharzhofberger Riesling Spätlese', 'Egon Müller', 'Germany', 'Germany', 'Mosel', 'Riesling', 'White', 2015, 420, 97, '2022–2060', 'Low', .03, .8, .01, .05, .09]
  ];

  const WINES = RAW.map(r => ({
    id: r[0], name: r[1], producer: r[2], region: r[3], country: r[4], appellation: r[5], grape: r[6],
    type: r[7], vintage: r[8], price: r[9], score: r[10], drink: r[11], liquidity: r[12],
    drift: r[13], beta: r[14], low: r[15], base: r[16], high: r[17], seed: hash(r[0])
  }));
  const BY_ID = Object.fromEntries(WINES.map(w => [w.id, w]));

  // First month with a market price: two years after the vintage (release), never before 1976.
  function firstMonth(w) { return Math.max(0, (w.vintage + 2 - START_YEAR) * 12 + 3); }

  const cache = new Map();
  /** Monthly estimated price per bottle (EUR) from release (or Jan 1976) to Dec 2026. */
  function series(id) {
    if (cache.has(id)) return cache.get(id);
    const w = BY_ID[id];
    const s0 = firstMonth(w), out = [];
    const a = (w.seed % 997) / 97, b = (w.seed % 557) / 53;
    for (let t = s0; t <= NOW; t++) {
      const yrs = (NOW - t) / 12;
      const taper = 1 - Math.exp(-(NOW - t) / 8);
      const noise = taper * (0.035 * Math.sin(t * 0.41 + a) + 0.02 * Math.sin(t * 0.13 + b) + 0.012 * Math.sin(t * 1.7 + a * b));
      const p = w.price * Math.pow(mkt[t] / mkt[NOW], w.beta) * Math.exp(-w.drift * yrs) * (1 + noise);
      out.push({ t, v: p });
    }
    cache.set(id, out);
    return out;
  }

  function priceAt(id, t) {
    const s = series(id);
    const i = t - s[0].t;
    if (i < 0) return null;
    return s[Math.min(i, s.length - 1)].v;
  }

  function change(id, months) {
    const s = series(id);
    if (s.length <= months) return null;
    return s[s.length - 1].v / s[s.length - 1 - months].v - 1;
  }

  const monthLabel = t => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][t % 12] + ' ' + (START_YEAR + Math.floor(t / 12));
  const yearOf = t => START_YEAR + Math.floor(t / 12);
  const monthOfYear = y => (y - START_YEAR) * 12;

  /** Region index: equal-weighted average of each wine's price, rebased to 100 at a reference month. */
  function regionChange(region, months) {
    const ws = WINES.filter(w => w.region === region);
    const ch = ws.map(w => change(w.id, months)).filter(x => x != null);
    if (!ch.length) return null;
    return ch.reduce((s, x) => s + x, 0) / ch.length;
  }

  function marketIndex() {
    // Rebased to 100 at Jan 2016.
    const ref = mkt[monthOfYear(2016)];
    const out = [];
    for (let t = 0; t <= NOW; t++) out.push({ t, v: (mkt[t] / ref) * 100 });
    return out;
  }

  /* ---------- Community (fictional sources, invented posts) ---------- */
  const BLOGS = [
    { id: 'cellarnotes', name: 'Cellar Notes Weekly', by: 'Independent wine writer', topic: 'Tasting & vintages', desc: 'Long-form vintage reports and drinking-window updates for classic regions.' },
    { id: 'bondedledger', name: 'The Bonded Ledger', by: 'Wine market analyst', topic: 'Market data', desc: 'Monthly read of fine-wine price moves, auction results and liquidity.' },
    { id: 'burgundybrief', name: 'Burgundy Brief', by: 'Côte d’Or correspondent', topic: 'Burgundy', desc: 'Domaine news, allocations and grower profiles from the Côte d’Or.' },
    { id: 'italianrise', name: 'Barolo & Beyond', by: 'Italy specialist', topic: 'Italy', desc: 'Piedmont and Tuscany: the producers collectors are watching.' },
    { id: 'firstcase', name: 'My First Case', by: 'Collector diary', topic: 'Beginners', desc: 'A first-time collector shares what they bought, why, and what they learned.' },
    { id: 'storagewise', name: 'Storage Wise', by: 'Logistics & provenance', topic: 'Storage & provenance', desc: 'Bonded warehouses, insurance, provenance checks and fraud red flags.' }
  ];
  const POSTS = [
    { id: 'p1', blog: 'bondedledger', days: 1, mins: 6, title: 'Prices steady after a long correction', body: ['After two years of falling prices, our tracked basket moved sideways this quarter. Blue-chip Bordeaux led the stabilisation while Champagne remained soft.', 'Collectors with a 5–10 year view may see current levels as an entry point, but history shows recoveries take time. Spread purchases over several months rather than buying all at once.', 'Liquidity remains highest for well-known châteaux in original wooden cases held in bond.'] },
    { id: 'p2', blog: 'burgundybrief', days: 2, mins: 8, title: 'Why grand cru allocations keep shrinking', body: ['Small yields and growing global demand mean many top domaines now ration bottles to long-standing clients.', 'For investors this means scarcity supports prices, but also that buying on the secondary market is often the only option. Check provenance carefully.'] },
    { id: 'p3', blog: 'firstcase', days: 3, mins: 5, title: 'What I wish I knew before my first €3,000', body: ['I started with three cases instead of one big purchase. Storage fees surprised me less than selling fees did: budget roughly 10% to exit.', 'Keeping the wine in bond, in my name, made the paperwork easy when I sold my first case after six years.'] },
    { id: 'p4', blog: 'italianrise', days: 4, mins: 7, title: 'Nebbiolo’s decade', body: ['Barolo and Barbaresco have outpaced many Bordeaux names over ten years in our sample. Production is small, which helps scarcity and hurts liquidity.', 'Look for producers with long track records and wines with 20+ year drinking windows.'] },
    { id: 'p5', blog: 'storagewise', days: 6, mins: 4, title: 'Five provenance checks before you buy', body: ['Ask for the storage history, original case condition, bottle photos, the merchant’s source, and whether the wine has ever left bond.', 'Wine stored at home can be harder to sell: buyers pay more for an unbroken bonded history.'] },
    { id: 'p6', blog: 'cellarnotes', days: 8, mins: 9, title: 'Vintage 2019 at seven years', body: ['The 2019 reds across Bordeaux and Piedmont are closing down after a charming youth. Patience will be rewarded.', 'If you own them, resist the urge to open them before the 2030s.'] },
    { id: 'p7', blog: 'bondedledger', days: 12, mins: 5, title: 'Champagne after the boom', body: ['Prestige cuvées rose fastest in the 2021–2022 rally and have given back the most since. Older vintages held better than recent releases.'] },
    { id: 'p8', blog: 'firstcase', days: 15, mins: 4, title: 'Drink one, keep five', body: ['Buying a 6-bottle case and opening one bottle along the way keeps the hobby fun. Just remember that a full original case usually sells for more.'] }
  ];
  const GROUPS = [
    { id: 'g1', name: 'Bordeaux buyers’ circle', topic: 'Bordeaux', desc: 'En primeur, back vintages and when to sell classed growths.', members: 1284 },
    { id: 'g2', name: 'First €5k portfolio', topic: 'Beginners', desc: 'Building a first wine portfolio of a few thousand euros. No question too basic.', members: 2410 },
    { id: 'g3', name: 'Burgundy allocation hunters', topic: 'Burgundy', desc: 'Sharing where to find grand cru allocations at sensible prices.', members: 642 },
    { id: 'g4', name: 'Champagne & celebrations', topic: 'Champagne', desc: 'Prestige cuvées to hold, and which ones to open.', members: 917 },
    { id: 'g5', name: 'Storage & logistics', topic: 'Storage', desc: 'Bonded warehouses, insurance, delivery and duty questions.', members: 455 }
  ];
  const MEMBERS = ['Clara M.', 'Jonas K.', 'Sofia R.', 'Henrik B.', 'Amélie D.', 'Luca P.', 'Nina V.'];
  const SEED_MESSAGES = {
    g1: [['Jonas K.', 'Is anyone buying 2016 Saint-Julien at current prices? Léoville-Barton looks fair to me.', 50], ['Clara M.', 'I added a case last month. Ten-year view, so the dip does not worry me much.', 42], ['Henrik B.', 'Remember the 10% exit cost. I only buy what I would happily drink if the market stays flat.', 30]],
    g2: [['Sofia R.', 'Starting with €4,000. Three cases or one big name?', 60], ['Luca P.', 'Three cases from different regions. Spreads the risk and you learn more.', 55], ['Nina V.', 'Agree. And keep them in bond so they are easy to sell later.', 40]],
    g3: [['Amélie D.', 'Clos de Vougeot 2019 from a négociant is still a sensible entry point.', 70], ['Jonas K.', 'Grower wines are where the gains have been, but liquidity is thin.', 64]],
    g4: [['Clara M.', 'Dom Pérignon 2013 has dropped a lot since 2022. Buying or waiting?', 80], ['Henrik B.', 'Waiting one more quarter. Champagne tends to lag the recovery.', 75]],
    g5: [['Nina V.', 'How long does a delivery from bond usually take?', 90], ['Luca P.', 'About 5–10 working days for me, plus duty and VAT on release.', 84]]
  };
  const BOT_REPLIES = [
    'Good point. I would also check the drinking window before buying.',
    'Thanks for sharing. What time horizon are you working with?',
    'I had the same question last year. Spreading purchases worked well for me.',
    'Interesting! Has anyone compared storage fees between partners?',
    'Agree, provenance matters more than people think when you sell.'
  ];

  /* ---------- Learn (short in-app articles) ---------- */
  const LEARN = [
    { id: 'why', title: 'Why people invest in fine wine', mins: 3, body: ['Fine wine is a physical asset. Production of each vintage is fixed, and as bottles are drunk, the remaining supply shrinks while the wine matures.', 'Historically, top wines have moved somewhat independently of shares and bonds, which is why some investors use them to diversify a small part of their savings.', 'It is not risk-free: prices fell from 2023 to 2025 in our illustrative index, and selling takes time and costs money.'] },
    { id: 'grade', title: 'What makes a wine “investment grade”', mins: 4, body: ['Established producers with long track records, strong critic scores, long drinking windows and an active secondary market.', 'Classic regions such as Bordeaux, Burgundy, Champagne, Piedmont and Tuscany make up most of the traded market.', 'Original wooden cases and unbroken bonded storage make a wine easier to sell.'] },
    { id: 'costs', title: 'Costs to know before you start', mins: 3, body: ['Buying: the merchant price usually includes their margin. Storage: about €15–25 per case per year in a bonded warehouse, including insurance.', 'Selling: expect around 10% in fees through a broker or auction. Taking wine out of bond triggers duty and VAT.', 'Because of these costs, most investors plan to hold for 5 to 10 years.'] },
    { id: 'storage', title: 'Bonded storage vs. your own cellar', mins: 3, body: ['Bonded warehouses keep wine at a stable temperature and humidity, insured and registered in your name. Duty and VAT are suspended while the wine stays in bond.', 'Home storage lets you enjoy the wine, but buyers usually pay less for bottles without a professional storage history.'] }
  ];

  const LOCATIONS = [
    { id: 'bond', name: 'Partner bonded warehouse', short: 'Bonded warehouse', deliver: true, desc: 'Insured, temperature controlled, duty suspended' },
    { id: 'merchant', name: 'Merchant reserve storage', short: 'Merchant storage', deliver: true, desc: 'Held by the merchant you bought from' },
    { id: 'home', name: 'Home cellar', short: 'Home cellar', deliver: false, desc: 'Stored by you' }
  ];

  /** Sample cellar for new and demo accounts: [wineId, qty, paid per bottle, months ago bought, location, bin] */
  const SAMPLE_CELLAR = [
    ['lb16', 12, 82, 69, 'bond', 'Case A-14'],
    ['tig20', 6, 104, 42, 'bond', 'Case A-15'],
    ['dp13', 6, 218, 37, 'merchant', 'Reserve #2231'],
    ['vie19', 6, 92, 34, 'home', 'Rack 2, row 3'],
    ['margaux00', 3, 690, 150, 'bond', 'Case B-02'],
    ['sas19', 6, 205, 28, 'bond', 'Case A-16']
  ];

  window.VV_DATA = {
    START_YEAR, NOW, AS_OF, WINES, BY_ID, series, priceAt, change, monthLabel, yearOf, monthOfYear,
    regionChange, marketIndex, firstMonth, BLOGS, POSTS, GROUPS, MEMBERS, SEED_MESSAGES, BOT_REPLIES,
    LEARN, LOCATIONS, SAMPLE_CELLAR,
    REGIONS: [...new Set(RAW.map(r => r[3]))],
    GRAPES: [...new Set(RAW.map(r => r[6]))].sort(),
    TYPES: ['Red', 'White', 'Sparkling', 'Sweet', 'Fortified'],
    SELL_FEE: 0.10, BID_DISCOUNT: 0.05
  };
})();
