// core.js: environment, copy strings, money, helpers and adaptive quality. Everything hangs off window.IWD.
// Address flags: ?static (reduced motion), ?nogl (no WebGL), ?debug (fps overlay), ?theme=day|night.
(function () {
  'use strict';
  const IWD = (window.IWD = window.IWD || {});
  const html = document.documentElement;
  const params = new URLSearchParams(location.search);
  const mq = (q) => matchMedia(q).matches;
  const rtl = getComputedStyle(html).direction === 'rtl';

  // Can this browser draw WebGL at all? (vendor file present AND a context can be created)
  const glOK = (() => {
    if (params.has('nogl') || typeof window.THREE === 'undefined') return false;
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  })();

  const env = (IWD.env = {
    // ?static forces the reduced-motion version so it can be reviewed without changing OS settings.
    RM: mq('(prefers-reduced-motion: reduce)') || params.has('static'),
    TOUCH: mq('(pointer: coarse)'),
    phone: () => mq('(max-width: 900px)'),
    embed: params.has('embed'),
    debug: params.has('debug'),
    noGL: !glOK,
    rtl,
    fwd: rtl ? -1 : 1, // x-sign of "forward" on screen: leftward in Arabic, rightward in English
    lang: html.lang || 'ar',
  });
  if (env.RM) html.classList.add('rm');
  if (env.embed) html.classList.add('embed');
  html.style.setProperty('--fwd', String(env.fwd));
  if (typeof window.THREE === 'undefined' && !params.has('nogl')) {
    console.warn('[mockup] vendor/three.global.js not found: run  python tools/vendor.py  (showing the no-WebGL version).');
  }

  // ---- Helpers
  IWD.$ = (s, r = document) => r.querySelector(s);
  IWD.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  IWD.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  IWD.wait = (ms) => new Promise((r) => setTimeout(r, env.RM ? 0 : ms));
  IWD.D = (ms) => (env.RM ? 0 : ms);
  IWD.css = (name) => getComputedStyle(html).getPropertyValue(name).trim();

  // ---- Copy: every string the scripts render lives in <template id="copy"> (filled from content.<lang>.json).
  const copy = {};
  const tpl = document.getElementById('copy');
  if (tpl) tpl.content.querySelectorAll('[data-k]').forEach((el) => { copy[el.dataset.k] = el.textContent.trim(); });
  // T('thrLeft', { amount: '12.00' }) -> the string with {amount} replaced.
  IWD.T = (key, vars) => String(copy[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m));
  IWD.list = (key, sep = '|') => IWD.T(key).split(sep).map((s) => s.trim());
  // Arabic counts: 1, 2, 3-10, 11+. English uses count_1 and count_few/count_many with the same wording.
  IWD.count = (n) => IWD.T(n === 1 ? 'count_1' : n === 2 ? 'count_2' : n <= 10 ? 'count_few' : 'count_many', { n });

  // ---- Money. Prices in js/data.js are examples. METAPHOR HOOK: currency, decimals and position come from the content file.
  const dec = Number(copy.decimals || 3), cur = copy.currency || '', before = copy.currencyBefore === '1';
  IWD.fix = (n) => Number(n).toFixed(dec);
  IWD.money = (n) => (before ? `${cur}${IWD.fix(n)}` : `${IWD.fix(n)} ${cur}`);

  // ---- Fonts for canvas drawing (covers, the bag, the price tag): the same faces as the page.
  IWD.font = {
    display: () => IWD.css('--font-display') || 'sans-serif',
    body: () => IWD.css('--font-body') || 'sans-serif',
  };

  // ---- Adaptive quality: if the page holds under 45 fps for 3 seconds, the 3D layers step down
  // (pixel ratio, then shadows). Sampled only while something animates.
  const quality = (IWD.quality = {
    level: 2, low: 0, listeners: [], frames: 0, t0: 0,
    onChange(fn) { this.listeners.push(fn); },
    tick(now) {
      if (!this.t0) this.t0 = now;
      this.frames++;
      if (now - this.t0 < 1000) return;
      const fps = (this.frames * 1000) / (now - this.t0); this.frames = 0; this.t0 = now; IWD.fps = fps;
      if (fpsEl) fpsEl.textContent = fps.toFixed(0) + ' fps / q' + this.level;
      if (document.hidden) return;
      if (fps < 45) this.low++; else this.low = Math.max(0, this.low - 1);
      if (this.low >= 3 && this.level > 0) { this.level--; this.low = 0; this.listeners.forEach((f) => f(this.level)); }
    },
  });
  IWD.fps = 60;

  // Debug overlay: add ?debug to the address.
  let fpsEl = null;
  if (env.debug) {
    fpsEl = document.createElement('div');
    fpsEl.style.cssText = 'position:fixed;top:48px;inset-inline-start:8px;z-index:999;padding:4px 8px;font:12px/1 monospace;background:#000a;color:#9f9;border-radius:6px;direction:ltr';
    addEventListener('DOMContentLoaded', () => document.body.appendChild(fpsEl));
  }

  // ---- Arabic-aware search normalisation: hamza forms, ta marbuta, alef maqsura, diacritics, tatweel, Arabic-Indic digits.
  const DIAC = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
  IWD.normalize = (v) => String(v ?? '').normalize('NFKC').replace(DIAC, '')
    .replace(/[آأإٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه').replace(/[ىی]/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
})();
