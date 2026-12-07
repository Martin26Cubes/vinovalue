/* Vino Value — small SVG chart helpers (no library).
   line(): history line + optional projection range, crosshair tooltip on pointer and keyboard. */
(function () {
  'use strict';
  const D = window.VV_DATA;
  const NS = 'http://www.w3.org/2000/svg';

  const compactEur = v => {
    const a = Math.abs(v);
    if (a >= 1e6) return '€' + (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'm';
    if (a >= 1e4) return '€' + Math.round(v / 1e3) + 'k';
    if (a >= 1e3) return '€' + (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
    return '€' + Math.round(v);
  };

  function niceTicks(min, max, n) {
    const span = max - min || 1;
    const step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
    const out = []; for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(v);
    return out;
  }

  function el(tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }

  /**
   * opts: { series:[{t,v}], proj:[{t,low,base,high}] (optional, starts at last series point),
   *         cost:number (optional reference line), label:string, fmt:fn }
   */
  function line(host, opts) {
    host.innerHTML = '';
    host.classList.add('fig');
    const svg = el('svg', { role: 'img', 'aria-label': opts.label || 'Price chart', tabindex: '0' });
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
    host.append(svg, tip);
    const fmt = opts.fmt || (v => '€' + Math.round(v).toLocaleString('en-GB'));
    const S = opts.series || [], P = opts.proj || [];
    const pts = S.map(p => ({ t: p.t, v: p.v, kind: 'hist' })).concat(P.slice(1).map(p => ({ t: p.t, v: p.base, low: p.low, high: p.high, kind: 'proj' })));
    let idx = -1, geom = null;

    function draw() {
      const W = host.clientWidth, H = host.clientHeight;
      if (!W || !H || !pts.length) return;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = '';
      const narrow = W < 520;
      const m = { l: 44, r: 10, t: 12, b: 24 };
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
      let lo = Infinity, hi = -Infinity;
      for (const p of pts) { lo = Math.min(lo, p.low ?? p.v); hi = Math.max(hi, p.high ?? p.v); }
      if (opts.cost) { lo = Math.min(lo, opts.cost); hi = Math.max(hi, opts.cost); }
      const pad = (hi - lo) * 0.08 || hi * 0.1 || 1; lo = Math.max(0, lo - pad); hi += pad;
      const yt = niceTicks(lo, hi, narrow ? 3 : 5); lo = Math.min(lo, yt[0]); hi = Math.max(hi, yt[yt.length - 1]);
      const x = t => m.l + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - m.l - m.r);
      const y = v => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
      geom = { x, y, m, W, H };

      const g = el('g', { class: 'grid' });
      yt.forEach(v => {
        g.append(el('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }));
        const tx = el('text', { x: m.l - 6, y: y(v) + 3.5, 'text-anchor': 'end' }); tx.textContent = (opts.tickFmt || compactEur)(v); g.append(tx);
      });
      // Year ticks
      const y0 = D.yearOf(t0), y1 = D.yearOf(t1), spanY = Math.max(1, y1 - y0);
      const want = narrow ? 4 : 7;
      const step = [1, 2, 5, 10, 20, 25].find(s => spanY / s <= want) || 25;
      for (let yr = Math.ceil(y0 / step) * step; yr <= y1; yr += step) {
        const tx = el('text', { x: x(D.monthOfYear(yr)), y: H - 6, 'text-anchor': 'middle' });
        const xx = x(D.monthOfYear(yr)); if (xx < m.l + 8 || xx > W - m.r - 8) continue;
        tx.textContent = yr; g.append(tx);
      }
      svg.append(g);

      if (P.length > 1) {
        const band = P.map(p => `${x(p.t)},${y(p.high)}`).concat(P.slice().reverse().map(p => `${x(p.t)},${y(p.low)}`)).join(' ');
        svg.append(el('polygon', { points: band, class: 'band' }));
        svg.append(el('polyline', { points: P.map(p => `${x(p.t)},${y(p.base)}`).join(' '), class: 'proj' }));
        const nowX = x(P[0].t);
        svg.append(el('line', { x1: nowX, x2: nowX, y1: m.t, y2: H - m.b, class: 'nowline' }));
        const lab = el('text', { x: nowX + 4, y: m.t + 9, class: 'lab' }); lab.textContent = 'Projected'; svg.append(lab);
      }
      if (opts.cost) {
        svg.append(el('line', { x1: m.l, x2: W - m.r, y1: y(opts.cost), y2: y(opts.cost), class: 'cost' }));
        const ct = el('text', { x: m.l + 4, y: y(opts.cost) - 4, class: 'lab' }); ct.textContent = 'You paid ' + compactEur(opts.cost); svg.append(ct);
      }
      // Simplify long series to ~1 point per 2px for speed.
      const stride = Math.max(1, Math.floor(S.length / (W / 2)));
      const hp = S.filter((p, i) => i % stride === 0 || i === S.length - 1).map(p => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
      svg.append(el('polyline', { points: hp, class: 'hist' }));

      const cross = el('g', { class: 'cross' });
      cross.append(el('line', { y1: m.t, y2: H - m.b, class: 'hair' }), el('circle', { r: 4.5, class: 'dot' }));
      svg.append(cross);
      paint();
    }

    function paint() {
      const cross = svg.querySelector('.cross');
      if (!cross || !geom) return;
      if (idx < 0) { cross.style.display = 'none'; tip.hidden = true; return; }
      const p = pts[idx], px = geom.x(p.t), py = geom.y(p.v);
      cross.style.display = '';
      cross.querySelector('line').setAttribute('x1', px); cross.querySelector('line').setAttribute('x2', px);
      const c = cross.querySelector('circle'); c.setAttribute('cx', px); c.setAttribute('cy', py);
      tip.hidden = false;
      tip.textContent = '';
      const b = document.createElement('b'); b.textContent = fmt(p.v);
      const s = document.createElement('span'); s.textContent = (p.kind === 'proj' ? 'Projected · ' : 'Estimate · ') + D.monthLabel(p.t);
      tip.append(b, s);
      if (p.kind === 'proj') { const r = document.createElement('span'); r.textContent = 'Range ' + compactEur(p.low) + '–' + compactEur(p.high); tip.append(r); }
      const tw = tip.offsetWidth || 120;
      tip.style.left = Math.min(Math.max(4, px - tw / 2), geom.W - tw - 4) + 'px';
      tip.style.top = (py > geom.H / 2 ? geom.m.t : geom.H - geom.m.b - (tip.offsetHeight || 40) - 6) + 'px';
    }

    function pick(ev) {
      if (!geom) return;
      const r = svg.getBoundingClientRect();
      const px = (ev.clientX - r.left) * (geom.W / r.width);
      let best = 0, bd = Infinity;
      // binary-ish scan is fine for <= ~720 points
      for (let i = 0; i < pts.length; i++) { const d = Math.abs(geom.x(pts[i].t) - px); if (d < bd) { bd = d; best = i; } }
      idx = best; paint();
    }
    svg.addEventListener('pointermove', pick);
    svg.addEventListener('pointerdown', pick);
    svg.addEventListener('pointerleave', () => { idx = -1; paint(); });
    svg.addEventListener('blur', () => { idx = -1; paint(); });
    svg.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      const stepK = Math.max(1, Math.round(pts.length / 40));
      if (idx < 0) idx = pts.length - 1;
      else if (e.key === 'ArrowLeft') idx = Math.max(0, idx - stepK);
      else if (e.key === 'ArrowRight') idx = Math.min(pts.length - 1, idx + stepK);
      else if (e.key === 'Home') idx = 0; else idx = pts.length - 1;
      paint();
    });

    const ro = new ResizeObserver(draw); ro.observe(host);
    host._ro && host._ro.disconnect(); host._ro = ro;
    draw();
    return { destroy() { ro.disconnect(); } };
  }

  function spark(series, w, h) {
    w = w || 72; h = h || 26;
    if (!series || series.length < 2) return '';
    const vs = series.map(p => p.v), mn = Math.min(...vs), mx = Math.max(...vs) || 1;
    const pts = vs.map((v, i) => `${(i / (vs.length - 1) * w).toFixed(1)},${(h - 2 - (v - mn) / ((mx - mn) || 1) * (h - 4)).toFixed(1)}`).join(' ');
    const up = vs[vs.length - 1] >= vs[0];
    return `<svg class="spark ${up ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}"/></svg>`;
  }

  window.VV_CHARTS = { line, spark, compactEur };
})();
