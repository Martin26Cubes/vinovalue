/* Vino Value — front-end-only accounts and per-user data, kept in this browser's localStorage.
   This is a prototype: there is no server, and nothing leaves the device. */
(function () {
  'use strict';
  const D = window.VV_DATA;
  const K_USERS = 'vv.users.v1', K_SESSION = 'vv.session.v1', K_DATA = 'vv.data.v1.';
  const mem = {}; // fallback when storage is unavailable (private mode, sandboxed frames)

  function get(k) { try { const v = localStorage.getItem(k); return v == null ? (mem[k] ?? null) : v; } catch (e) { return mem[k] ?? null; } }
  function set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* keep in memory */ } }
  function del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function readJSON(k, dflt) { try { const v = get(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }

  async function hashPw(pw, salt) {
    const txt = salt + '::' + pw;
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { // non-secure context fallback (prototype only)
      let h = 5381; for (const c of txt) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return 'f' + h.toString(16);
    }
  }
  const DEMO_EMAIL = 'demo@vinovalue.example';
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const normEmail = e => String(e || '').trim().toLowerCase();

  function users() { return readJSON(K_USERS, {}); }
  function saveUsers(u) { set(K_USERS, JSON.stringify(u)); }

  function sampleCellar() {
    return D.SAMPLE_CELLAR.map(([wine, qty, paid, ago, loc, bin]) => ({
      id: uid(), wine, qty, paid, boughtT: D.NOW - ago, loc, bin, rating: 0, note: '', listed: 0, sample: true
    }));
  }

  function freshData(withSample) {
    return {
      cellar: withSample ? sampleCellar() : [],
      watch: withSample ? ['pb19', 'monf13'] : [],
      follows: withSample ? ['bondedledger', 'firstcase'] : [],
      groups: withSample ? ['g2'] : [],
      myGroups: [],
      messages: {},
      deliveries: [],
      sales: [],
      readPosts: []
    };
  }

  const Store = {
    user: null,
    data: null,

    restore() {
      const email = get(K_SESSION);
      const u = email && users()[email];
      if (u) { this.user = u; this.data = readJSON(K_DATA + email, null) || freshData(false); this.migrate(); return true; }
      return false;
    },
    migrate() { const f = freshData(false); for (const k in f) if (this.data[k] == null) this.data[k] = f[k]; },

    async signUp({ name, email, password }) {
      email = normEmail(email);
      const all = users();
      if (email === DEMO_EMAIL) throw new Error('This email is reserved for the demo. Please use your own email.');
      if (all[email]) throw new Error('An account with this email already exists on this device. Try logging in.');
      const salt = uid();
      const u = { name: name.trim(), email, salt, pw: await hashPw(password, salt), created: Date.now(), onboarded: false,
        profile: { budget: 1, horizon: 2, goal: 1, storage: 0, exp: 0 }, address: { line: '', city: '', zip: '', country: 'Germany' } };
      all[email] = u; saveUsers(all);
      this.user = u; this.data = freshData(false); this.save(); set(K_SESSION, email);
      return u;
    },

    async logIn(email, password) {
      email = normEmail(email);
      const u = users()[email];
      if (!u || u.pw !== await hashPw(password, u.salt)) throw new Error('Email or password is not right. Please try again.');
      this.user = u; this.data = readJSON(K_DATA + email, null) || freshData(false); this.migrate(); set(K_SESSION, email);
      return u;
    },

    async demo() {
      const email = DEMO_EMAIL;
      const all = users();
      if (!all[email]) {
        const salt = uid();
        all[email] = { name: 'Alex Demo', email, salt, pw: await hashPw('demo-wine-2026', salt), created: Date.now(), onboarded: true, demo: true,
          profile: { budget: 2, horizon: 2, goal: 1, storage: 0, exp: 1 }, address: { line: 'Weinstraße 12', city: 'Munich', zip: '80331', country: 'Germany' } };
        saveUsers(all);
        set(K_DATA + email, JSON.stringify(freshData(true)));
      }
      return this.logIn(email, 'demo-wine-2026');
    },

    logOut() { del(K_SESSION); this.user = null; this.data = null; },

    deleteAccount() {
      const all = users(); delete all[this.user.email]; saveUsers(all);
      del(K_DATA + this.user.email); this.logOut();
    },

    saveUser() { const all = users(); all[this.user.email] = this.user; saveUsers(all); },
    save() { if (this.user) set(K_DATA + this.user.email, JSON.stringify(this.data)); },
    loadSample() { if (this.hasSample()) return false; this.data.cellar = sampleCellar().concat(this.data.cellar); const f = freshData(true);
      this.data.watch = [...new Set([...this.data.watch, ...f.watch])]; this.data.follows = [...new Set([...this.data.follows, ...f.follows])];
      this.data.groups = [...new Set([...this.data.groups, ...f.groups])]; this.save(); return true; },
    hasSample() { return this.data.cellar.some(i => i.sample && i.qty > 0); },
    resetData(withSample) { this.data = freshData(withSample); this.save(); },
    uid
  };
  window.VV_STORE = Store;
})();
