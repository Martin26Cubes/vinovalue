/* Vino Value — app screens, routing and interactions. Vanilla JS, hash routing, no build step. */
(function () {
  'use strict';
  const D = window.VV_DATA, St = window.VV_STORE, C = window.VV_CHARTS;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = n => (n < 0 ? '−' : '') + '€' + Math.abs(Math.round(n)).toLocaleString('en-GB');
  const sEur = n => (n >= 0 ? '+' : '−') + '€' + Math.abs(Math.round(n)).toLocaleString('en-GB');
  const pct = (x, d = 1) => x == null || !isFinite(x) ? '–' : (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(d) + '%';
  const cls = x => x == null ? 'muted' : x >= 0 ? 'up' : 'down';
  const cagr = (a, b, yrs) => yrs > 0 && a > 0 ? Math.pow(b / a, 1 / yrs) - 1 : null;
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  /* ---------- Icons ---------- */
  const ic = (p, extra) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra || ''}>${p}</svg>`;
  const I = {
    home: ic('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    cellar: ic('<path d="M4 20V9a8 8 0 0 1 16 0v11"/><path d="M4 20h16M8 20v-6M12 20v-6M16 20v-6M6.5 14h11"/>'),
    portfolio: ic('<path d="M3 17l5-6 4 4 8-9"/><path d="M15 6h5v5"/>'),
    community: ic('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/>'),
    back: ic('<path d="M15 5l-7 7 7 7"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    truck: ic('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>'),
    send: ic('<path d="M4 12l16-8-6 16-3-7z"/>'),
    star: f => `<svg viewBox="0 0 24 24" fill="${f ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/></svg>`,
    bottle: '<svg viewBox="0 0 14 34" fill="currentColor" aria-hidden="true"><path d="M5 0h4v8c0 2 4 4 4 9v15a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V17c0-5 4-7 4-9z"/></svg>',
    logo: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 3h14l-1 9a6 6 0 0 1-12 0z" fill="currentColor" opacity=".9"/><path d="M16 18v8M11 29h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M11.5 9.5l3 3 6-5" stroke="var(--claret)" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    users: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
    tag: ic('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>')
  };
  const bottleIcon = type => `<span class="bottle ${esc(type || 'Red')}">${I.bottle}</span>`;
  const PH = window.VV_PHOTOS || {};
  /** Thumbnail: the wine's photo when we have a licensed one, otherwise the bottle icon. */
  const thumb = (wineId, type) => {
    const p = wineId && PH[wineId];
    return p ? `<span class="bottle photo"><img src="${esc(p.thumb || p.src)}" alt="" loading="lazy" decoding="async"></span>` : bottleIcon(type);
  };
  // Broken photo: fall back to the icon (no inline handlers, so the CSP can forbid inline script).
  document.addEventListener('error', e => {
    const img = e.target; if (!(img instanceof HTMLImageElement)) return;
    const fig = img.closest('.winephoto'); if (fig) return fig.remove();
    const b = img.closest('.bottle.photo'); if (b) { b.classList.remove('photo'); b.innerHTML = I.bottle; }
  }, true);
  const credit = p => `Photo: ${esc(p.author)}, ${esc(p.license)}, via Wikimedia Commons`;

  /* ---------- UI state (not persisted) ---------- */
  const UI = {
    search: { q: '', region: 'All', grape: 'All', vint: 'All', type: 'All', sort: 'score', period: 60 },
    wineRange: '10Y', from: null, to: null,
    homeRange: 50, pfRange: '20Y', pfShow: 'all', commTab: 'feed', cellarLoc: 'all',
    ob: 0, obAnswers: null
  };

  /* ---------- Domain helpers ---------- */
  const wineOf = item => item.wine ? D.BY_ID[item.wine] : null;
  const itemName = item => { const w = wineOf(item); return w ? w.name : (item.custom && item.custom.name) || 'Wine'; };
  const itemVint = item => { const w = wineOf(item); return w ? w.vintage : (item.custom && item.custom.vintage) || ''; };
  const itemType = item => { const w = wineOf(item); return w ? w.type : (item.custom && item.custom.type) || 'Red'; };
  const unitValue = item => { const w = wineOf(item); return w ? w.price : item.paid; };
  const owned = () => St.data.cellar.filter(i => i.qty > 0);
  const locOf = id => D.LOCATIONS.find(l => l.id === id) || D.LOCATIONS[2];
  function totals() {
    let value = 0, cost = 0, bottles = 0;
    for (const i of owned()) { value += unitValue(i) * i.qty; cost += i.paid * i.qty; bottles += i.qty; }
    return { value, cost, bottles, gain: value - cost, gainPct: cost ? value / cost - 1 : 0 };
  }
  function portfolioSeries(items, fromT) {
    const out = [];
    for (let t = fromT; t <= D.NOW; t++) {
      let v = 0, any = false;
      for (const i of items) { if (!i.wine) continue; const p = D.priceAt(i.wine, t); if (p != null) { v += p * i.qty; any = true; } }
      if (any) out.push({ t, v });
    }
    return out;
  }
  function projection(items) {
    const rows = [];
    for (let q = 0; q <= 40; q++) {
      const y = q / 4; let low = 0, base = 0, high = 0;
      for (const i of items) {
        const w = wineOf(i), v = unitValue(i) * i.qty;
        const r = w || { low: 0, base: 0.03, high: 0.06 };
        low += v * Math.pow(1 + r.low, y); base += v * Math.pow(1 + r.base, y); high += v * Math.pow(1 + r.high, y);
      }
      rows.push({ t: D.NOW + q * 3, low, base, high });
    }
    return rows;
  }

  /* ---------- Shell ---------- */
  const root = $('#app');
  let cleanup = [];
  function shell({ title, back, tabs = true, right = '', brand = false }, body) {
    const u = St.user;
    const initials = u ? u.name.split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase() : '';
    const left = back ? `<a class="ib" href="#${esc(back)}" aria-label="Back">${I.back}</a>` : '';
    const ttl = brand ? `<div class="ttl"><span class="brand">${I.logo}Vino Value</span></div>` : `<div class="ttl">${esc(title || '')}</div>`;
    const prof = u && !right && tabs ? `<a href="#profile" class="ib" aria-label="Your profile"><span class="avatar">${esc(initials)}</span></a>` : right;
    const r = route().name;
    const tab = (h, n, icon) => `<a href="#${h}" class="${r === h ? 'on' : ''}" ${r === h ? 'aria-current="page"' : ''}>${icon}<span>${n}</span></a>`;
    root.innerHTML = `<div class="app">
      <header class="top">${left}${ttl}${prof}</header>
      <main id="main" class="${tabs ? '' : 'no-tabs'}">${body}</main>
      ${tabs ? `<nav class="tabbar" aria-label="Main">${tab('home', 'Home', I.home)}${tab('search', 'Search', I.search)}${tab('cellar', 'Cellar', I.cellar)}${tab('portfolio', 'Portfolio', I.portfolio)}${tab('community', 'Community', I.community)}</nav>` : ''}
    </div>`;
  }

  function toast(msg) {
    $$('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.append(t); setTimeout(() => t.remove(), 2600);
  }

  let sheetReturn = null;
  function sheet(html, bind) {
    closeSheet();
    sheetReturn = document.activeElement;
    const s = document.createElement('div'); s.className = 'scrim'; s.id = 'sheet';
    s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><div class="grab"></div>${html}</div>`;
    s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) closeSheet(); });
    document.body.append(s);
    document.body.style.overflow = 'hidden';
    $('.sheet', s).focus();
    bind && bind($('.sheet', s));
  }
  function closeSheet() {
    const s = $('#sheet'); if (!s) return;
    s.remove(); document.body.style.overflow = '';
    if (sheetReturn && document.contains(sheetReturn)) sheetReturn.focus();
  }
  function confirmSheet(title, text, ok, fn, danger) {
    sheet(`<h2>${esc(title)}</h2><p class="muted" style="margin-bottom:18px">${esc(text)}</p>
      <div class="form"><button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(ok)}</button><button class="btn ghost" data-close>Cancel</button></div>`,
    sh => $('[data-ok]', sh).onclick = () => { closeSheet(); fn(); });
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  /* ---------- Router ---------- */
  function route() {
    let h = location.hash.replace(/^#/, '');
    try { h = decodeURIComponent(h); } catch (e) { /* keep raw hash */ }
    const m = h.match(/^(wine|bottle|sell|group|post|blog|learn|cellar-add)-(.+)$/);
    return m ? { name: m[1], id: m[2] } : { name: h || 'home' };
  }
  function go(h) { if (location.hash === '#' + h) render(); else location.hash = h; }

  const PUBLIC = new Set(['welcome', 'login', 'signup']);
  function render() {
    closeSheet();
    cleanup.forEach(f => f()); cleanup = [];
    const r = route();
    if (!St.user && !PUBLIC.has(r.name)) { if (r.name !== 'welcome') return go('welcome'); }
    if (St.user && PUBLIC.has(r.name)) return go('home');
    if (St.user && !St.user.onboarded && r.name !== 'onboarding') return go('onboarding');
    const V = VIEWS[r.name] || VIEWS.notfound;
    V(r.id);
    const main = $('#main');
    if (!render.keepScroll) window.scrollTo(0, 0);
    render.keepScroll = false;
    document.title = (document.querySelector('.top .ttl')?.textContent?.trim() || 'Vino Value') + (r.name === 'home' ? '' : ' · Vino Value');
    if (main) main.setAttribute('tabindex', '-1');
  }
  window.addEventListener('hashchange', render);
  window.addEventListener('scroll', () => { const t = $('.top'); t && t.classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });

  const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  const disclaimer = `<p class="disc">Prototype with illustrative sample data as of ${D.AS_OF}. Prices, histories and projections are invented estimates, not real market data, and not financial advice. Wine is not a regulated investment: values can fall, and selling takes time and costs money.</p>`;

  /* ======================================================================
     VIEWS
     ====================================================================== */
  const VIEWS = {};

  /* ---------- Welcome / auth ---------- */
  function resetUI() {
    Object.assign(UI.search, { q: '', region: 'All', grape: 'All', vint: 'All', type: 'All', sort: 'score', period: 60 });
    Object.assign(UI, { wineRange: '10Y', from: null, to: null, homeRange: 50, pfRange: '20Y', pfShow: 'all', commTab: 'feed', cellarLoc: 'all', ob: 0, obAnswers: null, dsel: {}, dspeed: null, deliverPre: null, typing: {} });
  }
  async function startDemo() {
    try { resetUI(); await St.demo(); toast('Welcome! You are using the demo account.'); go('home'); }
    catch (e) { toast('The demo account could not be opened on this device.'); }
  }
  VIEWS.welcome = () => {
    const art = `<svg viewBox="0 0 400 230" role="img" aria-label="Wine bottles in front of a rising price line">
      <defs><linearGradient id="gl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <path d="M0 190 C60 182 80 150 120 156 S190 120 220 128 S290 70 330 76 S380 40 400 30 L400 230 L0 230Z" fill="url(#gl)"/>
      <path d="M0 190 C60 182 80 150 120 156 S190 120 220 128 S290 70 330 76 S380 40 400 30" fill="none" stroke="#e9b85f" stroke-width="3"/>
      <g fill="#2a0d17"><path d="M92 80h16v34c0 6 14 12 14 30v76H78v-76c0-18 14-24 14-30z"/><path d="M152 60h16v40c0 6 16 14 16 34v86h-48v-86c0-20 16-28 16-34z"/><path d="M216 92h14v28c0 6 12 12 12 26v74h-38v-74c0-14 12-20 12-26z"/></g>
      <g fill="#fff" opacity=".18"><rect x="84" y="160" width="32" height="34" rx="3"/><rect x="142" y="150" width="36" height="40" rx="3"/><rect x="209" y="168" width="28" height="30" rx="3"/></g>
      <rect x="20" y="220" width="360" height="10" rx="5" fill="#2a0d17" opacity=".4"/></svg>`;
    root.innerHTML = `<div class="app"><div class="welcome">
      <span class="brand">${I.logo}Vino Value</span>
      <h1>Fine wine, understood as an asset.</h1>
      <p>Research investment-grade wines, see 50 years of price history, keep your cellar in one place and see what it could be worth in ten years.</p>
      <div class="art">${art}</div>
      <div class="form">
        <a class="btn" href="#signup">Create your account</a>
        <div class="row2"><a class="btn ghost" href="#login">Log in</a><button class="btn ghost" id="demo">Try the demo</button></div>
        <p class="fine">Prototype. All prices and projections are illustrative estimates.</p>
      </div></div></div>`;
    $('#demo').onclick = () => startDemo();
  };

  function authForm(kind) {
    const isUp = kind === 'signup';
    shell({ title: isUp ? 'Create account' : 'Log in', back: 'welcome', tabs: false }, `
      <div class="auth form">
        <h1>${isUp ? 'Start your wine portfolio' : 'Welcome back'}</h1>
        <p class="lead">${isUp ? 'It takes a minute. Your account lives in this browser only: this is a prototype without a server.' : 'Log in with the email and password you used on this device.'}</p>
        <form id="f" class="form" novalidate>
          ${isUp ? `<label class="field">Your name<input type="text" name="name" autocomplete="name" required maxlength="60"></label>` : ''}
          <label class="field">Email<input type="email" name="email" autocomplete="email" required inputmode="email" autocapitalize="off"></label>
          <label class="field">Password ${isUp ? '<small>At least 8 characters</small>' : ''}<input type="password" name="password" autocomplete="${isUp ? 'new-password' : 'current-password'}" required minlength="${isUp ? 8 : 1}"></label>
          ${isUp ? `<label class="check"><input type="checkbox" name="ack" required><span>I understand that prices and projections in Vino Value are indicative estimates, not financial advice, and that wine can lose value.</span></label>` : ''}
          <p class="err" id="err" role="alert" hidden></p>
          <button class="btn" type="submit">${isUp ? 'Create account' : 'Log in'}</button>
        </form>
        <p class="muted small" style="text-align:center">${isUp ? 'Already have an account? <a href="#login">Log in</a>' : 'New here? <a href="#signup">Create an account</a>'} · <button class="link" id="demo2" style="display:inline;min-height:0">Try the demo</button></p>
      </div>`);
    $('#demo2').onclick = () => startDemo();
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, err = $('#err');
      const v = Object.fromEntries(new FormData(f));
      const fail = m => { err.textContent = m; err.hidden = false; };
      if (isUp && !String(v.name || '').trim()) return fail('Please enter your name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v.email || '').trim())) return fail('Please enter a valid email address.');
      if (isUp && String(v.password || '').length < 8) return fail('Your password needs at least 8 characters.');
      if (!isUp && !v.password) return fail('Please enter your password.');
      if (isUp && !v.ack) return fail('Please confirm that you understand the estimates are indicative.');
      try {
        resetUI();
        if (isUp) { await St.signUp(v); go('onboarding'); }
        else { await St.logIn(v.email, v.password); toast('Welcome back, ' + St.user.name.split(' ')[0] + '.'); go('home'); }
      } catch (ex) { fail(ex.message); }
    };
  }
  VIEWS.signup = () => authForm('signup');
  VIEWS.login = () => authForm('login');

  const QUESTIONS = [
    { k: 'budget', q: 'How much would you like to put into wine?', sub: 'You can start smaller and add later.', o: ['Under €2,000', '€2,000–5,000', '€5,000–10,000', 'Over €10,000'] },
    { k: 'horizon', q: 'How long can you leave it untouched?', sub: 'Fine wine usually needs 5+ years to pay off after storage and selling costs.', o: ['Under 3 years', '3–5 years', '5–10 years', '10+ years'] },
    { k: 'goal', q: 'What matters most to you?', o: ['Financial return', 'Return, and drink a few bottles', 'A cellar I enjoy that holds value'] },
    { k: 'storage', q: 'Where should your wine live?', sub: 'Bonded storage keeps wine insured, in perfect condition and in your name, with duty and VAT suspended until you take it out.', o: ['Bonded warehouse, in my name', 'At home', 'Not sure yet'] },
    { k: 'exp', q: 'How well do you know fine wine?', o: ['Beginner', 'I know what I like', 'Collector'] }
  ];
  VIEWS.onboarding = () => {
    if (!UI.obAnswers) UI.obAnswers = { ...St.user.profile, sample: 1 };
    const n = QUESTIONS.length + 1, i = Math.min(UI.ob, n - 1), A = UI.obAnswers;
    const last = i === n - 1;
    const q = last ? { k: 'sample', q: 'Start with a sample cellar?', sub: 'We can load six example wines so you can try every feature right away. You can remove them later in your profile.', o: ['Start empty', 'Load the sample cellar'] } : QUESTIONS[i];
    shell({ title: 'Your investor profile', tabs: false, right: `<span style="width:44px"></span>`, back: i > 0 ? 'onboarding' : '' }, `
      <div class="form">
        <div class="prog" aria-label="Step ${i + 1} of ${n}">${Array.from({ length: n }, (_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>
        <h1 style="font-size:30px">${esc(q.q)}</h1>
        ${q.sub ? `<p class="lead">${esc(q.sub)}</p>` : ''}
        <div class="form" role="radiogroup">${q.o.map((o, j) => `<button class="opt ${A[q.k] === j ? 'on' : ''}" role="radio" aria-checked="${A[q.k] === j}" data-j="${j}"><span class="dot"></span><b>${esc(o)}</b></button>`).join('')}</div>
        <button class="btn" id="next">${last ? 'Finish' : 'Continue'}</button>
      </div>`);
    const back = $('.top a.ib'); if (back) back.onclick = e => { e.preventDefault(); UI.ob = Math.max(0, i - 1); render(); };
    $$('.opt').forEach(b => b.onclick = () => { A[q.k] = +b.dataset.j; render.keepScroll = true; render(); });
    $('#next').onclick = () => {
      if (!last) { UI.ob = i + 1; return render(); }
      const { sample, ...prof } = A;
      St.user.profile = prof; St.user.onboarded = true; St.saveUser();
      if (sample) St.loadSample();
      UI.ob = 0; UI.obAnswers = null;
      toast(sample ? 'Your profile is set and the sample cellar is loaded.' : 'Your profile is set.');
      go('home');
    };
  };

  /* ---------- Home ---------- */
  VIEWS.home = () => {
    const T = totals(), first = St.user.name.split(' ')[0];
    const idx = D.marketIndex();
    const months = UI.homeRange * 12;
    const ser = idx.slice(Math.max(0, idx.length - 1 - months));
    const ch = ser[ser.length - 1].v / ser[0].v - 1;
    const yrs = (ser.length - 1) / 12;
    const peakT = D.monthOfYear(2022) + 6, peak = idx[peakT].v, nowV = idx[idx.length - 1].v;
    const regions = D.REGIONS.map(r => ({ r, c: D.regionChange(r, 120) })).filter(x => x.c != null).sort((a, b) => b.c - a.c);
    const maxC = Math.max(...regions.map(x => Math.abs(x.c)));
    const watch = St.data.watch.map(id => D.BY_ID[id]).filter(Boolean);
    shell({ brand: true }, `
      <p class="muted" style="margin-top:6px">${greet()}, ${esc(first)}</p>
      ${T.bottles ? `<a class="hero" href="#portfolio" style="text-decoration:none;margin-top:10px">
          <span class="k">Your wine portfolio · estimated value</span>
          <span class="big">${eur(T.value)}</span>
          <span class="chg">${sEur(T.gain)} (${pct(T.gainPct)}) since purchase</span>
          <span class="k">${plural(T.bottles, 'bottle')} · view portfolio →</span></a>`
        : `<div class="hero" style="margin-top:10px"><span class="k">Your wine portfolio</span><span class="big" style="font-size:28px">Start your cellar</span>
          <p style="opacity:.9">Add wines you own, or explore investment-grade wines to buy.</p>
          <div class="row2" style="margin-top:8px"><a class="btn sm" href="#cellar-add-new">Add a wine</a><a class="btn sm" href="#search">Explore</a></div></div>`}

      <section class="sec">
        <h2>Investing in fine wine</h2>
        <p class="lead">Top wines are made in fixed quantities and become scarcer as they are drunk. Over decades, that has pushed prices up, with real booms and busts on the way.</p>
        <div class="card">
          <div class="sec-h"><div><b>Fine Wine Index</b><div class="muted small">Illustrative, 2016 = 100</div></div><span class="${cls(ch)} num" style="font-weight:700">${pct(ch, 0)}</span></div>
          <div class="seg" style="margin:10px 0" role="tablist" aria-label="Index period">${[5, 10, 20, 50].map(y => `<button role="tab" aria-selected="${UI.homeRange === y}" class="${UI.homeRange === y ? 'on' : ''}" data-hr="${y}">${y}Y</button>`).join('')}</div>
          <div id="idxchart" class="fig"></div>
          <p class="small muted">${pct(cagr(ser[0].v, ser[ser.length - 1].v, yrs))} a year on average over ${Math.round(yrs)} years. Drag across the chart to read values.</p>
        </div>
        <div class="tiles">
          <div class="tile"><b class="${cls(nowV / peak - 1)}">${pct(nowV / peak - 1, 0)}</b><span>Index since the 2022 peak</span></div>
          <div class="tile"><b>5–10 yrs</b><span>Typical holding period</span></div>
          <div class="tile"><b>~€20</b><span>Storage per case, per year</span></div>
          <div class="tile"><b>~10%</b><span>Cost to sell, via broker</span></div>
        </div>
      </section>

      <section class="sec">
        <h2>How it works</h2>
        <div class="steps">
          <div class="step"><span class="n">1</span><div><b>Research</b><p>Search investment-grade wines and compare price history by region, grape and vintage.</p></div></div>
          <div class="step"><span class="n">2</span><div><b>Buy through a partner</b><p>Send a buy request. A partner merchant confirms the price and provenance.</p></div></div>
          <div class="step"><span class="n">3</span><div><b>Store safely</b><p>Keep it in a bonded warehouse in your name, or at home. Ask for delivery any time.</p></div></div>
          <div class="step"><span class="n">4</span><div><b>Track and sell</b><p>Follow estimated value and a 10-year range. Sell through a broker when you are ready.</p></div></div>
        </div>
      </section>

      <section class="sec">
        <div class="sec-h"><h2>Regions over 10 years</h2><a class="link" href="#search">Search</a></div>
        <div class="bars">${regions.map(x => `<a class="bar" href="#search" data-region="${esc(x.r)}"><span>${esc(x.r)}</span><span class="track"><span class="fill ${x.c < 0 ? 'neg' : ''}" style="width:${(Math.abs(x.c) / maxC * 100).toFixed(1)}%"></span></span><span class="v ${cls(x.c)}">${pct(x.c, 0)}</span></a>`).join('')}</div>
        <p class="small muted">Average change of the sample wines in each region, Dec 2016 to ${D.AS_OF}.</p>
      </section>

      ${watch.length ? `<section class="sec"><div class="sec-h"><h2>Your watchlist</h2></div><div class="list">${watch.map(wineRow).join('')}</div></section>` : ''}

      <section class="sec">
        <h2>Learn the basics</h2>
        <div class="cards-x">${D.LEARN.map(l => `<a class="learn" href="#learn-${l.id}"><span class="muted small">${l.mins} min read</span><b>${esc(l.title)}</b><span class="muted small">${esc(l.body[0].slice(0, 80))}…</span></a>`).join('')}</div>
      </section>
      ${disclaimer}`);
    cleanup.push(C.line($('#idxchart'), { series: ser, fmt: v => v.toFixed(0), tickFmt: v => String(Math.round(v)), label: 'Fine Wine Index over ' + UI.homeRange + ' years' }).destroy);
    $$('[data-hr]').forEach(b => b.onclick = () => { UI.homeRange = +b.dataset.hr; render.keepScroll = true; render(); });
    $$('[data-region]').forEach(a => a.onclick = () => { Object.assign(UI.search, { region: a.dataset.region, grape: 'All', vint: 'All', type: 'All', q: '' }); });
  };

  VIEWS.learn = id => {
    const l = D.LEARN.find(x => x.id === id); if (!l) return VIEWS.notfound();
    shell({ title: 'Learn', back: 'home' }, `<article class="post"><p class="muted small" style="margin:8px 0 6px">${l.mins} min read</p><h1 style="margin-bottom:18px">${esc(l.title)}</h1>${l.body.map(p => `<p>${esc(p)}</p>`).join('')}</article>
      <a class="btn soft" href="#search">Explore investment-grade wines</a>${disclaimer}`);
  };

  /* ---------- Search ---------- */
  const PERIODS = [[12, '1Y'], [60, '5Y'], [120, '10Y'], [240, '20Y']];
  const VINTS = [['All', 'Vintage'], ['pre1980', 'Before 1980'], ['1980', '1980s'], ['1990', '1990s'], ['2000', '2000s'], ['2010', '2010s'], ['2020', '2020s']];
  function wineRow(w) {
    const p = UI.search.period, c = D.change(w.id, p), s = D.series(w.id);
    return `<a class="item" href="#wine-${w.id}">${thumb(w.id, w.type)}
      <div class="main"><div class="nm">${esc(w.name)} ${w.vintage}</div><div class="sub">${esc(w.producer === w.name ? w.appellation : w.producer)} · ${esc(w.region)}</div></div>
      ${C.spark(s.slice(-Math.min(s.length, p + 1)), 56, 24)}
      <div class="rt"><b>${eur(w.price)}</b><small class="${cls(c)}">${c == null ? 'n/a' : pct(c, 0)}</small></div></a>`;
  }
  function filterWines() {
    const f = UI.search, q = f.q.trim().toLowerCase();
    let ws = D.WINES.filter(w =>
      (f.region === 'All' || w.region === f.region) && (f.grape === 'All' || w.grape === f.grape) && (f.type === 'All' || w.type === f.type) &&
      (f.vint === 'All' || (f.vint === 'pre1980' ? w.vintage < 1980 : Math.floor(w.vintage / 10) * 10 === +f.vint)) &&
      (!q || [w.name, w.producer, w.region, w.appellation, w.grape, w.country, String(w.vintage)].join(' ').toLowerCase().includes(q)));
    const ch = w => D.change(w.id, f.period) ?? -9;
    const sorters = { score: (a, b) => b.score - a.score || b.price - a.price, change: (a, b) => ch(b) - ch(a), priceHi: (a, b) => b.price - a.price, priceLo: (a, b) => a.price - b.price, vintage: (a, b) => a.vintage - b.vintage };
    return ws.sort(sorters[f.sort] || sorters.score);
  }
  VIEWS.search = () => {
    const f = UI.search;
    const opt = (list, cur, all) => [`<option value="All">${all}</option>`].concat(list.map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`)).join('');
    shell({ title: 'Search wines' }, `
      <div class="form" style="gap:10px;margin-top:4px">
        <div class="searchbox">${I.search}<input type="search" id="q" placeholder="Wine, producer, region…" value="${esc(f.q)}" aria-label="Search wines" enterkeyhint="search"></div>
        <div class="filters">
          <select id="fr" aria-label="Region">${opt(D.REGIONS, f.region, 'All regions')}</select>
          <select id="fg" aria-label="Grape">${opt(D.GRAPES, f.grape, 'All grapes')}</select>
          <select id="fv" aria-label="Vintage">${VINTS.map(([v, l]) => `<option value="${v}" ${f.vint === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        <div class="chips" role="group" aria-label="Wine type">${['All'].concat(D.TYPES).map(t => `<button class="chip ${f.type === t ? 'on' : ''}" aria-pressed="${f.type === t}" data-type="${t}">${t === 'All' ? 'All types' : t}</button>`).join('')}</div>
        <div style="display:flex;gap:8px;align-items:center">
          <div class="seg" style="flex:1" role="group" aria-label="Price change period">${PERIODS.map(([m, l]) => `<button class="${f.period === m ? 'on' : ''}" aria-pressed="${f.period === m}" data-per="${m}">${l}</button>`).join('')}</div>
          <select id="fs" aria-label="Sort by" style="width:auto;min-height:44px;font-size:15px">
            ${[['score', 'Top rated'], ['change', 'Best change'], ['priceHi', 'Price: high'], ['priceLo', 'Price: low'], ['vintage', 'Oldest']].map(([v, l]) => `<option value="${v}" ${f.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
      </div>
      <div id="res"></div>
      ${disclaimer}`);
    const draw = () => {
      const ws = filterWines(), per = PERIODS.find(p => p[0] === f.period)[1];
      $('#res').innerHTML = ws.length ? `<p class="small muted" style="margin:14px 0 2px" aria-live="polite">${plural(ws.length, 'wine')} · price per bottle · change over ${per}</p><div class="list">${ws.map(wineRow).join('')}</div>`
        : `<div class="empty">${I.search}<h3>No wines match</h3><p>Try fewer filters or another search word.</p><button class="btn sm soft" id="reset">Clear filters</button></div>`;
      const r = $('#reset'); if (r) r.onclick = () => { Object.assign(f, { q: '', region: 'All', grape: 'All', vint: 'All', type: 'All' }); render.keepScroll = true; render(); };
    };
    draw();
    $('#q').oninput = e => { f.q = e.target.value; draw(); };
    $('#q').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
    $('#fr').onchange = e => { f.region = e.target.value; draw(); };
    $('#fg').onchange = e => { f.grape = e.target.value; draw(); };
    $('#fv').onchange = e => { f.vint = e.target.value; draw(); };
    $('#fs').onchange = e => { f.sort = e.target.value; draw(); };
    $$('[data-type]').forEach(b => b.onclick = () => { f.type = b.dataset.type; $$('[data-type]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); draw(); });
    $$('[data-per]').forEach(b => b.onclick = () => { f.period = +b.dataset.per; $$('[data-per]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); draw(); });
  };

  /* ---------- Wine detail ---------- */
  const RANGES = [['1Y', 12], ['5Y', 60], ['10Y', 120], ['20Y', 240], ['50Y', 600], ['Max', 9999], ['Custom', 0]];
  VIEWS.wine = id => {
    const w = D.BY_ID[id]; if (!w) return VIEWS.notfound();
    const s = D.series(id), firstY = D.yearOf(s[0].t);
    let sub;
    if (UI.wineRange === 'Custom') {
      let a = UI.from ?? Math.max(firstY, 2016), b = UI.to ?? 2026;
      a = Math.max(firstY, Math.min(a, 2025)); b = Math.max(a + 1, Math.min(b, 2026));
      UI.from = a; UI.to = b;
      const t0 = Math.max(s[0].t, D.monthOfYear(a)), t1 = b === 2026 ? D.NOW : D.monthOfYear(b) + 11;
      sub = s.filter(p => p.t >= t0 && p.t <= t1);
    } else {
      const m = RANGES.find(r => r[0] === UI.wineRange)[1];
      sub = s.slice(Math.max(0, s.length - 1 - m));
    }
    const a = sub[0], b = sub[sub.length - 1], yrs = (b.t - a.t) / 12;
    const ch = b.v / a.v - 1, hi = Math.max(...sub.map(p => p.v)), lo = Math.min(...sub.map(p => p.v));
    const watching = St.data.watch.includes(id);
    const mine = owned().filter(i => i.wine === id);
    const in10 = r => w.price * Math.pow(1 + r, 10);
    const years = []; for (let y = firstY; y <= 2026; y++) years.push(y);
    shell({ title: w.name + ' ' + w.vintage, back: 'search', right: `<button class="ib" id="watch" aria-pressed="${watching}" aria-label="${watching ? 'Remove from watchlist' : 'Add to watchlist'}" style="color:var(--gold)">${I.star(watching)}</button>` }, `
      ${PH[w.id] ? `<figure class="winephoto"><img src="${esc(PH[w.id].src)}" alt="Bottle of ${esc(w.name)}" decoding="async"><figcaption>${PH[w.id].shows ? `Shown: ${esc(PH[w.id].shows)}, from the same producer. ` : PH[w.id].vintage && PH[w.id].vintage !== w.vintage ? `Shown: ${esc(PH[w.id].vintage)} vintage. ` : !PH[w.id].vintage ? 'Vintage shown may differ. ' : ''}${credit(PH[w.id])} · <a href="#credits">Credits</a></figcaption></figure>` : ''}
      <div style="display:flex;gap:14px;align-items:flex-start;margin-top:6px">${PH[w.id] ? '' : bottleIcon(w.type)}
        <div><h1 style="font-size:30px">${esc(w.name)} <span class="num">${w.vintage}</span></h1>
        <p class="muted" style="margin-top:4px">${esc(w.producer)} · ${esc(w.appellation)}, ${esc(w.region)}</p></div></div>
      <div class="pills" style="margin-top:12px"><span class="pill">${esc(w.type)}</span><span class="pill grey">${esc(w.grape)}</span><span class="pill gold">${w.score} pts</span><span class="pill grey">${esc(w.liquidity)} liquidity</span></div>
      ${mine.length ? `<a class="card" href="#bottle-${mine[0].id}" style="display:block;margin-top:14px;text-decoration:none;color:inherit;background:var(--claret-soft);border-color:transparent"><b>In your cellar:</b> ${plural(mine.reduce((s, i) => s + i.qty, 0), 'bottle')} · ${esc(locOf(mine[0].loc).short)} →</a>` : ''}
      <section class="sec" style="margin-top:20px">
        <div><span class="muted small">Estimated price per bottle</span>
          <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="num" style="font-family:var(--display);font-size:40px;font-weight:600;line-height:1.1">${eur(w.price)}</span>
          <span class="${cls(ch)} num" style="font-weight:700">${pct(ch)} <span class="muted" style="font-weight:400">${esc(D.monthLabel(a.t))} – ${esc(D.monthLabel(b.t))}</span></span></div></div>
        <div class="seg" role="group" aria-label="Time period">${RANGES.filter(r => r[1] === 0 || r[1] === 9999 || r[1] < s.length + 12).map(r => `<button class="${UI.wineRange === r[0] ? 'on' : ''}" aria-pressed="${UI.wineRange === r[0]}" data-rg="${r[0]}">${r[0]}</button>`).join('')}</div>
        ${UI.wineRange === 'Custom' ? `<div class="row2"><label class="field">From<select id="from">${years.slice(0, -1).map(y => `<option ${y === UI.from ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
          <label class="field">To<select id="to">${years.filter(y => y > UI.from).map(y => `<option ${y === UI.to ? 'selected' : ''}>${y}</option>`).join('')}</select></label></div>` : ''}
        <div id="wchart" class="fig tall"></div>
        <div class="tiles">
          <div class="tile"><b class="${cls(cagr(a.v, b.v, yrs))}">${yrs >= 1 ? pct(cagr(a.v, b.v, yrs)) : '–'}</b><span>Per year in this period</span></div>
          <div class="tile"><b>${eur(lo)} – ${eur(hi)}</b><span>Low and high in this period</span></div>
        </div>
      </section>
      <section class="sec">
        <h2>Ten-year outlook</h2>
        <p class="muted">An indicative range for one bottle, based on this wine's history, region and liquidity. Not a forecast or a promise.</p>
        <div class="facts">
          <div>Cautious (${pct(w.low)}/yr)<b>${eur(in10(w.low))}</b></div>
          <div>Central (${pct(w.base)}/yr)<b>${eur(in10(w.base))}</b></div>
          <div>Optimistic (${pct(w.high)}/yr)<b>${eur(in10(w.high))}</b></div>
          <div>After ~10% selling cost<b>${eur(in10(w.base) * 0.9)}</b></div>
        </div>
      </section>
      <section class="sec">
        <h2>About this wine</h2>
        <div class="facts">
          <div>Drinking window<b>${esc(w.drink)}</b></div><div>Critic score<b>${w.score} / 100</b></div>
          <div>Grape<b>${esc(w.grape)}</b></div><div>Country<b>${esc(w.country)}</b></div>
          <div>Price history from<b>${esc(D.monthLabel(s[0].t))}</b></div><div>Liquidity<b>${esc(w.liquidity)}</b></div>
        </div>
      </section>
      <div class="form" style="margin-top:24px">
        <button class="btn" id="buy">Request to buy</button>
        <a class="btn ghost" href="#cellar-add-${w.id}">I already own this: add to cellar</a>
      </div>
      ${disclaimer}`);
    cleanup.push(C.line($('#wchart'), { series: sub, label: `${w.name} ${w.vintage} price per bottle` }).destroy);
    $$('[data-rg]').forEach(x => x.onclick = () => { UI.wineRange = x.dataset.rg; render.keepScroll = true; render(); });
    const fr = $('#from'), to = $('#to');
    if (fr) fr.onchange = () => { UI.from = +fr.value; if (UI.to <= UI.from) UI.to = Math.min(2026, UI.from + 1); render.keepScroll = true; render(); };
    if (to) to.onchange = () => { UI.to = +to.value; render.keepScroll = true; render(); };
    $('#watch').onclick = () => {
      const on = St.data.watch.includes(id);
      St.data.watch = on ? St.data.watch.filter(x => x !== id) : St.data.watch.concat(id); St.save();
      toast(on ? 'Removed from your watchlist.' : 'Added to your watchlist. You will find it on Home.');
      render.keepScroll = true; render();
    };
    $('#buy').onclick = () => buySheet(w);
  };

  function buySheet(w) {
    let qty = w.price > 1000 ? 1 : w.price > 300 ? 3 : 6, loc = St.user.profile.storage === 1 ? 'home' : 'bond';
    const draw = sh => {
      const sub = w.price * qty, del = loc === 'home' ? 25 + 2 * qty : 0, store = loc === 'bond' ? Math.ceil(qty / 12) * 20 : 0;
      sh.innerHTML = `<div class="grab"></div><h2>Request to buy</h2><p class="muted">${esc(w.name)} ${w.vintage}</p>
        <div class="sec" style="margin-top:16px"><div class="sec-h"><b>Bottles</b>
          <div class="stepper"><button data-q="-1" aria-label="Fewer bottles" ${qty <= 1 ? 'disabled' : ''}>−</button><output aria-live="polite">${qty}</output><button data-q="1" aria-label="More bottles" ${qty >= 24 ? 'disabled' : ''}>+</button></div></div>
          <b>Where should it be stored?</b>
          ${[['bond', 'Partner bonded warehouse', 'Insured, duty and VAT suspended. About €20 per case per year.'], ['home', 'Deliver to my home', 'Duty and VAT paid on delivery. Usually harder to resell.']].map(([v, t, d]) => `<button class="opt ${loc === v ? 'on' : ''}" data-loc="${v}" role="radio" aria-checked="${loc === v}"><span class="dot"></span><span><b>${t}</b><span>${d}</span></span></button>`).join('')}
        </div>
        <div class="card" style="margin-top:16px">
          <div class="sum"><span>${qty} × ${eur(w.price)} (indicative)</span><span>${eur(sub)}</span></div>
          ${loc === 'bond' ? `<div class="sum"><span>Storage, first year</span><span>${eur(store)}</span></div>` : `<div class="sum"><span>Delivery</span><span>${eur(del)}</span></div>`}
          <div class="sum total"><span>Estimated total</span><span>${eur(sub + store + del)}</span></div>
        </div>
        <p class="small muted" style="margin:12px 0">This sends a request to a partner merchant (simulated in this prototype). They confirm price and provenance before anything is charged.</p>
        <div class="form"><button class="btn" id="go">Send buy request</button><button class="btn ghost" data-close>Cancel</button></div>`;
      $$('[data-q]', sh).forEach(b => b.onclick = () => { qty = Math.max(1, Math.min(24, qty + +b.dataset.q)); draw(sh); });
      $$('[data-loc]', sh).forEach(b => b.onclick = () => { loc = b.dataset.loc; draw(sh); });
      $('#go', sh).onclick = () => {
        const item = { id: St.uid(), wine: w.id, qty, paid: w.price, boughtT: D.NOW, loc, bin: loc === 'bond' ? 'Arriving' : '', rating: 0, note: 'Bought via Vino Value concierge (simulated).', listed: 0 };
        St.data.cellar.unshift(item); St.save(); closeSheet();
        toast('Request confirmed by the partner merchant (simulated). The wine is now in your cellar.');
        go('bottle-' + item.id);
      };
    };
    sheet('', draw);
  }

  /* ---------- Cellar ---------- */
  VIEWS.cellar = () => {
    const items = owned(), T = totals();
    const counts = Object.fromEntries(D.LOCATIONS.map(l => [l.id, items.filter(i => i.loc === l.id).reduce((s, i) => s + i.qty, 0)]));
    const L = UI.cellarLoc;
    const shown = items.filter(i => L === 'all' || i.loc === L);
    const active = St.data.deliveries.filter(d => d.stage < 4).length;
    const group = D.LOCATIONS.filter(l => L === 'all' || l.id === L).map(l => {
      const its = shown.filter(i => i.loc === l.id); if (!its.length) return '';
      return `<section class="sec" style="gap:2px"><div class="sec-h"><h3>${esc(l.name)}</h3><span class="muted small">${plural(counts[l.id], 'bottle')}</span></div>
        <p class="small muted">${esc(l.desc)}</p>
        <div class="list">${its.map(i => `<a class="item" href="#bottle-${i.id}">${thumb(i.wine, itemType(i))}
          <div class="main"><div class="nm">${esc(itemName(i))} ${esc(itemVint(i))}</div><div class="sub">${plural(i.qty, 'bottle')}${i.bin ? ' · ' + esc(i.bin) : ''}${i.listed ? ' · ' + i.listed + ' listed for sale' : ''}</div>
          ${i.rating ? `<div class="stars" aria-label="${i.rating} of 5 stars" style="color:var(--gold);gap:0">${'★'.repeat(i.rating)}</div>` : ''}</div>
          <div class="rt"><b>${eur(unitValue(i) * i.qty)}</b><small class="muted">${eur(unitValue(i))}/btl</small></div></a>`).join('')}</div></section>`;
    }).join('');
    shell({ title: 'My cellar' }, `
      <div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:6px">
        <div class="tile"><b>${T.bottles}</b><span>Bottles</span></div>
        <div class="tile"><b>${new Set(items.map(i => i.wine || i.id)).size}</b><span>Wines</span></div>
        <div class="tile"><b>${C.compactEur(T.value)}</b><span>Est. value</span></div>
      </div>
      <div class="row2" style="margin-top:12px"><a class="btn" href="#cellar-add-new">${I.plus}Add wine</a><a class="btn ghost" href="#delivery">${I.truck}Delivery</a></div>
      ${St.data.deliveries.length ? `<a class="card" href="#deliveries" style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;text-decoration:none;color:inherit"><span><b>Your deliveries</b><br><span class="muted small">${active ? plural(active, 'delivery') + ' in progress' : 'All delivered'}</span></span><span class="link">View</span></a>` : ''}
      <div class="chips" style="margin-top:16px" role="group" aria-label="Storage location">
        <button class="chip ${L === 'all' ? 'on' : ''}" aria-pressed="${L === 'all'}" data-loc="all">All (${T.bottles})</button>
        ${D.LOCATIONS.map(l => `<button class="chip ${L === l.id ? 'on' : ''}" aria-pressed="${L === l.id}" data-loc="${l.id}">${esc(l.short)} (${counts[l.id]})</button>`).join('')}
      </div>
      ${items.length ? (group || `<div class="empty"><h3>Nothing stored here</h3><p>Pick another location.</p></div>`) : `<div class="empty">${I.cellar}<h3>Your cellar is empty</h3><p>Add the wines you already own to see where they are and what they are worth.</p><a class="btn sm" href="#cellar-add-new">Add your first wine</a></div>`}
      ${disclaimer}`);
    $$('[data-loc]').forEach(b => b.onclick = () => { UI.cellarLoc = b.dataset.loc; render.keepScroll = true; render(); });
  };

  VIEWS['cellar-add'] = id => {
    if (id === 'new') {
      shell({ title: 'Add a wine', back: 'cellar', tabs: false }, `
        <h1 style="font-size:30px;margin-top:6px">Which wine do you own?</h1>
        <p class="lead" style="margin:6px 0 14px">Find it in our catalogue to get price history, or add any other wine by hand.</p>
        <div class="searchbox">${I.search}<input type="search" id="q" placeholder="Search the catalogue" aria-label="Search the catalogue" autofocus></div>
        <div id="res" class="list" style="margin-top:6px"></div>
        <a class="btn ghost" href="#cellar-add-custom" style="margin-top:16px">Add a wine that isn't listed</a>`);
      const draw = () => {
        const q = $('#q').value.trim().toLowerCase();
        const ws = D.WINES.filter(w => !q || (w.name + ' ' + w.producer + ' ' + w.vintage + ' ' + w.region).toLowerCase().includes(q)).slice(0, 30);
        $('#res').innerHTML = ws.map(w => `<a class="item" href="#cellar-add-${w.id}">${thumb(w.id, w.type)}<div class="main"><div class="nm">${esc(w.name)} ${w.vintage}</div><div class="sub">${esc(w.region)} · ${esc(w.grape)}</div></div><div class="rt"><b>${eur(w.price)}</b></div></a>`).join('') || `<p class="muted" style="padding:16px 0">No match. Add it by hand below.</p>`;
      };
      $('#q').oninput = draw; draw();
      return;
    }
    const custom = id === 'custom';
    const w = custom ? null : D.BY_ID[id];
    if (!custom && !w) return VIEWS.notfound();
    const mo = d => { const y = D.yearOf(d), m = (d % 12) + 1; return `${y}-${String(m).padStart(2, '0')}`; };
    shell({ title: custom ? 'Add your own wine' : 'Add to cellar', back: 'cellar-add-new', tabs: false }, `
      ${w ? `<div class="item" style="border:0">${thumb(w.id, w.type)}<div class="main"><div class="nm">${esc(w.name)} ${w.vintage}</div><div class="sub">${esc(w.producer)} · ${esc(w.region)}</div></div><div class="rt"><b>${eur(w.price)}</b><small class="muted">today</small></div></div>` : ''}
      <form id="f" class="form" novalidate style="margin-top:8px">
        ${custom ? `<label class="field">Wine name<input type="text" name="name" required maxlength="80" placeholder="e.g. Barolo Cannubi"></label>
          <div class="row2"><label class="field">Producer<input type="text" name="producer" maxlength="60"></label><label class="field">Vintage<input type="number" name="vintage" inputmode="numeric" min="1900" max="2026" placeholder="2018"></label></div>
          <div class="row2"><label class="field">Region<input type="text" name="region" maxlength="40"></label><label class="field">Type<select name="type">${D.TYPES.map(t => `<option>${t}</option>`).join('')}</select></label></div>` : ''}
        <div class="row2"><label class="field">Bottles<input type="number" name="qty" inputmode="numeric" min="1" max="999" value="6" required></label>
          <label class="field">Paid per bottle (€)<input type="number" name="paid" inputmode="decimal" min="0" step="0.01" value="${w ? Math.round(w.price * 0.9) : ''}" required></label></div>
        <label class="field">Bought in<input type="month" name="date" value="${mo(D.NOW - 12)}" max="2026-12"></label>
        <label class="field">Where is it stored?<select name="loc">${D.LOCATIONS.map(l => `<option value="${l.id}" ${l.id === (St.user.profile.storage === 1 ? 'home' : 'bond') ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
        <label class="field">Rack, bin or case reference <small>Optional</small><input type="text" name="bin" maxlength="40" placeholder="e.g. Rack 2, row 3"></label>
        <label class="field">Tasting note <small>Optional</small><textarea name="note" maxlength="600" placeholder="How did it taste? When do you plan to open it?"></textarea></label>
        <p class="err" id="err" role="alert" hidden></p>
        <button class="btn" type="submit">Add to my cellar</button>
      </form>`);
    $('#f').onsubmit = e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target)), err = $('#err');
      const fail = m => { err.textContent = m; err.hidden = false; };
      const qty = parseInt(v.qty, 10), paid = parseFloat(v.paid);
      if (custom && !String(v.name).trim()) return fail('Please enter the wine name.');
      if (!(qty >= 1 && qty <= 999)) return fail('Bottles must be between 1 and 999.');
      if (!(paid >= 0)) return fail('Please enter what you paid per bottle.');
      let boughtT = D.NOW;
      if (v.date && /^\d{4}-\d{2}$/.test(v.date)) { const [y, m] = v.date.split('-').map(Number); boughtT = Math.min(D.NOW, Math.max(0, D.monthOfYear(y) + m - 1)); }
      const item = { id: St.uid(), wine: w ? w.id : null, qty, paid, boughtT, loc: v.loc, bin: String(v.bin || '').trim(), rating: 0, note: String(v.note || '').trim(), listed: 0 };
      if (custom) {
        const vin = parseInt(v.vintage, 10);
        item.custom = { name: String(v.name).trim(), producer: String(v.producer || '').trim(), vintage: vin >= 1900 && vin <= 2026 ? vin : '', region: String(v.region || '').trim(), type: D.TYPES.includes(v.type) ? v.type : 'Red' };
      }
      St.data.cellar.unshift(item); St.save();
      toast('Added to your cellar.'); go('bottle-' + item.id);
    };
  };

  VIEWS.bottle = id => {
    const i = St.data.cellar.find(x => x.id === id); if (!i || i.qty <= 0) return VIEWS.notfound('This wine is no longer in your cellar.');
    const w = wineOf(i), L = locOf(i.loc), uv = unitValue(i), val = uv * i.qty, gain = val - i.paid * i.qty;
    const free = i.qty - (i.listed || 0);
    shell({ title: 'In your cellar', back: 'cellar' }, `
      <div style="display:flex;gap:14px;align-items:flex-start;margin-top:6px">${thumb(i.wine, itemType(i))}
        <div><h1 style="font-size:28px">${esc(itemName(i))} <span class="num">${esc(itemVint(i))}</span></h1>
        <p class="muted" style="margin-top:4px">${w ? esc(w.producer) + ' · ' + esc(w.region) : esc([i.custom.producer, i.custom.region].filter(Boolean).join(' · ') || 'Your own entry')}</p></div></div>
      <div class="stars" role="group" aria-label="Your rating" style="margin-top:8px">${[1, 2, 3, 4, 5].map(n => `<button data-star="${n}" aria-label="Rate ${n} of 5" aria-pressed="${i.rating >= n}">${I.star(i.rating >= n)}</button>`).join('')}</div>
      <div class="facts" style="margin-top:12px">
        <div>Bottles<b>${i.qty}${i.listed ? ` <span class="muted small">(${i.listed} listed)</span>` : ''}</b></div>
        <div>Stored at<b>${esc(L.short)}</b></div>
        <div>Location detail<b>${esc(i.bin || '–')}</b></div>
        <div>Bought<b>${esc(D.monthLabel(i.boughtT))}</b></div>
        <div>Paid per bottle<b>${eur(i.paid)}</b></div>
        <div>${w ? 'Est. value per bottle' : 'Value (no market data)'}<b>${eur(uv)}</b></div>
        <div>Total est. value<b>${eur(val)}</b></div>
        <div>Gain since purchase<b class="${cls(gain)}">${sEur(gain)}</b></div>
      </div>
      ${w ? `<a class="link" href="#wine-${w.id}">See price history and outlook →</a>` : `<p class="small muted" style="margin-top:10px">This wine is not in our catalogue, so we value it at what you paid.</p>`}
      <section class="sec"><h3>Tasting note</h3>
        <textarea id="note" maxlength="600" placeholder="Add a note for yourself" aria-label="Tasting note">${esc(i.note)}</textarea>
        <button class="btn sm soft" id="savenote" style="align-self:flex-start">Save note</button></section>
      <section class="sec"><h3>Change storage</h3>
        <div class="row2"><label class="field">Location<select id="loc">${D.LOCATIONS.map(l => `<option value="${l.id}" ${l.id === i.loc ? 'selected' : ''}>${esc(l.short)}</option>`).join('')}</select></label>
        <label class="field">Bottles<input id="qty" type="number" inputmode="numeric" min="1" max="999" value="${i.qty}"></label></div>
        <label class="field">Rack, bin or case<input id="bin" type="text" maxlength="40" value="${esc(i.bin)}"></label>
        <button class="btn sm soft" id="savemeta" style="align-self:flex-start">Save changes</button></section>
      <div class="form" style="margin-top:24px">
        ${L.deliver ? `<a class="btn" href="#delivery" data-pre="${i.id}">${I.truck}Request delivery to my home</a>` : ''}
        ${w ? `<a class="btn ${L.deliver ? 'ghost' : ''}" href="#sell-${i.id}" ${free <= 0 ? 'aria-disabled="true"' : ''}>${I.tag}Sell this wine</a>` : ''}
        <button class="btn danger" id="del">Remove from cellar</button>
      </div>`);
    $$('[data-star]').forEach(b => b.onclick = () => { const n = +b.dataset.star; i.rating = i.rating === n ? 0 : n; St.save(); render.keepScroll = true; render(); });
    $('#savenote').onclick = () => { i.note = $('#note').value.trim(); St.save(); toast('Note saved.'); };
    $('#savemeta').onclick = () => {
      const q = parseInt($('#qty').value, 10);
      if (!(q >= 1 && q <= 999)) return toast('Bottles must be between 1 and 999.');
      if (q < (i.listed || 0)) return toast(`${i.listed} bottles are listed for sale. Cancel the listing first.`);
      i.loc = $('#loc').value; i.qty = q; i.bin = $('#bin').value.trim(); St.save(); toast('Saved.'); render.keepScroll = true; render();
    };
    const pre = $('[data-pre]'); if (pre) pre.onclick = () => { UI.deliverPre = i.id; };
    $('#del').onclick = () => confirmSheet('Remove this wine?', `${itemName(i)} ${itemVint(i)} (${plural(i.qty, 'bottle')}) will be removed from your cellar.`, 'Remove', () => {
      St.data.cellar = St.data.cellar.filter(x => x.id !== i.id);
      St.data.sales = St.data.sales.filter(s => s.item !== i.id || s.stage >= 2); St.save(); toast('Removed from your cellar.'); go('cellar');
    }, true);
  };

  /* ---------- Delivery ---------- */
  const DSTAGES = ['Requested', 'Released from storage', 'In transit', 'Delivered'];
  VIEWS.delivery = () => {
    const items = owned().filter(i => locOf(i.loc).deliver && i.qty - (i.listed || 0) > 0);
    const sel = UI.dsel || (UI.dsel = {});
    if (UI.deliverPre) { sel[UI.deliverPre] = Math.max(1, sel[UI.deliverPre] || 0); UI.deliverPre = null; }
    for (const k in sel) { const it = items.find(i => i.id === k); if (!it) delete sel[k]; else sel[k] = Math.max(0, Math.min(sel[k], it.qty - (it.listed || 0))); }
    const a = St.user.address || {};
    if (UI.dspeed == null) UI.dspeed = 'std';
    const draw = () => {
      const picked = items.filter(i => sel[i.id] > 0);
      const btls = picked.reduce((s, i) => s + sel[i.id], 0);
      const fee = btls ? (UI.dspeed === 'exp' ? 45 : 25) + 2 * btls : 0;
      const bondVal = picked.filter(i => i.loc === 'bond').reduce((s, i) => s + unitValue(i) * sel[i.id], 0);
      const tax = bondVal * 0.19;
      $('#dsum').innerHTML = btls ? `<div class="sum"><span>${plural(btls, 'bottle')}, ${UI.dspeed === 'exp' ? 'express' : 'standard'} delivery</span><span>${eur(fee)}</span></div>
        ${bondVal ? `<div class="sum"><span>Duty and VAT on release from bond (est.)</span><span>${eur(tax)}</span></div>` : ''}
        <div class="sum total"><span>Estimated cost</span><span>${eur(fee + tax)}</span></div>` : `<p class="muted">Choose at least one bottle above.</p>`;
      $('#dgo').disabled = !btls;
      $$('[data-st]').forEach(b => { const id = b.dataset.id, it = items.find(x => x.id === id); const v = sel[id] || 0; $('output', b.parentElement).textContent = v;
        b.disabled = b.dataset.st === '-1' ? v <= 0 : v >= it.qty - (it.listed || 0); });
    };
    shell({ title: 'Request delivery', back: 'cellar', tabs: false }, items.length ? `
      <h1 style="font-size:30px;margin-top:6px">Which bottles should we bring?</h1>
      <p class="lead" style="margin:6px 0 10px">From your bonded warehouse or merchant storage to your door.</p>
      <div class="list">${items.map(i => `<div class="item">${thumb(i.wine, itemType(i))}<div class="main"><div class="nm">${esc(itemName(i))} ${esc(itemVint(i))}</div><div class="sub">${esc(locOf(i.loc).short)} · ${i.qty - (i.listed || 0)} available</div></div>
        <div class="stepper"><button data-st="-1" data-id="${i.id}" aria-label="One bottle fewer">−</button><output>${sel[i.id] || 0}</output><button data-st="1" data-id="${i.id}" aria-label="One more bottle">+</button></div></div>`).join('')}</div>
      <section class="sec"><h3>Deliver to</h3>
        <form id="addr" class="form" novalidate>
          <label class="field">Street and number<input type="text" name="line" autocomplete="street-address" value="${esc(a.line)}" required maxlength="80"></label>
          <div class="row2"><label class="field">Postcode<input type="text" name="zip" autocomplete="postal-code" value="${esc(a.zip)}" required maxlength="12"></label><label class="field">City<input type="text" name="city" autocomplete="address-level2" value="${esc(a.city)}" required maxlength="40"></label></div>
          <label class="field">Country<select name="country">${['Germany', 'Austria', 'Switzerland', 'France', 'Italy', 'Netherlands', 'Belgium', 'Spain', 'United Kingdom'].map(c => `<option ${c === a.country ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        </form></section>
      <section class="sec"><h3>Speed</h3>
        ${[['std', 'Standard', '5–10 working days'], ['exp', 'Express', '2–3 working days, +€20']].map(([v, t, d]) => `<button class="opt ${UI.dspeed === v ? 'on' : ''}" data-sp="${v}" role="radio" aria-checked="${UI.dspeed === v}"><span class="dot"></span><span><b>${t}</b><span>${d}</span></span></button>`).join('')}
      </section>
      <div class="card" id="dsum" style="margin-top:18px"></div>
      <p class="err" id="err" role="alert" hidden></p>
      <button class="btn" id="dgo" style="margin-top:14px">Confirm delivery request</button>
      <p class="small muted" style="margin-top:10px">Estimates only. Duty and VAT depend on your country and the wine; the storage partner confirms the final amount.</p>`
      : `<div class="empty">${I.truck}<h3>Nothing to deliver</h3><p>Only wines in bonded or merchant storage can be delivered. Wines at home are already with you.</p><a class="btn sm" href="#cellar">Back to cellar</a></div>`);
    if (!items.length) return;
    $$('[data-st]').forEach(b => b.onclick = () => { const id = b.dataset.id; sel[id] = Math.max(0, (sel[id] || 0) + +b.dataset.st); draw(); });
    $$('[data-sp]').forEach(b => b.onclick = () => { UI.dspeed = b.dataset.sp; $$('[data-sp]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); draw(); });
    draw();
    $('#dgo').onclick = () => {
      if ($('#dgo').disabled) return;
      const v = Object.fromEntries(new FormData($('#addr'))), err = $('#err');
      if (!String(v.line).trim() || !String(v.zip).trim() || !String(v.city).trim()) { err.textContent = 'Please complete the delivery address.'; err.hidden = false; $('#addr [name=line]').focus(); return; }
      St.user.address = { line: v.line.trim(), zip: v.zip.trim(), city: v.city.trim(), country: v.country }; St.saveUser();
      const lines = [];
      for (const i of items) {
        const q = Math.min(sel[i.id] || 0, i.qty - (i.listed || 0)); if (q <= 0) continue;
        lines.push({ src: i.id, wine: i.wine, custom: i.custom || null, qty: q, from: i.loc, paid: i.paid, boughtT: i.boughtT, bin: i.bin, note: i.note, rating: i.rating });
        i.qty -= q;
      }
      if (!lines.length) { err.textContent = 'Please choose at least one bottle.'; err.hidden = false; return; }
      $('#dgo').disabled = true;
      // Emptied rows stay (hidden, qty 0) so a cancelled delivery can return bottles to them.
      St.data.deliveries.unshift({ id: St.uid(), created: Date.now(), stage: 0, speed: UI.dspeed, lines, address: St.user.address });
      St.save(); UI.dsel = {};
      toast('Delivery requested. You can follow it under Deliveries.'); go('deliveries');
    };
  };

  VIEWS.deliveries = () => {
    const ds = St.data.deliveries;
    shell({ title: 'Deliveries', back: 'cellar' }, ds.length ? `<div class="form" style="margin-top:6px">${ds.map(d => {
      const n = d.lines.reduce((s, l) => s + l.qty, 0);
      return `<div class="card"><div class="sec-h"><b>${plural(n, 'bottle')} to ${esc(d.address.city)}</b><span class="pill ${d.stage >= 3 ? 'gold' : ''}">${DSTAGES[Math.min(d.stage, 3)]}</span></div>
        <p class="small muted" style="margin-top:4px">${d.lines.map(l => esc((l.wine ? D.BY_ID[l.wine].name + ' ' + D.BY_ID[l.wine].vintage : l.custom.name) + ' × ' + l.qty)).join(', ')}</p>
        <div class="timeline" aria-hidden="true">${DSTAGES.map((s, k) => `<i class="${k <= d.stage ? 'on' : ''}"></i>`).join('')}</div>
        <p class="small muted" style="margin-top:6px">Requested ${new Date(d.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${d.speed === 'exp' ? 'Express' : 'Standard'}</p>
        <div class="row2" style="margin-top:10px">
          ${d.stage === 0 ? `<button class="btn sm ghost" data-cancel="${d.id}">Cancel</button>` : ''}
          ${d.stage < 3 ? `<button class="btn sm soft" data-next="${d.id}">Simulate next step</button>` : d.stage === 3 ? `<button class="btn sm" data-recv="${d.id}">Confirm received</button>` : `<span class="muted small">Received and moved to your home cellar.</span>`}
        </div></div>`;
    }).join('')}</div><p class="small muted" style="margin-top:12px">In this prototype, deliveries move forward when you tap “Simulate next step”.</p>`
      : `<div class="empty">${I.truck}<h3>No deliveries yet</h3><p>Request a delivery from your cellar.</p><a class="btn sm" href="#delivery">Request delivery</a></div>`);
    const find = id => St.data.deliveries.find(x => x.id === id);
    $$('[data-next]').forEach(b => b.onclick = () => { const d = find(b.dataset.next); d.stage = Math.min(3, d.stage + 1); St.save(); render.keepScroll = true; render(); });
    $$('[data-cancel]').forEach(b => b.onclick = () => confirmSheet('Cancel this delivery?', 'The bottles go back to where they were stored.', 'Cancel delivery', () => {
      const d = find(b.dataset.cancel); if (!d || d.stage !== 0) return;
      d.lines.forEach(l => {
        const src = l.src && St.data.cellar.find(x => x.id === l.src);
        if (src) src.qty += l.qty;
        else St.data.cellar.unshift({ id: St.uid(), wine: l.wine, custom: l.custom, qty: l.qty, paid: l.paid, boughtT: l.boughtT, loc: l.from, bin: l.bin || '', rating: l.rating || 0, note: l.note || '', listed: 0 });
      });
      St.data.deliveries = St.data.deliveries.filter(x => x !== d); St.save(); toast('Delivery cancelled.'); render.keepScroll = true; render();
    }, true));
    $$('[data-recv]').forEach(b => b.onclick = () => {
      const d = find(b.dataset.recv); if (!d || d.stage !== 3) return; d.stage = 4;
      d.lines.forEach(l => St.data.cellar.unshift({ id: St.uid(), wine: l.wine, custom: l.custom, qty: l.qty, paid: l.paid, boughtT: l.boughtT, loc: 'home', bin: 'Just delivered', rating: l.rating || 0, note: l.note || '', listed: 0 }));
      St.save(); toast('Enjoy! The bottles are now in your home cellar.'); render.keepScroll = true; render();
    });
  };

  /* ---------- Portfolio ---------- */
  const PFR = [['5Y', 60], ['10Y', 120], ['20Y', 240], ['50Y', 600]];
  VIEWS.portfolio = () => {
    const items = owned(), T = totals();
    if (!items.length) {
      shell({ title: 'Portfolio' }, `<div class="empty">${I.portfolio}<h3>No wines yet</h3><p>Add wines to your cellar to see their estimated value, history and 10-year range.</p><a class="btn sm" href="#cellar-add-new">Add a wine</a><a class="link" href="#search">Explore wines to buy</a></div>${disclaimer}`);
      return;
    }
    const market = items.filter(i => i.wine);
    if (UI.pfShow !== 'all' && !market.find(i => i.id === UI.pfShow)) UI.pfShow = 'all';
    const focus = UI.pfShow === 'all' ? items : items.filter(i => i.id === UI.pfShow);
    const months = PFR.find(r => r[0] === UI.pfRange)[1];
    const hist = portfolioSeries(focus, Math.max(0, D.NOW - months));
    const proj = projection(focus);
    const last = proj[proj.length - 1];
    const fv = focus.reduce((s, i) => s + unitValue(i) * i.qty, 0);
    const cost = focus.reduce((s, i) => s + i.paid * i.qty, 0);
    const byRegion = {};
    items.forEach(i => { const r = wineOf(i) ? wineOf(i).region : (i.custom.region || 'Other'); byRegion[r] = (byRegion[r] || 0) + unitValue(i) * i.qty; });
    const regs = Object.entries(byRegion).sort((a, b) => b[1] - a[1]);
    const sales = St.data.sales;
    const oldest = market.length ? Math.min(...market.map(i => D.series(i.wine)[0].t)) : D.NOW;
    const firstYear = D.yearOf(Math.max(oldest, D.NOW - months));
    const horizon = ['Under 3 years', '3–5 years', '5–10 years', '10+ years'][St.user.profile.horizon] || '5–10 years';
    shell({ title: 'Portfolio' }, `
      <div class="hero" style="margin-top:6px">
        <span class="k">Estimated value · ${D.AS_OF}</span>
        <span class="big">${eur(T.value)}</span>
        <span class="chg">${sEur(T.gain)} (${pct(T.gainPct)}) on ${eur(T.cost)} paid</span>
        <span class="k">${plural(T.bottles, 'bottle')} · ${plural(items.length, 'holding')}</span>
      </div>
      <section class="sec">
        <div class="sec-h"><h2>Value over time</h2></div>
        <label class="field"><span class="sr">Show</span><select id="show" aria-label="Show">
          <option value="all">Whole portfolio</option>${market.map(i => `<option value="${i.id}" ${UI.pfShow === i.id ? 'selected' : ''}>${esc(itemName(i))} ${esc(itemVint(i))} × ${i.qty}</option>`).join('')}</select></label>
        <div class="seg" role="group" aria-label="History period">${PFR.map(([l]) => `<button class="${UI.pfRange === l ? 'on' : ''}" aria-pressed="${UI.pfRange === l}" data-pr="${l}">${l}</button>`).join('')}</div>
        ${hist.length > 1 ? `<div id="pchart" class="fig tall"></div>` : `<p class="muted">No market history for this selection.</p>`}
        <div class="legend"><span><i></i>Estimated value</span><span><i class="p"></i>Central projection</span><span><i class="b"></i>10-year range</span>${UI.pfShow !== 'all' ? '<span><i class="c"></i>You paid</span>' : ''}</div>
        <p class="small muted">History shows what ${UI.pfShow === 'all' ? 'the wines you own today' : 'this wine'} would have been worth at past prices, from ${firstYear}${UI.pfShow === 'all' ? '; each wine joins the line when it was released' : ''}. Wines without market data are left out of the chart.</p>
        <div class="facts">
          <div>In 10 years, cautious<b>${eur(last.low)}</b></div>
          <div>In 10 years, optimistic<b>${eur(last.high)}</b></div>
          <div>Central estimate<b>${eur(last.base)}</b></div>
          <div>Central, after ~10% to sell<b>${eur(last.base * 0.9)}</b></div>
        </div>
        <p class="small muted">Your planned horizon: ${esc(horizon)}. ${fv ? `Central case: ${pct(Math.pow(last.base / fv, 0.1) - 1)} a year.` : ''}</p>
      </section>
      <section class="sec">
        <h2>By region</h2>
        <div class="bars">${regs.map(([r, v]) => { const sh = T.value > 0 ? v / T.value : 0; return `<div class="bar"><span>${esc(r)}</span><span class="track"><span class="fill" style="width:${(sh * 100).toFixed(1)}%"></span></span><span class="v">${Math.round(sh * 100)}%</span></div>`; }).join('')}</div>
      </section>
      ${sales.length ? `<section class="sec"><h2>Sell requests</h2><div class="form">${sales.map(saleCard).join('')}</div></section>` : ''}
      <section class="sec">
        <h2>Holdings</h2>
        <div class="list">${items.map(i => {
          const v = unitValue(i) * i.qty, g = v / (i.paid * i.qty || 1) - 1, free = i.qty - (i.listed || 0);
          return `<div class="item"><a href="#bottle-${i.id}" style="display:flex;gap:12px;align-items:center;flex:1;min-width:0;text-decoration:none;color:inherit">${thumb(i.wine, itemType(i))}
            <div class="main"><div class="nm">${esc(itemName(i))} ${esc(itemVint(i))}</div><div class="sub">${i.qty} × ${eur(unitValue(i))} · <span class="${cls(g)}">${pct(g, 0)}</span></div></div></a>
            <div class="rt"><b>${eur(v)}</b>${i.wine ? (free > 0 ? `<a class="btn sm soft" href="#sell-${i.id}" style="min-height:36px;padding:4px 12px;font-size:14px">Sell</a>` : '<small class="muted">Listed</small>') : '<small class="muted">No market data</small>'}</div></div>`;
        }).join('')}</div>
      </section>
      ${disclaimer}`);
    if (hist.length > 1) {
      const pi = UI.pfShow !== 'all' ? focus[0] : null;
      cleanup.push(C.line($('#pchart'), { series: hist, proj, cost: pi ? pi.paid * pi.qty : null, label: 'Estimated portfolio value with 10-year projected range' }).destroy);
    }
    $('#show').onchange = e => { UI.pfShow = e.target.value; render.keepScroll = true; render(); };
    $$('[data-pr]').forEach(b => b.onclick = () => { UI.pfRange = b.dataset.pr; render.keepScroll = true; render(); });
    bindSales();
  };

  const SSTAGES = ['Listed with broker', 'Offer received', 'Sold'];
  function saleCard(s) {
    const i = St.data.cellar.find(x => x.id === s.item);
    const nm = s.name;
    return `<div class="card"><div class="sec-h"><b>${esc(nm)} × ${s.qty}</b><span class="pill ${s.stage >= 2 ? 'gold' : ''}">${SSTAGES[s.stage]}</span></div>
      <p class="small muted" style="margin-top:4px">${s.route === 'auction' ? 'Auction partner' : 'Broker'} · expected net ${eur(s.net)}${s.stage === 1 ? ` · offer ${eur(s.offer)}` : ''}</p>
      <div class="timeline" aria-hidden="true">${SSTAGES.map((x, k) => `<i class="${k <= s.stage ? 'on' : ''}"></i>`).join('')}</div>
      ${s.stage < 2 && i ? `<div class="row2" style="margin-top:10px"><button class="btn sm ghost" data-scancel="${s.id}">Cancel listing</button>
        ${s.stage === 0 ? `<button class="btn sm soft" data-snext="${s.id}">Simulate offer</button>` : `<button class="btn sm" data-saccept="${s.id}">Accept offer</button>`}</div>` : ''}</div>`;
  }
  function bindSales() {
    const find = id => St.data.sales.find(s => s.id === id);
    $$('[data-snext]').forEach(b => b.onclick = () => {
      const s = find(b.dataset.snext); const w = D.BY_ID[s.wine];
      s.stage = 1; s.offer = Math.round(w.price * (1 - D.BID_DISCOUNT) * s.qty * 0.99); St.save(); toast('A buyer made an offer (simulated).'); render.keepScroll = true; render();
    });
    $$('[data-saccept]').forEach(b => b.onclick = () => {
      const s = find(b.dataset.saccept), i = St.data.cellar.find(x => x.id === s.item);
      const fee = s.route === 'auction' ? 0.15 : D.SELL_FEE;
      confirmSheet('Accept this offer?', `You sell ${s.qty} bottles for ${eur(s.offer)}. After fees of about ${Math.round(fee * 100)}% you receive about ${eur(s.offer * (1 - fee))}. In this prototype no money moves.`, 'Accept and sell', () => {
        s.stage = 2; s.net = Math.round(s.offer * (1 - fee));
        if (i) { i.qty -= s.qty; i.listed = Math.max(0, (i.listed || 0) - s.qty); }
        St.data.cellar = St.data.cellar.filter(x => x.qty > 0); St.save(); toast('Sold (simulated). The bottles have left your cellar.'); render.keepScroll = true; render();
      });
    });
    $$('[data-scancel]').forEach(b => b.onclick = () => confirmSheet('Cancel this listing?', 'The bottles stay in your cellar.', 'Cancel listing', () => {
      const s = find(b.dataset.scancel), i = St.data.cellar.find(x => x.id === s.item);
      if (i) i.listed = Math.max(0, (i.listed || 0) - s.qty);
      St.data.sales = St.data.sales.filter(x => x !== s); St.save(); toast('Listing cancelled.'); render.keepScroll = true; render();
    }, true));
  }

  VIEWS.sell = id => {
    const i = St.data.cellar.find(x => x.id === id), w = i && wineOf(i);
    if (!i || !w || i.qty <= 0) return VIEWS.notfound('This wine cannot be sold from here.');
    const free = i.qty - (i.listed || 0);
    if (free <= 0) return VIEWS.notfound('All bottles of this wine are already listed for sale.');
    let qty = free, routeK = 'broker';
    shell({ title: 'Sell wine', back: 'portfolio', tabs: false }, `<div id="sellv"></div>`);
    const draw = () => {
      const bid = w.price * (1 - D.BID_DISCOUNT), gross = bid * qty, fee = routeK === 'auction' ? 0.15 : D.SELL_FEE, net = gross * (1 - fee), paid = i.paid * qty;
      $('#sellv').innerHTML = `
        <h1 style="font-size:30px;margin-top:6px">${esc(w.name)} ${w.vintage}</h1>
        <p class="muted">${plural(free, 'bottle')} available · ${esc(locOf(i.loc).short)}</p>
        <div class="sec" style="margin-top:18px"><div class="sec-h"><b>Bottles to sell</b>
          <div class="stepper"><button data-q="-1" aria-label="Fewer bottles" ${qty <= 1 ? 'disabled' : ''}>−</button><output aria-live="polite">${qty}</output><button data-q="1" aria-label="More bottles" ${qty >= free ? 'disabled' : ''}>+</button></div></div>
          <b>How would you like to sell?</b>
          ${[['broker', 'Vino Value broker', 'A partner broker finds a buyer. Usually 2–6 weeks. About 10% fees.'], ['auction', 'Auction partner', 'Next online sale in about 6–10 weeks. About 15% fees, price can go higher or lower.']].map(([v, t, d]) => `<button class="opt ${routeK === v ? 'on' : ''}" data-r="${v}" role="radio" aria-checked="${routeK === v}"><span class="dot"></span><span><b>${t}</b><span>${d}</span></span></button>`).join('')}
        </div>
        ${i.loc === 'home' ? `<p class="card small" style="margin-top:14px;background:var(--claret-soft);border:0">Wine stored at home needs collection and inspection before sale, and buyers often pay less without a bonded storage history.</p>` : ''}
        <div class="card" style="margin-top:16px">
          <div class="sum"><span>Indicative bid, ${qty} × ${eur(bid)}</span><span>${eur(gross)}</span></div>
          <div class="sum"><span>Fees (~${Math.round(fee * 100)}%)</span><span>−${eur(gross * fee)}</span></div>
          <div class="sum total"><span>You would receive about</span><span>${eur(net)}</span></div>
          <div class="sum"><span class="muted">Compared with what you paid (${eur(paid)})</span><span class="${cls(net - paid)}">${sEur(net - paid)}</span></div>
        </div>
        <p class="small muted" style="margin:12px 0">Indicative only. The final price depends on buyers. In this prototype no money moves and nothing is sold for real.</p>
        <div class="form"><button class="btn" id="list">${I.tag}Place sell request</button><a class="btn ghost" href="#portfolio">Cancel</a></div>`;
      $$('[data-q]').forEach(b => b.onclick = () => { qty = Math.max(1, Math.min(free, qty + +b.dataset.q)); draw(); });
      $$('[data-r]').forEach(b => b.onclick = () => { routeK = b.dataset.r; draw(); });
      $('#list').onclick = () => {
        if ($('#list').disabled || qty > i.qty - (i.listed || 0)) return;
        $('#list').disabled = true;
        i.listed = (i.listed || 0) + qty;
        St.data.sales.unshift({ id: St.uid(), item: i.id, wine: w.id, name: `${w.name} ${w.vintage}`, qty, route: routeK, net: Math.round(net), stage: 0, created: Date.now() });
        St.save(); toast('Sell request placed. Follow it on your portfolio.'); go('portfolio');
      };
    };
    draw();
  };

  /* ---------- Community ---------- */
  const blogOf = id => D.BLOGS.find(b => b.id === id);
  const allGroups = () => D.GROUPS.concat(St.data.myGroups);
  const ago = d => d === 0 ? 'Today' : d === 1 ? 'Yesterday' : d + ' days ago';
  const postCard = p => { const b = blogOf(p.blog); return `<a class="card" href="#post-${p.id}" style="display:block;text-decoration:none;color:inherit"><span class="muted small">${esc(b.name)} · ${ago(p.days)} · ${p.mins} min</span><h3 style="margin:4px 0">${esc(p.title)}</h3><p class="muted small">${esc(p.body[0].slice(0, 110))}…</p></a>`; };
  VIEWS.community = () => {
    const tab = UI.commTab, F = St.data.follows;
    let body = '';
    if (tab === 'feed') {
      const ps = D.POSTS.filter(p => F.includes(p.blog));
      body = ps.length ? `<div class="form">${ps.map(postCard).join('')}</div>` : `<div class="empty">${I.community}<h3>Your feed is empty</h3><p>Follow a few blogs and their new posts appear here.</p><button class="btn sm" data-tab="blogs">Find blogs</button></div>`;
    } else if (tab === 'blogs') {
      body = `<div class="list">${D.BLOGS.map(b => { const on = F.includes(b.id); return `<div class="item"><a href="#blog-${b.id}" class="main" style="text-decoration:none;color:inherit"><div class="nm">${esc(b.name)}</div><div class="sub">${esc(b.topic)} · ${esc(b.by)}</div></a>
        <button class="btn sm ${on ? 'ghost' : 'soft'}" data-follow="${b.id}" aria-pressed="${on}">${on ? 'Following' : 'Follow'}</button></div>`; }).join('')}</div>
        <p class="small muted" style="margin-top:10px">Blogs and posts in this prototype are fictional samples.</p>`;
    } else {
      const mine = allGroups().filter(g => St.data.groups.includes(g.id)), other = allGroups().filter(g => !St.data.groups.includes(g.id));
      const row = g => { const msgs = (D.SEED_MESSAGES[g.id] || []).length + (St.data.messages[g.id] || []).length; return `<a class="item" href="#group-${g.id}"><span class="bottle" style="width:44px;height:44px;border-radius:50%">${I.users}</span><div class="main"><div class="nm">${esc(g.name)}</div><div class="sub">${esc(g.topic)} · ${(g.members || 1).toLocaleString('en-GB')} members · ${plural(msgs, 'message')}</div></div></a>`; };
      body = `<a class="btn" href="#group-new">${I.plus}Start a group</a>
        ${mine.length ? `<section class="sec"><h3>Your groups</h3><div class="list">${mine.map(row).join('')}</div></section>` : ''}
        <section class="sec"><h3>Discover</h3><div class="list">${other.map(row).join('') || '<p class="muted">You are in every group.</p>'}</div></section>`;
    }
    shell({ title: 'Community' }, `
      <div class="seg" role="tablist" aria-label="Community" style="margin:6px 0 16px">${[['feed', 'Feed'], ['blogs', 'Blogs'], ['groups', 'Groups']].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
      ${body}`);
    $$('[data-tab]').forEach(b => b.onclick = () => { UI.commTab = b.dataset.tab; render(); });
    $$('[data-follow]').forEach(b => b.onclick = () => { toggleFollow(b.dataset.follow); render.keepScroll = true; render(); });
  };
  function toggleFollow(id) {
    const on = St.data.follows.includes(id);
    St.data.follows = on ? St.data.follows.filter(x => x !== id) : St.data.follows.concat(id); St.save();
    toast(on ? 'Unfollowed.' : 'Following. New posts appear in your feed.');
  }
  VIEWS.blog = id => {
    const b = blogOf(id); if (!b) return VIEWS.notfound();
    const on = St.data.follows.includes(id);
    shell({ title: b.name, back: 'community' }, `<h1 style="font-size:30px;margin-top:6px">${esc(b.name)}</h1><p class="muted">${esc(b.by)} · ${esc(b.topic)}</p><p style="margin:12px 0">${esc(b.desc)}</p>
      <button class="btn ${on ? 'ghost' : ''}" id="fol" aria-pressed="${on}">${on ? 'Following' : 'Follow this blog'}</button>
      <section class="sec"><h2>Latest posts</h2><div class="form">${D.POSTS.filter(p => p.blog === id).map(postCard).join('')}</div></section>`);
    $('#fol').onclick = () => { toggleFollow(id); render.keepScroll = true; render(); };
  };
  VIEWS.post = id => {
    const p = D.POSTS.find(x => x.id === id); if (!p) return VIEWS.notfound();
    const b = blogOf(p.blog), on = St.data.follows.includes(b.id);
    shell({ title: b.name, back: 'community' }, `<article class="post"><p class="muted small" style="margin:8px 0">${esc(b.name)} · ${ago(p.days)} · ${p.mins} min read</p><h1 style="margin-bottom:18px">${esc(p.title)}</h1>${p.body.map(x => `<p>${esc(x)}</p>`).join('')}</article>
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span><b>${esc(b.name)}</b><br><span class="small muted">${esc(b.desc)}</span></span><button class="btn sm ${on ? 'ghost' : 'soft'}" id="fol">${on ? 'Following' : 'Follow'}</button></div>
      <p class="disc">Sample post written for this prototype. Not investment advice.</p>`);
    $('#fol').onclick = () => { toggleFollow(b.id); render.keepScroll = true; render(); };
  };

  VIEWS.group = id => {
    if (id === 'new') return groupNew();
    const g = allGroups().find(x => x.id === id); if (!g) return VIEWS.notfound();
    const joined = St.data.groups.includes(id);
    const me = St.user.name;
    const seed = (D.SEED_MESSAGES[id] || []).map(([who, text, hoursAgo]) => ({ who, text, at: Date.now() - hoursAgo * 3600000 }));
    const mine = St.data.messages[id] || [];
    const all = seed.concat(mine);
    const time = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    shell({ title: g.name, back: 'community', tabs: false, right: joined ? `<button class="btn sm ghost" id="leave" style="min-height:40px">Leave</button>` : '<span style="width:44px"></span>' }, `
      <p class="muted small" style="margin:6px 0 2px">${esc(g.topic)} · ${(g.members || 1).toLocaleString('en-GB')} members</p>
      <p style="margin-bottom:14px">${esc(g.desc)}</p>
      <div class="chat" id="chat" aria-live="polite">${all.length ? all.map(m => `<div class="msg ${m.mine ? 'me' : ''}">${m.mine ? '' : `<span class="who">${esc(m.who)}</span>`}${esc(m.text)}<time>${time(m.at)}</time></div>`).join('') : '<p class="muted">No messages yet. Say hello!</p>'}
      <div class="typing" id="typing" ${UI.typing && UI.typing[id] ? '' : 'hidden'}>${UI.typing && UI.typing[id] ? esc(UI.typing[id]) + ' is typing…' : ''}</div></div>
      ${joined ? `<form class="composer" id="comp"><input type="text" id="msg" placeholder="Message the group" aria-label="Message" maxlength="500" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="Send">${I.send}</button></form>`
        : `<div class="composer"><button class="btn" id="join" style="width:100%;height:auto;border-radius:14px">Join this group to chat</button></div>`}`);
    window.scrollTo(0, document.body.scrollHeight); render.keepScroll = true;
    const j = $('#join'); if (j) j.onclick = () => { St.data.groups.push(id); St.save(); toast('You joined ' + g.name + '.'); render.keepScroll = true; render(); };
    const lv = $('#leave'); if (lv) lv.onclick = () => confirmSheet('Leave this group?', 'You can join again any time.', 'Leave group', () => { St.data.groups = St.data.groups.filter(x => x !== id); St.save(); go('community'); }, true);
    const f = $('#comp');
    if (f) f.onsubmit = e => {
      e.preventDefault();
      const txt = $('#msg').value.trim(); if (!txt) return;
      (St.data.messages[id] = St.data.messages[id] || []).push({ who: me, text: txt, at: Date.now(), mine: true }); St.save();
      const who = D.MEMBERS[Math.floor(Math.random() * D.MEMBERS.length)];
      UI.typing = UI.typing || {}; UI.typing[id] = who;
      render.keepScroll = true; render(); $('#msg') && $('#msg').focus(); window.scrollTo(0, document.body.scrollHeight);
      const data = St.data; // reply belongs to this account even if the user navigates away
      setTimeout(() => {
        if (St.data !== data) return; // logged out or switched account meanwhile
        (data.messages[id] = data.messages[id] || []).push({ who, text: D.BOT_REPLIES[Math.floor(Math.random() * D.BOT_REPLIES.length)], at: Date.now() }); St.save();
        if (UI.typing[id] === who) delete UI.typing[id];
        if (route().name === 'group' && route().id === id && !$('#sheet')) { const inp = $('#msg'), had = inp && inp.value, foc = document.activeElement === inp; render.keepScroll = true; render(); const n = $('#msg'); if (n) { if (had) n.value = had; if (foc) n.focus(); } window.scrollTo(0, document.body.scrollHeight); }
      }, 1600);
    };
  };
  function groupNew() {
    shell({ title: 'Start a group', back: 'community', tabs: false }, `
      <h1 style="font-size:30px;margin-top:6px">Start a discussion group</h1>
      <p class="lead" style="margin:6px 0 14px">Gather people around one wine investing topic.</p>
      <form id="f" class="form" novalidate>
        <label class="field">Group name<input type="text" name="name" required maxlength="50" placeholder="e.g. Rhône value hunters"></label>
        <label class="field">Topic<select name="topic">${['Bordeaux', 'Burgundy', 'Champagne', 'Italy', 'Rhône', 'New World', 'Beginners', 'Storage', 'Selling', 'Other'].map(t => `<option>${t}</option>`).join('')}</select></label>
        <label class="field">What is it about?<textarea name="desc" maxlength="200" placeholder="One or two sentences"></textarea></label>
        <p class="err" id="err" role="alert" hidden></p>
        <button class="btn" type="submit">Create group</button>
      </form>`);
    $('#f').onsubmit = e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      if (!String(v.name).trim()) { $('#err').textContent = 'Please give your group a name.'; $('#err').hidden = false; return; }
      const g = { id: 'u' + St.uid(), name: v.name.trim(), topic: v.topic, desc: String(v.desc || '').trim() || 'A new group.', members: 1 };
      St.data.myGroups.push(g); St.data.groups.push(g.id); St.save(); UI.commTab = 'groups';
      toast('Group created. Invite others by sharing its name.'); go('group-' + g.id);
    };
  }

  /* ---------- Profile ---------- */
  VIEWS.profile = () => {
    const u = St.user, p = u.profile, a = u.address || {};
    const sel = (k, q) => `<label class="field">${esc(q.q.replace(/\?$/, ''))}<select data-pk="${k}">${q.o.map((o, j) => `<option value="${j}" ${p[k] === j ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    shell({ title: 'Profile', back: 'home' }, `
      <div style="display:flex;gap:14px;align-items:center;margin-top:6px"><span class="avatar" style="width:56px;height:56px;font-size:20px">${esc(u.name.split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase())}</span>
        <div><h2>${esc(u.name)}</h2><p class="muted small">${esc(u.email)}${u.demo ? ' · demo account' : ''}</p></div></div>
      <section class="sec"><h3>Your details</h3>
        <label class="field">Name<input type="text" id="pname" value="${esc(u.name)}" maxlength="60"></label>
        <label class="field">Street and number<input type="text" id="aline" value="${esc(a.line)}" maxlength="80" autocomplete="street-address"></label>
        <div class="row2"><label class="field">Postcode<input type="text" id="azip" value="${esc(a.zip)}" maxlength="12"></label><label class="field">City<input type="text" id="acity" value="${esc(a.city)}" maxlength="40"></label></div>
      </section>
      <section class="sec"><h3>Investor profile</h3>${QUESTIONS.map(q => sel(q.k, q)).join('')}</section>
      <button class="btn" id="save" style="margin-top:16px">Save profile</button>
      <section class="sec"><h3>Your data</h3>
        <p class="small muted">Everything is stored only in this browser. Currency: EUR.</p>
        <button class="btn ghost" id="sample">Load the sample cellar</button>
        <button class="btn ghost" id="reset">Clear my cellar and activity</button>
      </section>
      <a class="link" href="#credits">Photo credits</a>
      <section class="sec"><button class="btn soft" id="out">Log out</button><button class="btn danger" id="delacc">Delete account</button></section>
      ${disclaimer}`);
    $('#save').onclick = () => {
      const n = $('#pname').value.trim(); if (!n) return toast('Please enter your name.');
      u.name = n; u.address = { ...a, line: $('#aline').value.trim(), zip: $('#azip').value.trim(), city: $('#acity').value.trim(), country: a.country || 'Germany' };
      $$('[data-pk]').forEach(s => { p[s.dataset.pk] = +s.value; }); St.saveUser(); toast('Profile saved.'); render.keepScroll = true; render();
    };
    $('#sample').onclick = () => { if (St.loadSample()) { toast('Sample cellar loaded.'); go('cellar'); } else toast('The sample cellar is already loaded.'); };
    $('#reset').onclick = () => confirmSheet('Clear your cellar and activity?', 'Your wines, deliveries, sell requests, follows and messages on this device will be removed. Your account stays.', 'Clear everything', () => { St.resetData(false); toast('Cleared.'); go('home'); }, true);
    $('#out').onclick = () => { St.logOut(); resetUI(); toast('You are logged out.'); go('welcome'); };
    $('#delacc').onclick = () => confirmSheet('Delete your account?', 'Your account and all its data will be removed from this device. This cannot be undone.', 'Delete account', () => { St.deleteAccount(); resetUI(); toast('Account deleted.'); go('welcome'); }, true);
  };

  VIEWS.credits = () => {
    const rows = D.WINES.filter(w => PH[w.id]).map(w => { const p = PH[w.id]; return `<div class="item">${thumb(w.id, w.type)}<div class="main"><div class="nm">${esc(w.name)} ${w.vintage}</div>
      <div class="sub" style="white-space:normal">${p.shows ? 'Photo shows ' + esc(p.shows) + '. ' : p.vintage && p.vintage !== w.vintage ? 'Photo shows the ' + esc(p.vintage) + ' vintage. ' : ''}${esc(p.author)} · <a href="${esc(p.licenseUrl || p.page)}" rel="noopener" target="_blank">${esc(p.license)}</a> · <a href="${esc(p.page)}" rel="noopener" target="_blank">Source</a></div></div></div>`; }).join('');
    shell({ title: 'Photo credits', back: 'profile' }, `<p class="lead" style="margin:6px 0 10px">Wine photos come from Wikimedia Commons under free licences. Many show a different vintage from the one listed. Wines without a free photo show a bottle icon. Photos were resized and cropped.</p>
      ${rows ? `<div class="list">${rows}</div>` : '<p class="muted">No photos are loaded.</p>'}`);
  };

  VIEWS.notfound = msg => {
    shell({ title: 'Not found', back: 'home' }, `<div class="empty"><h3>${esc(msg || 'This page does not exist.')}</h3><a class="btn sm" href="#home">Go home</a></div>`);
  };

  /* ---------- Boot ---------- */
  St.restore();
  render();
})();
