// main.js: the screens, the cart, the moments, and the mockup chrome. window.__mockup is what tools/record.mjs drives.
// Every moment has three versions: WebGL (IWD.three), no-WebGL (designed 2D still) and reduced motion (final state, no travel).
(function () {
  'use strict';
  const IWD = window.IWD, env = IWD.env, $ = IWD.$, $$ = IWD.$$, esc = IWD.esc, T = IWD.T, wait = IWD.wait, money = IWD.money;
  const { CATS, PRODUCTS, SUBSTITUTE, byId, FREE_FROM, FEE, PAST_ORDERS } = IWD.data;
  const RM = env.RM, sound = IWD.sound, BC = IWD.barcode;
  const html = document.documentElement, BRAND = document.title;

  const state = { cart: new Map(), screen: null, slot: 0, ordered: false, subDecided: false };
  const thumbs = new Map();
  let S3 = null, lane = null, overlay = null, route = null;

  // A polite live region for things that change without navigation (adds, scans).
  const live = document.createElement('p'); live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); document.body.appendChild(live);
  const say = (msg) => { live.textContent = ''; setTimeout(() => (live.textContent = msg), 30); };
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 2400); }

  /* ---------- Words revealed whole by the scan line (never letters). Child elements (the accent word) count as one word. ---------- */
  function splitWords(el) {
    if (el.dataset.split) return;
    let i = 0;
    Array.from(el.childNodes).forEach((node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const s = document.createElement('span'); s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = part; frag.appendChild(s);
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1) { node.classList.add('w'); node.style.setProperty('--i', i++); }
    });
    el.dataset.split = '1';
  }
  // Cards are scanned into view when they enter the viewport; headings and paragraphs rise.
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      const t = e.target;
      if (t.classList.contains('pc')) { t.classList.add('scanning'); setTimeout(() => t.classList.remove('reveal', 'scanning'), 760); }
      else t.classList.add('is-in');
      io.unobserve(t);
    }
  }, { threshold: 0.25 });
  function observe(root) {
    for (const el of $$('[data-words], .rise, .pc.reveal', root)) {
      if (RM) { el.classList.add('is-in'); el.classList.remove('reveal'); continue; }
      io.observe(el);
    }
  }

  /* ---------- Product face: a 3D snapshot, a barcode skeleton while it renders, or a typographic cover without WebGL ---------- */
  const LIGHT = ['#FFC83D', '#2ED5A9', '#D19A35'];
  function face(p) {
    const t = thumbs.get(p.id);
    if (t) return `<img src="${t}" alt="" loading="lazy">`;
    if (S3) return `<span class="skel" data-thumb="${p.id}"></span>`;
    const flat = p.kind !== 'book';
    return `<span class="cov ${LIGHT.includes(p.color) ? 'light' : ''} ${flat ? 'flat' : ''}" style="--c:${p.color}">${esc(p.name)}</span>`;
  }
  // Render the thumbnails a few per frame, then swap every skeleton for its image.
  async function buildThumbs() {
    const all = [...PRODUCTS, SUBSTITUTE];
    for (let i = 0; i < all.length; i++) {
      try { thumbs.set(all[i].id, S3.snapshot(all[i])); } catch (e) { console.warn(e); }
      if (i % 3 === 2) await new Promise((r) => setTimeout(r, 0));
    }
    $$('.skel[data-thumb]').forEach((s) => { const t = thumbs.get(s.dataset.thumb); if (t) s.outerHTML = `<img src="${t}" alt="">`; });
  }

  /* ---------- The cart ---------- */
  const qty = (id) => state.cart.get(id) || 0;
  const subtotal = () => { let a = 0; state.cart.forEach((n, id) => (a += byId(id).price * n)); return a; };
  const count = () => { let a = 0; state.cart.forEach((n) => (a += n)); return a; };
  function cartTarget() {
    const bar = $('#cartbar');
    const el = !bar.hidden ? $('.cb-count', bar) : $('#mastCart');
    const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  // One product into the cart: beep, fly in 3D to the cart, land with a thud, the bar squashes, a +1 sticker.
  async function add(id, from, { silent = false } = {}) {
    const p = byId(id);
    if (count() === 0 && state.screen !== 'checkout') { $('#cartbar').hidden = false; await wait(30); }
    sound.beep();
    if (overlay && from && !RM) await overlay.fly(p, from, cartTarget());
    state.cart.set(id, qty(id) + 1);
    sound.drop();
    updateCart(true);
    if (!silent) { slap('+1'); say(T('added', { name: p.name })); }
  }
  function setQty(id, n) { if (n <= 0) state.cart.delete(id); else state.cart.set(id, n); updateCart(false); }
  function slap(text) {
    const s = $('#sticker'); s.textContent = text;
    s.classList.remove('slap'); void s.offsetWidth; s.classList.add('slap'); sound.slap();
    if (RM) setTimeout(() => s.classList.remove('slap'), 1400);
  }
  // The free-delivery threshold, drawn as a barcode that fills. METAPHOR HOOK
  const thrHTML = (sub) => {
    const left = FREE_FROM - sub;
    return `<span class="bars" style="--p:${Math.min(1, sub / FREE_FROM)}"><i></i></span><span>${left > 0 ? esc(T('thrLeft', { amount: money(left) })) : esc(T('thrDone'))}</span>`;
  };
  function updateCart(bump) {
    const n = count(), sub = subtotal();
    $('#cartbar').hidden = n === 0 || state.screen === 'checkout';
    $('#cbCount').textContent = n; $('#mastCount').textContent = n;
    $('#cbTotal').textContent = money(sub);
    $('#cbThr').innerHTML = thrHTML(sub);
    if (bump && !RM) {
      for (const [sel, cls] of [['#cartbar', 'squash'], ['#mastCart', 'bump']]) { const el = $(sel); el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
    }
    for (const el of $$('[data-act]')) renderAct(el);
    if (state.screen === 'checkout') renderCheckout();
  }
  function renderAct(el) {
    const id = el.dataset.act, n = qty(id), p = byId(id);
    el.innerHTML = !n
      ? `<button class="add" type="button" data-add="${id}" aria-label="${esc(T('add', { name: p.name }))}"><svg class="ic"><use href="#i-plus"/></svg></button>`
      : `<div class="stepper" role="group" aria-label="${esc(T('qty', { n }))}"><button type="button" data-inc="${id}" aria-label="${esc(T('inc', { name: p.name }))}"><svg class="ic"><use href="#i-plus"/></svg></button><output class="num">${n}</output><button type="button" data-dec="${id}" aria-label="${esc(T('dec', { name: p.name }))}"><svg class="ic"><use href="#i-minus"/></svg></button></div>`;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-add]');
    if (a) {
      const card = a.closest('.pc, .res, .line, .scf');
      const src = (card && card.querySelector('img, .cov, .skel')) || a, r = src.getBoundingClientRect();
      add(a.dataset.add, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      return;
    }
    const inc = e.target.closest('[data-inc]');
    if (inc) { sound.beep(); setQty(inc.dataset.inc, qty(inc.dataset.inc) + 1); return; }
    const dec = e.target.closest('[data-dec]');
    if (dec) { sound.pop(); setQty(dec.dataset.dec, qty(dec.dataset.dec) - 1); }
  });

  /* ---------- Screens ---------- */
  const SCREENS = ['home', 'search', 'checkout', 'track', 'orders'];
  const onEnter = {};
  function show(name) {
    for (const d of $$('dialog[open]')) d.close();
    $('#confirm').hidden = true;
    for (const s of SCREENS) $('#s-' + s).hidden = s !== name;
    state.screen = name; document.body.dataset.screen = name;
    $$('#demo [data-go]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === name)));
    try { history.replaceState(null, '', location.pathname + location.search + '#' + name); } catch (e) { /* some browsers refuse this on file:// */ }
    updateCart(false);
    observe($('#s-' + name));
    onEnter[name] && onEnter[name]();
  }
  function go(name) {
    if (!SCREENS.includes(name)) return Promise.resolve();
    if (name === state.screen) { scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); return Promise.resolve(); }
    return IWD.transition(() => { show(name); scrollTo(0, 0); });
  }
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
    if (e.target.closest('[data-scan]')) { e.preventDefault(); openScanner(); }
  });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); go('search'); } });

  /* =====================================================================
     Home: the lane, the live receipt, categories as price tags, reorder, the grid, the seasonal burst
     ===================================================================== */
  function card(p) {
    return `<article class="pc ${RM ? '' : 'reveal'}" data-id="${p.id}">
      ${p.popular ? `<span class="pc-pop">${esc(T('popular'))}</span>` : ''}
      <div class="pc-face">${face(p)}<i class="laser" aria-hidden="true"></i></div>
      <div><p class="pc-name">${esc(p.name)}</p>${p.by ? `<p class="pc-by">${esc(p.by)}</p>` : ''}</div>
      <div class="pc-row"><span class="pc-price num">${money(p.price)}</span><span data-act="${p.id}"></span></div></article>`;
  }
  const orderTotal = (o) => o.items.reduce((a, [id, n]) => a + byId(id).price * n, 0);
  function receiptHTML(o) {
    const n = o.items.reduce((a, [, k]) => a + k, 0);
    return `<article class="rc" data-order="${o.id}">
      <div><p class="rc-t">${esc(T('orderOn', { day: IWD.data.PAST_DAYS[o.day] }))}</p><p class="rc-s"><span class="num">${esc(IWD.count(n))}</span> · <span class="num">${money(orderTotal(o))}</span></p>
      <div class="rc-items">${o.items.map(([id]) => face(byId(id))).join('')}</div></div>
      <div class="rc-side">${BC.svg('2902' + o.id + '000', { h: 34 })}<button class="btn btn-inverse" type="button" data-again="${o.id}">${esc(T('reorder'))}</button></div></article>`;
  }
  function renderHome() {
    $('#cats').innerHTML = CATS.map((c, i) => `<button class="tag" type="button" style="--hue:${c.hue};--tink:${c.ink}" data-cat="${c.id}">${BC.svg('21011045' + (1000 + i * 37), { h: 30, digits: false })}<b>${esc(c.name)}</b><span>${esc(c.sub)}</span></button>`).join('');
    $$('.tag').forEach((t) => t.addEventListener('click', async () => { await go('search'); const q = CATS.find((c) => c.id === t.dataset.cat).name; $('#q').value = q; runSearch(q); }));
    $('#againCard').innerHTML = receiptHTML(PAST_ORDERS[0]);
    $('#popGrid').innerHTML = PRODUCTS.filter((p) => p.popular).concat(PRODUCTS.filter((p) => !p.popular).slice(0, 2)).map(card).join('');
    const sl = IWD.data.SEASON_LIST;
    $('#seasonList').innerHTML = sl.map((id) => `<figure>${face(byId(id))}</figure>`).join('');
    $('#seasonTotal').textContent = money(sl.reduce((a, id) => a + byId(id).price, 0));
    for (const el of $$('[data-act]')) renderAct(el);
  }
  // The live receipt prints one line per scan.
  function onScan(p, quiet) {
    if (!quiet) sound.beep();
    const t = $('#ticker'), li = document.createElement('li');
    li.innerHTML = `<span>${esc(p.name)}</span><b class="num">${IWD.fix(p.price)}</b>`;
    t.prepend(li);
    while (t.children.length > 6) t.lastElementChild.remove();
  }
  // No WebGL: the lane as a designed still. METAPHOR HOOK
  function laneFallback() {
    const f = $('#laneFallback'); f.hidden = false;
    const books = PRODUCTS.filter((p) => p.kind === 'book').concat(PRODUCTS.filter((p) => p.kind === 'notebook'));
    f.innerHTML = `<div class="lf-belt"></div><div class="lf-row">${books.slice(0, 5).map((p) => `<button class="cov ${LIGHT.includes(p.color) ? 'light' : ''} ${p.kind !== 'book' ? 'flat' : ''}" type="button" data-add="${p.id}" style="--c:${p.color}" aria-label="${esc(T('add', { name: p.name }))}">${esc(p.name)}</button>`).join('')}</div>
      <i class="lf-laser" aria-hidden="true"></i><span class="lf-tag num" aria-hidden="true">${money(books[1].price)}</span><span class="lf-bag" aria-hidden="true">${esc(BRAND)}</span>`;
    $('#lane').hidden = true;
  }
  // The seasonal burst: the list explodes upward in 3D, then every item flies into the cart.
  $('#seasonAdd').addEventListener('click', async (e) => {
    const r = e.currentTarget.getBoundingClientRect(), from = { x: r.left + r.width / 2, y: r.top };
    const list = IWD.data.SEASON_LIST;
    if (overlay && !RM) { overlay.burst(from, list.map(byId).concat([byId('sticky'), byId('colors')]), env.phone() ? 18 : 28); sound.chime(); }
    for (let i = 0; i < list.length; i++) {
      if (i) await wait(110);
      add(list[i], overlay && !RM ? { x: from.x + (i - 2.5) * 30, y: from.y } : null, { silent: true });
    }
    await wait(900);
    slap('+' + list.length); toast(T('seasonToast')); say(T('seasonToast'));
  });

  /* =====================================================================
     Search and the scanner sheet
     ===================================================================== */
  // Highlight matching WHOLE words (split on spaces, never into letters).
  function hl(text, terms) {
    return String(text).split(/(\s+)/).map((part) => { const n = IWD.normalize(part); return terms.length && n && terms.some((t) => n.includes(t)) ? `<mark>${esc(part)}</mark>` : esc(part); }).join('');
  }
  function runSearch(q) {
    const terms = IWD.normalize(q).split(' ').filter(Boolean);
    const digits = String(q).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[^\d]/g, '');
    let hits = [];
    // All digits (4+): match the EAN-13. Otherwise every term must appear in name, author or category.
    if (digits.length >= 4 && digits.length === String(q).replace(/[\s-]/g, '').length) hits = PRODUCTS.filter((p) => BC.full(p.ean).includes(digits));
    else if (terms.length) hits = PRODUCTS.filter((p) => { const hay = IWD.normalize(`${p.name} ${p.by || ''} ${CATS.find((c) => c.id === p.cat).name}`); return terms.every((t) => hay.includes(t)); });
    $('#qClear').hidden = !q;
    $('#sCount').textContent = !q ? '' : hits.length ? IWD.count(hits.length) : T('noResults', { q });
    $('#results').innerHTML = hits.map((p, i) => `<li class="res" style="--i:${i}">${face(p)}<div><p class="res-n">${hl(p.name, terms)}</p><p class="res-s">${p.by ? esc(p.by) + ' · ' : ''}${esc(CATS.find((c) => c.id === p.cat).name)}${digits.length >= 4 ? ` · <span class="num" dir="ltr">${BC.full(p.ean)}</span>` : ''}</p></div><div class="res-r"><span class="res-p num">${money(p.price)}</span><span data-act="${p.id}"></span></div></li>`).join('');
    for (const el of $$('#results [data-act]')) renderAct(el);
  }
  $('#q').addEventListener('input', () => runSearch($('#q').value));
  $('#qClear').addEventListener('click', () => { $('#q').value = ''; runSearch(''); $('#q').focus(); });
  $('#heroSearch').addEventListener('submit', async (e) => { e.preventDefault(); const v = $('#heroQ').value; await go('search'); $('#q').value = v; runSearch(v); });
  onEnter.search = () => {
    const recent = IWD.list('recent').concat([BC.full(byId(IWD.data.SCAN_DEMO).ean)]);
    $('#sRecent').innerHTML = recent.map((r) => `<button type="button" ${/^\d+$/.test(r) ? 'dir="ltr"' : ''}>${esc(r)}</button>`).join('');
    $$('#sRecent button').forEach((b) => b.addEventListener('click', () => { $('#q').value = b.textContent; runSearch(b.textContent); }));
    if (!$('#q').value) { $('#q').value = recent[0]; }
    runSearch($('#q').value);
  };

  const scanner = $('#scanner');
  let scanTimer;
  // A mocked camera: the viewfinder laser sweeps, then "finds" the demo book. METAPHOR HOOK: wire a real decoder here.
  function openScanner() {
    const p = byId(IWD.data.SCAN_DEMO);
    $('#vf').classList.remove('found');
    $('#vfBook').style.setProperty('--bc', p.color);
    $('#vfBook').innerHTML = `<div class="lbl">${BC.svg(p.ean, { h: 40 })}</div>`;
    $('#scFound').innerHTML = '';
    scanner.showModal();
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      $('#vf').classList.add('found'); sound.ok();
      $('#scFound').innerHTML = `<div class="scf">${face(p)}<div><b>${esc(p.name)}</b><span>${esc(p.by)} · <span class="num">${money(p.price)}</span></span></div><button class="btn btn-accent" type="button" id="scAdd">${esc(T('scanAdd'))} · <span class="num">${money(p.price)}</span></button></div>`;
      $('#scAdd').focus();
      $('#scAdd').addEventListener('click', async () => {
        const r = $('#scFound img, #scFound .cov, #scFound .skel').getBoundingClientRect();
        scanner.close();
        await add(p.id, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      });
    }, RM ? 300 : 1700);
  }
  scanner.addEventListener('close', () => clearTimeout(scanTimer));
  $('#scX').addEventListener('click', () => scanner.close());
  $('#scType').addEventListener('click', async () => { scanner.close(); if (state.screen !== 'search') await go('search'); $('#q').value = ''; runSearch(''); $('#q').placeholder = T('typeCode'); $('#q').focus(); });

  /* =====================================================================
     Cart and checkout on one page
     ===================================================================== */
  function renderCheckout() {
    const items = Array.from(state.cart.entries());
    const sub = subtotal(), fee = sub > 0 && sub < FREE_FROM ? FEE : 0;
    const th = $('#thresh');
    th.hidden = !items.length;
    th.className = 'thresh' + (sub >= FREE_FROM ? ' ok' : '');
    th.innerHTML = thrHTML(sub);
    // Empty state: the belt idles under the laser, with the two ways to fill it.
    $('#lines').innerHTML = items.length
      ? items.map(([id]) => { const p = byId(id); return `<li class="line">${face(p)}<div><b>${esc(p.name)}</b><span class="num">${money(p.price)}</span></div><span data-act="${id}"></span></li>`; }).join('')
      : `<li class="empty"><span class="empty-belt" aria-hidden="true"></span><p>${esc(T('emptyCart'))}</p><span class="acts"><button class="btn btn-accent" type="button" data-go="search">${esc(T('emptySearch'))}</button><button class="btn btn-line" type="button" data-scan>${esc(T('scanAdd'))}</button></span></li>`;
    for (const el of $$('#lines [data-act]')) renderAct(el);
    $('#sum').innerHTML = `<div><dt>${esc(T('subtotal'))}</dt><dd class="num">${money(sub)}</dd></div><div><dt>${esc(T('delivery'))}</dt><dd class="${fee ? 'num' : 'onus'}">${fee ? money(fee) : esc(T('free'))}</dd></div><div class="total"><dt>${esc(T('total'))}</dt><dd class="num">${money(sub + fee)}</dd></div>`;
    $('#payBtn').innerHTML = `${esc(T('pay'))} <span class="num">${money(sub + fee)}</span>`;
  }
  const slotList = () => IWD.list('slots', ';').map((s) => s.split('|'));
  function renderSlots() {
    $('#slots').innerHTML = slotList().map(([day, time], i) => `<button class="slot" type="button" role="radio" aria-checked="${i === state.slot}" tabindex="${i === state.slot ? 0 : -1}" data-slot="${i}">${i === 0 ? `<span class="fast">${esc(T('fastest'))}</span>` : ''}<b class="num">${esc(time)}</b><span>${esc(day)}</span></button>`).join('');
    $$('.slot').forEach((b) => b.addEventListener('click', () => { state.slot = Number(b.dataset.slot); renderSlots(); sound.pop(); $(`.slot[data-slot="${state.slot}"]`).focus(); }));
  }
  // Arrow keys move the radio selection (mirrored in RTL).
  $('#slots').addEventListener('keydown', (e) => {
    const k = { ArrowRight: env.rtl ? -1 : 1, ArrowLeft: env.rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!k) return; e.preventDefault();
    const n = slotList().length; state.slot = (state.slot + k + n) % n; renderSlots(); $(`.slot[data-slot="${state.slot}"]`).focus();
  });
  onEnter.checkout = () => { renderCheckout(); renderSlots(); };
  // Error: the scan is rejected (red line across the button, a short shake, two low pulses). METAPHOR HOOK
  function reject(msg, field) {
    $('#coErr').textContent = msg; sound.reject();
    const b = $('#payBtn'); b.classList.remove('reject'); void b.offsetWidth; if (!RM) b.classList.add('reject');
    $$('#fName, #fEmail').forEach((f) => f.removeAttribute('aria-invalid'));
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }
  $('#payBtn').addEventListener('click', async () => {
    const name = $('#fName'), email = $('#fEmail');
    if (!count()) return reject(T('errEmpty'));
    if (!name.value.trim()) return reject(T('errName'), name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) return reject(T('errEmail'), email);
    $('#coErr').textContent = ''; $$('#fName, #fEmail').forEach((f) => f.removeAttribute('aria-invalid'));
    await confirmMoment();
  });

  /* ---------- The ceremony: the receipt prints from the slot in steps, then its tail curls ---------- */
  async function confirmMoment() {
    const items = Array.from(state.cart.entries());
    const sub = subtotal(), fee = sub >= FREE_FROM ? 0 : FEE;
    const [day, time] = slotList()[state.slot] || ['', ''];
    const segs = [
      `<p class="rh">${esc(BRAND)}</p><p class="rs">${esc(T('receiptOrder'))} · ${esc(day)} ${esc(time)}</p>`,
      ...items.map(([id, n]) => `<div class="rl"><span>${esc(byId(id).name)}${n > 1 ? ` × <span class="num">${n}</span>` : ''}</span><b class="num">${IWD.fix(byId(id).price * n)}</b></div>`),
      `<div class="rl"><span>${esc(T('delivery'))}</span><b>${fee ? IWD.fix(fee) : esc(T('free'))}</b></div>`,
      `<div class="rt"><span>${esc(T('total'))}</span><span class="num">${money(sub + fee)}</span></div>`,
      `<div class="rbc">${BC.svg(IWD.data.ORDER_BARCODE, { h: 46 })}</div>`,
      `<div class="rend"></div>`,
    ];
    // Each segment carries the ones after it, so rotating the last three makes the paper curl.
    const nest = segs.reduceRight((inner, s, i) => `<div class="rseg" data-i="${i}"><div class="rin">${s}</div>${inner}</div>`, '');
    const rc = $('#receipt'); rc.innerHTML = nest;
    const cf = $('#confirm'), h = $('.cf-h span');
    splitWords(h); h.classList.remove('is-in');
    cf.hidden = false;
    const last = $$('.rseg', rc).slice(-3);
    if (RM) {
      rc.style.transform = 'none'; h.classList.add('is-in');
      last.forEach((s, i) => (s.style.transform = `rotateX(${10 + i * 8}deg)`));
    } else {
      sound.print();
      // The feed: 1.7 s in 18 steps, like a thermal printer (fast, pause, fast).
      const feed = rc.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(-55%)', offset: 0.35 }, { transform: 'translateY(-30%)', offset: 0.6 }, { transform: 'translateY(0)' }], { duration: 1700, easing: 'steps(18, end)', fill: 'forwards' });
      await feed.finished;
      sound.chime();
      last.forEach((s, i) => s.animate([{ transform: 'rotateX(0)' }, { transform: `rotateX(${10 + i * 8}deg)` }], { duration: 900, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards', delay: i * 40 }));
      h.classList.add('is-in');
      if (overlay) { const r = $('.cf-h').getBoundingClientRect(); overlay.burst({ x: r.left + r.width / 2, y: r.top }, ['sticky', 'pencils', 'eraser', 'grid'].map(byId), env.phone() ? 12 : 18); }
    }
    $('#cfTrack').focus({ preventScroll: true });
    state.ordered = true;
    state.cart.clear(); updateCart(false);
  }
  const closeConfirm = (to) => { $('#confirm').hidden = true; return go(to); };
  $('#cfTrack').addEventListener('click', () => closeConfirm('track'));
  $('#cfShop').addEventListener('click', () => closeConfirm('home'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#confirm').hidden) closeConfirm('home'); });

  /* =====================================================================
     Tracking and the substitution stamp
     ===================================================================== */
  let minTimer;
  function renderStations(k, p) {
    $('#stations').innerHTML = IWD.list('stages').map((s, i) => `<li class="st ${i < k ? 'done' : i === k ? 'now' : ''}" ${i === k ? 'aria-current="step"' : ''}><span class="bars" style="--p:${i < k ? 1 : i === k ? p : 0}"><i></i></span>${esc(s)}</li>`).join('');
  }
  function renderSubs() {
    if (state.subDecided) return;
    const o = byId('colors'), n = SUBSTITUTE;
    $('#subs').innerHTML = `<div class="sub-card ${RM ? '' : 'scan'}">
      <div class="sub-top"><h2 class="sub-h" id="subsH">${esc(T('subH'))}</h2><span class="sub-dl"><span class="bars" style="--p:.62"><i></i></span>${esc(T('subBefore'))}</span></div>
      <p class="sub-p">${esc(T('subP'))}</p>
      <div class="sub-pair"><div class="sub-item old">${face(o)}<div><small>${esc(T('subOld'))}</small><b>${esc(o.name)}</b></div></div><span class="sub-arrow" aria-hidden="true">←</span>
      <div class="sub-item new">${face(n)}<div><small>${esc(T('subNew'))}</small><b>${esc(n.name)}</b></div></div></div>
      <div class="sub-acts"><button class="btn btn-accent" type="button" id="subOk" data-ceremony-trigger>${esc(T('subOk'))}</button><button class="btn btn-line" type="button" id="subOther">${esc(T('subOther'))}</button><button class="link" type="button" id="subRemove">${esc(T('subRemove'))}</button></div></div>`;
    $('#subOk').addEventListener('click', () => decide(T('subDoneOk', { name: n.name })));
    $('#subOther').addEventListener('click', () => toast(T('subOthers')));
    $('#subRemove').addEventListener('click', () => decide(T('subDoneRemove')));
  }
  // The decision is stamped «تم», like a cashier's stamp on a slip. METAPHOR HOOK
  function decide(msg) {
    state.subDecided = true;
    sound.ok(); sound.slap();
    $('.sub-acts').outerHTML = `<div class="sub-done" tabindex="-1"><span class="stamp-ok">${esc(T('stamp'))}</span><span>${esc(msg)}</span></div>`;
    $('.sub-done').focus(); toast(T('subToast'));
  }
  function initRoute() {
    if (route || !S3) return;
    try {
      route = new S3.RouteMap($('#map'), { land: IWD.data.LAND, island: IWD.data.ISLAND, far: IWD.data.FAR, route: IWD.data.ROUTE, labels: (m) => [[$('#mlA'), m.pinA], [$('#mlB'), m.pinB]], brand: BRAND });
    } catch (e) { console.warn(e); route = null; }
  }
  // No WebGL: the same coast and route as a flat SVG still.
  function mapFallback() {
    const f = $('#mapFallback'); f.hidden = false; $('#map').hidden = true; $('#mlA').hidden = true; $('#mlB').hidden = true;
    const P = (pts, close) => pts.map(([x, z], i) => `${i ? 'L' : 'M'}${((x + 10) * 40).toFixed(1)},${((z + 6.5) * 40).toFixed(1)}`).join(' ') + (close ? 'Z' : '');
    const R = IWD.data.ROUTE, a = R[0], b = R[R.length - 1], X = (x) => (x + 10) * 40, Z = (z) => (z + 6.5) * 40;
    // City blocks: the same seeded scatter as the 3D map, drawn as small squares.
    const land = IWD.data.LAND, inside = (x, z) => { let ins = false; for (let i = 0, j = land.length - 1; i < land.length; j = i++) { const [xi, zi] = land[i], [xj, zj] = land[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins; } return ins; };
    let seed = 11, blocks = '';
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0, g = 0; n < 160 && g < 8000; g++) {
      const x = -10 + rnd() * 18, z = -4.6 + rnd() * 10, s = 0.22 + rnd() * 0.22;
      if (!inside(x, z) || !inside(x + 0.4, z - 0.4) || R.some(([rx, rz]) => Math.hypot(rx - x, rz - z) < 0.5)) continue;
      blocks += `<rect x="${X(x).toFixed(1)}" y="${Z(z).toFixed(1)}" width="${(s * 40).toFixed(1)}" height="${(s * 40).toFixed(1)}" rx="2"/>`; n++;
    }
    f.innerHTML = `<svg viewBox="0 0 720 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="720" height="480" style="fill:var(--map-sea)"/>
      ${[IWD.data.LAND, IWD.data.ISLAND, IWD.data.FAR].map((p) => `<path d="${P(p, true)}" style="fill:var(--map-land)"/>`).join('')}
      <g style="fill:var(--map-block);opacity:.85">${blocks}</g>
      <path d="${P(R)}" fill="none" style="stroke:var(--map-ghost)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${P(R)}" fill="none" style="stroke:var(--accent)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset=".38"/>
      <circle cx="${X(a[0])}" cy="${Z(a[1])}" r="11" style="fill:var(--accent)"/><circle cx="${X(b[0])}" cy="${Z(b[1])}" r="11" style="fill:var(--text)"/>
      <text x="${X(a[0])}" y="${Z(a[1]) - 22}" text-anchor="middle" style="fill:var(--text);font:700 18px var(--font-body)">${esc($('#mlA').textContent)}</text>
      <text x="${X(b[0])}" y="${Z(b[1]) - 22}" text-anchor="middle" style="fill:var(--text);font:700 18px var(--font-body)">${esc($('#mlB').textContent)}</text></svg>`;
  }
  onEnter.track = () => {
    renderStations(1, 0.2);
    if (!S3) mapFallback(); else initRoute();
    if (!state.subDecided) $('#subs').innerHTML = '';
    let m = 18; $('#trMin').textContent = T('minutes', { n: m });
    if (route) { route.set(0.38, true); if (RM) { route.set(0.62, true); route.freeze(); } }
    setTimeout(() => { renderStations(2, 0.55); if (route && !RM) route.set(0.62); }, RM ? 0 : 900);
    setTimeout(renderSubs, RM ? 0 : 1600);
    clearInterval(minTimer);
    minTimer = setInterval(() => {
      if (state.screen !== 'track' || m <= 11) return; // Arabic: 11+ keeps the singular noun after the number
      m--; $('#trMin').textContent = T('minutes', { n: m });
      if (route && !RM) route.set(Math.min(0.9, route.target + 0.05));
    }, 5000);
  };

  /* =====================================================================
     Orders: past receipts with real EAN-13 barcodes; reorder from a receipt
     ===================================================================== */
  onEnter.orders = () => { $('#receipts').innerHTML = PAST_ORDERS.map(receiptHTML).join(''); };
  let againOrder = null;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-again]'); if (!b) return;
    againOrder = PAST_ORDERS.find((o) => o.id === b.dataset.again); againOrder.from = b.closest('.rc');
    $('#agList').innerHTML = againOrder.items.map(([id, n]) => { const p = byId(id); return `<li><label><input type="checkbox" checked data-id="${id}" data-n="${n}">${face(p)}<b>${esc(p.name)}${n > 1 ? ` × <span class="num">${n}</span>` : ''}</b><span class="num">${money(p.price * n)}</span></label></li>`; }).join('');
    $('#againSheet').showModal();
  });
  $('#agAdd').addEventListener('click', async () => {
    const chosen = $$('#agList input:checked').map((i) => [i.dataset.id, Number(i.dataset.n)]);
    $('#againSheet').close();
    const faces = $$('.rc-items > *', againOrder.from);
    let k = 0;
    for (const [id, n] of chosen) {
      for (let j = 0; j < n; j++) {
        const el = faces[againOrder.items.findIndex(([x]) => x === id)] || againOrder.from, r = el.getBoundingClientRect();
        add(id, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, { silent: true });
        k++; await wait(140);
      }
    }
    await wait(800);
    slap('+' + k); toast(T('againToast', { n: IWD.count(k) })); say(T('againToast', { n: IWD.count(k) }));
  });

  /* =====================================================================
     Mockup chrome: night, phone preview, sound (off by default), replay
     ===================================================================== */
  const themeBtn = $('#themeBtn');
  function setTheme(t) {
    html.dataset.theme = t; themeBtn.setAttribute('aria-pressed', String(t === 'night'));
    if (route) route.theme();
  }
  themeBtn.addEventListener('click', () => setTheme(html.dataset.theme === 'night' ? 'day' : 'night'));
  $('#soundBtn').addEventListener('click', (e) => {
    const on = sound.toggle(), b = e.currentTarget;
    b.setAttribute('aria-pressed', String(on)); $('use', b).setAttribute('href', on ? '#i-sound' : '#i-mute');
    if (on) sound.beep();
  });
  $('#replayBtn').addEventListener('click', () => location.reload());
  const deviceBtn = $('#deviceBtn'), device = $('#device'), frame = $('#deviceFrame');
  function toggleDevice(force) {
    const on = force ?? device.hidden; device.hidden = !on; deviceBtn.setAttribute('aria-pressed', String(on));
    if (on) { const u = new URL(location.href); u.searchParams.set('embed', '1'); u.searchParams.set('theme', html.dataset.theme); u.hash = state.screen; frame.src = u.href; } else frame.removeAttribute('src');
  }
  deviceBtn.addEventListener('click', () => toggleDevice());
  device.addEventListener('click', (e) => { if (e.target === device) toggleDevice(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !device.hidden) toggleDevice(false); });

  /* =====================================================================
     Start (after fonts, so canvas covers and measured text use the real faces)
     ===================================================================== */
  async function boot() {
    for (const el of $$('[data-words]')) splitWords(el);
    $$('.hero .rise').forEach((el, i) => el.style.setProperty('--d0', `${380 + i * 90}ms`));
    $('.hero-title .bd').style.setProperty('--d0', '140ms');
    try { if (document.fonts) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* system fonts */ }
    const asked = new URLSearchParams(location.search).get('theme');
    setTheme(asked === 'day' || asked === 'night' ? asked : matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night');
    for (const [id, n] of IWD.data.DEMO_CART) state.cart.set(id, n);
    if (IWD.three) {
      try {
        S3 = IWD.three;
        overlay = new S3.Overlay($('#fly'));
        lane = new S3.Lane($('#lane'), {
          products: PRODUCTS, priceText: money, reduced: RM, brand: BRAND, brandSub: T('bagSub'), onScan,
          onAdd: (p, from) => { add(p.id, from); $('#laneHint').style.opacity = '0'; },
        });
        lane.onLand = () => sound.drop();
      } catch (e) { console.warn('[mockup] WebGL could not start, showing the still version.', e); S3 = null; lane = null; overlay = null; }
    }
    if (!lane) laneFallback();
    // The still versions show a receipt that has already printed a few lines.
    if (RM || !lane) PRODUCTS.slice(0, 3).reverse().forEach((p) => onScan(p, true));
    renderHome();
    const start = (location.hash || '#home').slice(1);
    show(SCREENS.includes(start) ? start : 'home');
    $('#hero').classList.add('is-in');
    $$('#hero [data-words], #hero .rise').forEach((el) => el.classList.add('is-in'));
    html.dataset.ready = '1';
    if (S3) setTimeout(buildThumbs, RM ? 0 : 900);
  }
  const ready = boot();

  window.__mockup = {
    go, ready, screens: SCREENS, add,
    get current() { return state.screen; }, get fps() { return IWD.fps; },
    get gl() { return !!lane; }, get rm() { return RM; }, get quality() { return IWD.quality.level; },
    lane: () => lane, route: () => route, openScanner,
  };
})();
