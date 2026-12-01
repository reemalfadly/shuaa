// scene3d.js: the scan line in three dimensions.
//   Lane      the hero: a checkout belt, a laser arch, real-shaped products, price tags, the bag that squashes as it catches.
//   Overlay   a full-screen layer: a product flies in 3D to the cart; the seasonal burst.
//   RouteMap  tracking: a stylised coastal city, a route that draws itself, a delivery scooter.
//   snapshot  product thumbnails rendered from the same 3D models (one look everywhere).
// Classic script: reads window.THREE (vendor/three.global.js). Without it, IWD.three stays undefined and main.js
// shows the designed no-WebGL version.
(function () {
  'use strict';
  const IWD = window.IWD, env = IWD.env;
  if (env.noGL) return;
  const THREE = window.THREE;

  const MINT = new THREE.Color(IWD.css('--accent') || '#2ed5a9').getHex(); // METAPHOR HOOK: the laser color
  const GRAPHITE = new THREE.Color(IWD.css('--graphite') || '#1b2024').getHex();
  const hex = (name, fb) => new THREE.Color(IWD.css(name) || fb);

  /* ---------- Text on canvas textures (cached: drawing text and uploading it is the expensive part) ---------- */
  const texCache = new Map();
  function canvasTex(key, w, h, draw) {
    if (key && texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.direction = env.rtl ? 'rtl' : 'ltr'; draw(x, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (key) { t.userData.keep = true; texCache.set(key, t); }
    return t;
  }
  // Wrap a title into lines by whole words (never letters).
  function wrap(x, text, maxW) {
    const parts = String(text).split(' '), lines = []; let cur = '';
    parts.forEach((part) => { const t = cur ? cur + ' ' + part : part; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = part; } else cur = t; });
    if (cur) lines.push(cur);
    return lines;
  }
  const fD = () => IWD.font.display(), fB = () => IWD.font.body();
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0 }, o));
  const pagesTex = (vertical) => canvasTex('pages' + vertical, 128, 128, (x, w, h) => {
    x.fillStyle = '#fbfbf9'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9dcd6';
    for (let i = 0; i < 128; i += 3) vertical ? x.fillRect(i, 0, 1, h) : x.fillRect(0, i, w, 1);
  });
  function dispose(root) {
    root.traverse((o) => {
      if (!o.isMesh && !o.isSprite) return;
      if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
      [].concat(o.material).forEach((m) => { if (m.map && !m.map.userData.keep) m.map.dispose(); m.dispose(); });
    });
  }

  /* ---------- Products: one procedural model per kind. METAPHOR HOOK: add the kinds your catalogue needs. ---------- */
  function productMesh(p) {
    const g = new THREE.Group(), col = new THREE.Color(p.color), k = p.kind;
    const startX = (w, pad) => (env.rtl ? w - pad : pad);
    if (k === 'book') {
      const W = 0.82, H = 1.16, D = 0.2;
      const cover = canvasTex(p.id + ':cover', 512, 724, (x, w, h) => {
        x.fillStyle = p.color; x.fillRect(0, 0, w, h);
        const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.18)'); gr.addColorStop(0.12, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.12)');
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.fillStyle = p.ink || '#fff'; x.textAlign = 'start'; x.font = `800 70px ${fD()}`;
        wrap(x, p.name, w - 100).forEach((l, i) => x.fillText(l, startX(w, 50), 140 + i * 78));
        x.globalAlpha = 0.85; x.fillRect(50, h - 150, w - 100, 3); x.font = `600 34px ${fB()}`; x.fillText(p.by || '', startX(w, 50), h - 90);
      });
      const spine = canvasTex(p.id + ':spine', 64, 724, (x, w, h) => {
        x.fillStyle = p.color; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 6, h);
        x.save(); x.translate(w / 2 + 10, 40); x.rotate(Math.PI / 2); x.fillStyle = p.ink || '#fff'; x.font = `800 30px ${fD()}`; x.textAlign = 'left'; x.fillText(p.name, 0, 0); x.restore();
      });
      const pv = pagesTex(true), ph = pagesTex(false);
      const m = [mat(0xffffff, { map: spine }), mat(0xffffff, { map: pv }), mat(0xffffff, { map: ph }), mat(0xffffff, { map: ph }), mat(0xffffff, { map: cover, roughness: 0.6 }), mat(col)];
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); mesh.position.y = H / 2; g.add(mesh);
    } else if (k === 'notebook') {
      const W = 0.78, H = 1.04, D = 0.06;
      const front = canvasTex(p.id + ':front', 400, 534, (x, w, h) => {
        x.fillStyle = p.color; x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2;
        for (let i = 24; i < w; i += 24) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
        for (let j = 24; j < h; j += 24) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
        x.fillStyle = '#fff'; x.beginPath(); x.roundRect(40, 150, w - 80, 170, 18); x.fill();
        x.fillStyle = '#15191c'; x.textAlign = 'center'; x.font = `800 44px ${fD()}`;
        wrap(x, p.name, w - 120).forEach((l, i) => x.fillText(l, w / 2, 222 + i * 52));
      });
      const pe = pagesTex(false);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [mat(0xffffff, { map: pe }), mat(0xffffff, { map: pe }), mat(0xffffff, { map: pe }), mat(0xffffff, { map: pe }), mat(0xffffff, { map: front }), mat(col)]);
      mesh.position.y = H / 2; g.add(mesh);
      const ring = new THREE.TorusGeometry(0.035, 0.008, 6, 14), rm = mat(0xc9ced3, { metalness: 0.8, roughness: 0.3 });
      for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(ring, rm); r.rotation.y = Math.PI / 2; r.position.set(W / 2 - 0.01, 0.12 + i * 0.105, 0); g.add(r); }
    } else if (k === 'pencil' || k === 'pen') {
      const n = k === 'pencil' ? 3 : 2, sides = k === 'pencil' ? 6 : 16;
      for (let i = 0; i < n; i++) {
        const pg = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.2, sides), mat(col, { roughness: 0.45 })); body.rotation.z = Math.PI / 2; pg.add(body);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, sides), mat(k === 'pencil' ? 0xe8c79a : 0xdfe3e6)); tip.rotation.z = -Math.PI / 2; tip.position.x = 0.69; pg.add(tip);
        const lead = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 8), mat(0x22262a)); lead.rotation.z = -Math.PI / 2; lead.position.x = 0.79; pg.add(lead);
        if (k === 'pencil') {
          const fer = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.08, 16), mat(0xc8ccd0, { metalness: 0.9, roughness: 0.25 })); fer.rotation.z = Math.PI / 2; fer.position.x = -0.64; pg.add(fer);
          const er = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.1, 16), mat(0xf28aa0)); er.rotation.z = Math.PI / 2; er.position.x = -0.73; pg.add(er);
        } else {
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.34, 16), mat(0x1d3fb0)); cap.rotation.z = Math.PI / 2; cap.position.x = -0.5; pg.add(cap);
          const clip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.03), mat(0xd6dade, { metalness: 0.9, roughness: 0.2 })); clip.position.set(-0.5, 0.07, 0); pg.add(clip);
        }
        pg.position.set((i - (n - 1) / 2) * 0.06, 0.06 + i * 0.11, (i - (n - 1) / 2) * 0.12);
        pg.rotation.y = (i - 1) * 0.06;
        g.add(pg);
      }
    } else if (k === 'sticky') {
      [0xffc83d, 0xe8476f, 0x2ed5a9, 0x3d8bff, 0x7a54d8, 0xff8a3d].forEach((c, i) => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.58), mat(c, { roughness: 0.8 }));
        s.position.set(i * 0.012, 0.035 + i * 0.07, -i * 0.01); s.rotation.y = (i % 2 ? 1 : -1) * 0.05 * i; g.add(s);
      });
    } else if (k === 'ruler') {
      const top = canvasTex(p.id + ':top', 1024, 128, (x, w, h) => {
        x.fillStyle = p.color; x.fillRect(0, 0, w, h); x.fillStyle = '#15191c'; x.direction = 'ltr'; x.textAlign = 'center'; x.font = `600 20px ${fB()}`;
        for (let i = 0; i <= 60; i++) { const X = 30 + (i * (w - 60)) / 60; x.fillRect(X, 0, 2, i % 2 ? 22 : 40); if (i % 2 === 0) x.fillText(String(i / 2), X, 66); }
      });
      const m = mat(col, { roughness: 0.35 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.035, 0.3), [m, m, mat(0xffffff, { map: top, roughness: 0.35 }), m, m, m]); mesh.position.y = 0.02; g.add(mesh);
    } else if (k === 'eraser') {
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.22), mat(0xffffff, { roughness: 0.9 })); a.position.set(0.12, 0.1, 0); g.add(a);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.202, 0.222), mat(col, { roughness: 0.9 })); b.position.set(0.23, 0.1, 0); g.add(b);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.18), mat(0xcfd4d8, { metalness: 0.85, roughness: 0.25 })); s.position.set(-0.26, 0.08, 0.05); g.add(s);
    } else if (k === 'colors') {
      const front = canvasTex(p.id + ':front', 512, 380, (x, w, h) => {
        const cs = ['#E8476F', '#FF8A3D', '#FFC83D', '#2ED5A9', '#19A974', '#3D8BFF', '#1D3F7A', '#7A54D8', '#8a5a3c', '#15191c', '#f28aa0', '#9be15d'];
        cs.forEach((c, i) => { x.fillStyle = c; x.fillRect((i * w) / 12, 0, w / 12 + 1, h); });
        x.fillStyle = 'rgba(255,255,255,.94)'; x.beginPath(); x.roundRect(40, 120, w - 80, 140, 16); x.fill();
        x.fillStyle = '#15191c'; x.textAlign = 'center'; x.font = `800 60px ${fD()}`; x.fillText('24', w / 2, 212);
      });
      const m = mat(col);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.68, 0.14), [m, m, m, m, mat(0xffffff, { map: front }), m]); box.position.y = 0.34; g.add(box);
      [0xe8476f, 0xff8a3d, 0xffc83d, 0x2ed5a9, 0x3d8bff, 0x7a54d8, 0x15191c, 0x19a974].forEach((c, i) => { const t = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), mat(c)); t.position.set(-0.38 + i * 0.108, 0.74, 0); g.add(t); });
    } else if (k === 'case') {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.8, 6, 16), mat(col, { roughness: 0.95 })); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.75); body.position.y = 0.2; g.add(body);
      const zip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.025, 0.03), mat(0x1b2024)); zip.position.set(0, 0.39, 0); g.add(zip);
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.02), mat(0xd6dade, { metalness: 0.9, roughness: 0.2 })); pull.position.set(0.32, 0.36, 0.05); g.add(pull);
    } else if (k === 'bag') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.02, 0.42), mat(col, { roughness: 0.85 })); body.position.y = 0.51; g.add(body);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.14), mat(col.clone().offsetHSL(0, 0, -0.08), { roughness: 0.85 })); pocket.position.set(0, 0.34, 0.27); g.add(pocket);
      const zip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.02), mat(0x1b2024)); zip.position.set(0, 0.52, 0.345); g.add(zip);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20, Math.PI), mat(0x1b2024)); handle.position.y = 1.02; g.add(handle);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  // The price tag that pops above a scanned item. METAPHOR HOOK: the tag shape and its pop curve.
  function priceSprite(text) {
    const t = canvasTex(null, 256, 96, (x, w, h) => {
      x.fillStyle = '#2ED5A9'; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 40); x.fill();
      x.fillStyle = '#15191c'; x.textAlign = 'center'; x.textBaseline = 'middle';
      let size = 46; x.font = `800 ${size}px ${fD()}`;
      while (x.measureText(text).width > w - 40 && size > 24) { size -= 2; x.font = `800 ${size}px ${fD()}`; }
      x.fillText(text, w / 2, h / 2 + 3);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
    s.scale.set(1.1, 0.41, 1); s.renderOrder = 10;
    return s;
  }

  function baseRenderer(canvas, { alpha = true, shadows = true, maxDpr = 1.75 } = {}) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, env.phone() ? Math.min(maxDpr, 1.5) : maxDpr));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; }
    return r;
  }

  /* =====================================================================
     The lane. Lane coordinate u decreases toward the bag; screen x = F * u, so the belt runs right-to-left in
     Arabic and left-to-right in English (F = -1) with no other change.
     ===================================================================== */
  class Lane {
    constructor(canvas, { products, priceText, onScan, onAdd, reduced, brand, brandSub }) {
      Object.assign(this, { canvas, products, priceText, onScan, onAdd, reduced });
      this.F = env.rtl ? 1 : -1;
      this.r = baseRenderer(canvas);
      this.scene = new THREE.Scene();
      this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x30383e, 1.6));
      const sun = (this.sun = new THREE.DirectionalLight(0xffffff, 2.4)); sun.position.set(3 * this.F, 8, 6); sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 6, bottom: -6 }); sun.shadow.radius = 4;
      this.scene.add(sun);
      const rim = new THREE.DirectionalLight(0x9af5dc, 0.8); rim.position.set(-4 * this.F, 3, -6); this.scene.add(rim);
      // The belt: a striped texture scrolled by speed.
      this.beltTex = canvasTex(null, 256, 64, (x, w, h) => { x.fillStyle = '#2b3136'; x.fillRect(0, 0, w, h); x.fillStyle = '#353c42'; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 4, h); });
      this.beltTex.wrapS = THREE.RepeatWrapping; this.beltTex.repeat.set(16, 1);
      this.belt = new THREE.Mesh(new THREE.BoxGeometry(30, 0.26, 1.7), [mat(0x23292d), mat(0x23292d), mat(0xffffff, { map: this.beltTex, roughness: 0.9 }), mat(0x23292d), mat(0x2b3136), mat(0x23292d)]);
      this.belt.position.y = -0.13; this.belt.receiveShadow = true; this.scene.add(this.belt);
      this.lip = new THREE.Mesh(new THREE.BoxGeometry(30, 0.06, 0.08), mat(0x8c969e, { metalness: 0.8, roughness: 0.3 })); this.lip.position.set(0, 0.02, 0.88); this.scene.add(this.lip);
      // The laser arch: two posts, a beam with an LED strip, an additive laser plane, a soft glow and a line on the belt.
      this.arch = new THREE.Group();
      const post = new THREE.BoxGeometry(0.16, 2.3, 0.16), pm = mat(0x3a4248, { metalness: 0.4, roughness: 0.4 });
      const p1 = new THREE.Mesh(post, pm); p1.position.set(0, 1.15, -0.95); const p2 = p1.clone(); p2.position.z = 0.95;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 2.1), pm); beam.position.y = 2.3;
      this.led = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 1.8), new THREE.MeshBasicMaterial({ color: MINT })); this.led.position.y = 2.17;
      this.laser = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.15), new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      this.laser.rotation.y = Math.PI / 2; this.laser.position.y = 1.08;
      const glowTex = canvasTex(null, 256, 16, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(46,213,169,0)'); gr.addColorStop(0.5, 'rgba(46,213,169,1)'); gr.addColorStop(1, 'rgba(46,213,169,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
      this.glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.15), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); this.glow.position.set(0, 1.08, 0.9);
      this.beltLine = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 1.7), new THREE.MeshBasicMaterial({ color: MINT })); this.beltLine.rotation.x = -Math.PI / 2; this.beltLine.position.y = 0.006;
      this.arch.add(p1, p2, beam, this.led, this.laser, this.glow, this.beltLine);
      this.scene.add(this.arch);
      // The bag: open box of planes, brand on the front, two handles. METAPHOR HOOK: the vessel that receives.
      this.bag = new THREE.Group();
      const bagFront = canvasTex(null, 512, 512, (x, w, h) => {
        x.fillStyle = '#2ED5A9'; x.fillRect(0, 0, w, h); x.fillStyle = '#15191c'; x.textAlign = 'center';
        let size = 140; x.font = `900 ${size}px ${fD()}`; while (x.measureText(brand).width > w - 60 && size > 60) { size -= 6; x.font = `900 ${size}px ${fD()}`; }
        x.fillText(brand, w / 2, h / 2 + 30); x.font = `400 46px ${fD()}`; x.fillText(brandSub || '', w / 2, h / 2 + 110);
      });
      const bm = mat(MINT, { roughness: 0.8, side: THREE.DoubleSide });
      const bw = 1.3, bh = 1.05, bd = 0.9;
      const mk = (w, h, mm) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm);
      const front = mk(bw, bh, mat(0xffffff, { map: bagFront, roughness: 0.8, side: THREE.DoubleSide })); front.position.set(0, bh / 2, bd / 2);
      const back = mk(bw, bh, bm); back.position.set(0, bh / 2, -bd / 2);
      const l = mk(bd, bh, bm); l.rotation.y = Math.PI / 2; l.position.set(-bw / 2, bh / 2, 0); const rr = l.clone(); rr.position.x = bw / 2;
      const bot = mk(bw, bd, mat(0x1f9e7d)); bot.rotation.x = -Math.PI / 2; bot.position.y = 0.01;
      const inside = mk(bw - 0.02, bh - 0.02, mat(0x169a78, { side: THREE.BackSide })); inside.position.set(0, bh / 2, bd / 2 - 0.01);
      const handleG = new THREE.TorusGeometry(0.32, 0.035, 8, 24, Math.PI), hm = mat(GRAPHITE);
      const h1 = new THREE.Mesh(handleG, hm); h1.position.set(0, bh, bd / 2 - 0.02); const h2 = h1.clone(); h2.position.z = -bd / 2 + 0.02;
      this.bag.add(front, back, l, rr, bot, inside, h1, h2);
      this.bag.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.scene.add(this.bag);
      this.bagDims = { bw, bh, bd };
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ opacity: 0.35 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.0; floor.receiveShadow = true; this.scene.add(floor);

      this.items = []; this.tags = []; this.speed = 1.05; this.targetSpeed = 1.05; this.drag = null; this.squash = 0; this.ki = 0;
      this.ray = new THREE.Raycaster(); this.mouse = new THREE.Vector2(); this.hover = null; this.v = new THREE.Vector3();
      this.resize();
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas);
      this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.start(); }, { rootMargin: '60px' }); this.io.observe(canvas);
      this.seed();
      this.bind();
      IWD.quality.onChange((lv) => { if (lv <= 1) this.r.setPixelRatio(1); if (lv === 0) { this.r.shadowMap.enabled = false; this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); }); } });
      if (reduced) this.still();
    }
    resize() {
      const r = this.canvas.getBoundingClientRect();
      if (!r.width) return;
      this.r.setSize(r.width, r.height, false);
      this.cam.aspect = r.width / r.height;
      const narrow = this.cam.aspect < 1;
      this.cam.fov = narrow ? 40 : 28;
      const dist = narrow ? 9.5 : 12;
      this.cam.position.set(0, narrow ? 3.4 : 3.0, dist);
      this.cam.lookAt(0, narrow ? 1.25 : 1.45, 0);
      this.cam.updateProjectionMatrix();
      const halfW = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * dist * this.cam.aspect;
      // METAPHOR HOOK: where the laser stands and where the belt ends, as fractions of the visible width.
      this.laserU = narrow ? halfW * 0.42 : halfW * 0.18;
      this.endU = -halfW + (narrow ? 1.05 : 2.6);
      this.gap = narrow ? 1.25 : 1.75;
      this.spawnU = halfW + 1.2;
      this.arch.position.x = this.F * this.laserU;
      this.belt.position.x = this.F * (this.endU + 15); this.lip.position.x = this.belt.position.x;
      this.bag.position.set(this.F * (this.endU - this.bagDims.bw * 0.4 - 0.05), -1.0, 0.1);
      if (this.reduced) this.render();
    }
    seed() { for (let u = this.spawnU; u > this.endU + 0.6; u -= this.gap) this.spawn(u, true); }
    spawn(u, pre = false) {
      const p = this.products[this.ki++ % this.products.length];
      const m = productMesh(p);
      const lie = ['pencil', 'pen', 'ruler', 'sticky', 'eraser'].includes(p.kind);
      m.rotation.y = (lie ? 0.35 : -0.18) * this.F;
      m.position.set(this.F * u, 0, (Math.random() - 0.5) * 0.3);
      const it = { p, m, u, y: 0, vy: 0, vu: 0, state: 'belt', scanned: pre && u < this.laserU, lift: 0, hop: 0, flash: 0, spin: [0, 0, 0] };
      this.scene.add(m); this.items.push(it);
      return it;
    }
    pick(e) {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.ray.setFromCamera(this.mouse, this.cam);
      const hits = this.ray.intersectObjects(this.items.filter((i) => i.state === 'belt').map((i) => i.m), true);
      if (!hits.length) return null;
      let o = hits[0].object; while (o.parent && !this.items.find((i) => i.m === o)) o = o.parent;
      return this.items.find((i) => i.m === o) || null;
    }
    bind() {
      const c = this.canvas;
      // Pointer: hover lifts an item; click adds it; dragging the belt sideways changes its speed (mouse only).
      c.addEventListener('pointermove', (e) => {
        if (this.drag) { const dx = (e.clientX - this.drag.x) * this.F; this.targetSpeed = Math.max(-1.5, Math.min(5, 1.05 - dx * 0.012)); return; }
        if (e.pointerType === 'touch') return;
        this.hover = this.pick(e); c.style.cursor = this.hover ? 'pointer' : 'grab'; this.start();
      });
      c.addEventListener('pointerdown', (e) => {
        const it = this.pick(e);
        if (it) { this.add(it); return; }
        if (e.pointerType !== 'touch') { this.drag = { x: e.clientX }; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; }
      });
      const up = () => { if (this.drag) { this.drag = null; this.targetSpeed = 1.05; c.style.cursor = 'grab'; } };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      c.addEventListener('pointerleave', () => { this.hover = null; });
      // Keyboard: Enter or Space adds the item nearest the laser.
      c.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        const it = this.items.filter((i) => i.state === 'belt').sort((a, b) => Math.abs(a.u - this.laserU) - Math.abs(b.u - this.laserU))[0];
        if (it) this.add(it);
      });
    }
    // The screen point above an item (for the fly-to-cart start).
    screenOf(it) {
      it.m.getWorldPosition(this.v); this.v.y += 0.6; this.v.project(this.cam);
      const r = this.canvas.getBoundingClientRect();
      return { x: r.left + ((this.v.x + 1) / 2) * r.width, y: r.top + ((1 - this.v.y) / 2) * r.height };
    }
    add(it) { it.hop = 1; it.flash = 1; this.onAdd && this.onAdd(it.p, this.screenOf(it)); this.start(); }
    tag(it, k = 0) {
      const s = priceSprite(this.priceText(it.p.price));
      s.position.set(it.m.position.x, 1.6, 0.3); s.scale.multiplyScalar(0.01);
      this.scene.add(s); const tg = { s, t: k }; this.tags.push(tg); return tg;
    }
    start() { if (!this.raf && !this.reduced && this.visible !== false) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); } }
    tick(now) {
      this.raf = 0;
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      if (!document.hidden) IWD.quality.tick(now);
      this.speed += (this.targetSpeed - this.speed) * Math.min(1, dt * 4);
      this.beltTex.offset.x += (this.speed * dt * 16) / 30;
      this.laser.material.opacity = 0.45 + Math.sin(now / 90) * 0.08; // a laser hums, it does not strobe
      for (const it of this.items) {
        if (it.state === 'belt') {
          it.u -= this.speed * dt;
          it.lift += ((it === this.hover ? 0.18 : 0) - it.lift) * Math.min(1, dt * 10);
          if (it.hop > 0) it.hop = Math.max(0, it.hop - dt * 2.2);
          const hopY = it.hop > 0 ? Math.sin((1 - it.hop) * Math.PI) * 0.7 : 0;
          it.m.position.x = this.F * it.u; it.m.position.y = it.lift + hopY;
          if (it.hop > 0) it.m.rotation.y += dt * 9;
          if (!it.scanned && it.u < this.laserU) { it.scanned = true; it.flash = 1; this.onScan && this.onScan(it.p); this.tag(it); }
          if (it.u < this.endU) { it.state = 'fall'; it.vu = -this.speed; it.vy = 0.6; it.spin = [(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (2 + Math.random() * 4) * this.F]; }
        } else if (it.state === 'fall') {
          // Ballistic tumble into the bag: gravity 9.5, damped forward speed over the bag, squash on landing.
          it.vy -= 9.5 * dt; it.u += it.vu * dt; it.y += it.vy * dt;
          it.m.position.x = this.F * it.u; it.m.position.y = it.y + it.lift;
          it.m.rotation.x += it.spin[0] * dt; it.m.rotation.y += it.spin[1] * dt; it.m.rotation.z += it.spin[2] * dt;
          const bu = this.bag.position.x * this.F, rim = this.bag.position.y + this.bagDims.bh;
          if (it.u < bu + this.bagDims.bw / 2 - 0.3) it.vu *= 0.9;
          if (it.y < rim - 0.4 && !it.landed) { it.landed = true; this.squash = 1; this.onLand && this.onLand(it.p); }
          if (it.y < rim - 1.4) it.state = 'gone';
        }
        if (it.flash > 0) {
          it.flash = Math.max(0, it.flash - dt * 2.6);
          it.m.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((mm) => { if (mm.emissive) { mm.emissive.setHex(MINT); mm.emissiveIntensity = it.flash * 0.55; } }); });
        }
      }
      for (const it of this.items) if (it.state === 'gone') { this.scene.remove(it.m); dispose(it.m); }
      this.items = this.items.filter((i) => i.state !== 'gone');
      let lastU = -99; for (const i of this.items) if (i.state === 'belt' && i.u > lastU) lastU = i.u;
      if (lastU < this.spawnU - this.gap) this.spawn(this.spawnU);
      // Price tags: pop to 125% in 250 ms, settle to 100% by 400 ms, rise and fade out by 1.5 s.
      for (const tg of this.tags) {
        tg.t += dt; this.tagPose(tg); tg.s.position.x -= this.F * this.speed * dt;
      }
      for (const tg of this.tags) if (tg.t > 1.5) { this.scene.remove(tg.s); dispose(tg.s); }
      this.tags = this.tags.filter((t) => t.t <= 1.5);
      // The bag squashes and wobbles as it catches (three half-waves, decaying in 330 ms).
      if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 3);
      const s = this.squash, wob = Math.sin((1 - s) * Math.PI * 3) * s;
      this.bag.scale.set(1 + wob * 0.06, 1 - wob * 0.08, 1 + wob * 0.06);
      this.led.material.color.setHex(this.items.some((i) => i.flash > 0.6) ? 0xffffff : MINT);
      this.render();
      if (this.visible !== false) this.start();
    }
    tagPose(tg) {
      const k = tg.t, sc = k < 0.25 ? 1.25 * (k / 0.25) : k < 0.4 ? 1.25 - (k - 0.25) * 1.6 : 1;
      tg.s.scale.set(1.1 * sc, 0.41 * sc, 1); tg.s.position.y = 1.6 + Math.min(k, 1.5) * 0.5;
      tg.s.material.opacity = k > 1.0 ? Math.max(0, 1 - (k - 1.0) / 0.5) : 1;
    }
    render() { this.r.render(this.scene, this.cam); }
    // Reduced motion: a composed still. One item stands under the laser with its tag, one hangs over the bag mid-tumble.
    still() {
      this.reduced = true; cancelAnimationFrame(this.raf); this.raf = 0;
      const belt = this.items.filter((i) => i.state === 'belt');
      const near = belt.sort((a, b) => Math.abs(a.u - this.laserU) - Math.abs(b.u - this.laserU))[0];
      if (near) {
        near.u = this.laserU - 0.75; // just past the laser, so the arch post does not hide its cover near.m.position.x = this.F * near.u; near.scanned = true;
        near.m.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((mm) => { if (mm.emissive) { mm.emissive.setHex(MINT); mm.emissiveIntensity = 0.12; } }); });
        const tg = this.tag(near, 0.6); this.tagPose(tg); tg.s.position.y = 1.75;
      }
      const last = belt.sort((a, b) => a.u - b.u)[0];
      if (last && last !== near) {
        last.u = this.bag.position.x * this.F + 0.35; last.m.position.set(this.F * last.u, 0.35, 0.1);
        last.m.rotation.set(0.5, -0.4 * this.F, 0.6 * this.F);
      }
      this.render();
    }
  }

  /* =====================================================================
     The overlay: a product flies in 3D to the cart; the seasonal burst. Screen pixels, orthographic camera.
     ===================================================================== */
  class Overlay {
    constructor(canvas) {
      this.canvas = canvas;
      this.r = baseRenderer(canvas, { shadows: false, maxDpr: 1.5 });
      this.scene = new THREE.Scene();
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445055, 2.0));
      const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(-200, 400, 600); this.scene.add(d);
      this.cam = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000); this.cam.position.z = 1000;
      this.objs = [];
      this.resize(); addEventListener('resize', () => this.resize());
    }
    resize() {
      this.r.setSize(innerWidth, innerHeight, false);
      Object.assign(this.cam, { left: 0, right: innerWidth, top: 0, bottom: -innerHeight }); this.cam.updateProjectionMatrix();
    }
    holder(p, scale) {
      const m = productMesh(p); m.scale.setScalar(scale);
      const center = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
      const h = new THREE.Group(); m.position.sub(center); h.add(m); this.scene.add(h); return h;
    }
    // Arc from `from` to `to` (screen px) in 780 ms: easeInOutQuad, a lift of up to 260 px, spin that settles, grow then shrink.
    fly(p, from, to, { scale = 62 } = {}) {
      return new Promise((res) => {
        const holder = this.holder(p, scale);
        this.objs.push({ kind: 'fly', holder, from, to, t: 0, dur: 0.78, res, spin: [(Math.random() - 0.5) * 8, 5 + Math.random() * 4, (Math.random() - 0.5) * 6] });
        this.start();
      });
    }
    // The burst: n products thrown upward in a 125-degree fan, gravity 2100 px/s2, shrink out after their life.
    burst(from, products, n = 26) {
      for (let i = 0; i < n; i++) {
        const holder = this.holder(products[i % products.length], 26 + Math.random() * 22);
        holder.position.set(from.x, -from.y, 0);
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 700 + Math.random() * 700;
        this.objs.push({ kind: 'burst', holder, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp, t: 0, life: 1.6 + Math.random() * 0.5, spin: [(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12] });
      }
      this.start();
    }
    start() { if (!this.raf) { this.last = performance.now(); this.canvas.style.visibility = 'visible'; this.raf = requestAnimationFrame((t) => this.tick(t)); } }
    tick(now) {
      this.raf = 0;
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      for (const o of this.objs) {
        o.t += dt;
        const h = o.holder;
        if (o.kind === 'fly') {
          const k = Math.min(1, o.t / o.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const x = o.from.x + (o.to.x - o.from.x) * e;
          const y = o.from.y + (o.to.y - o.from.y) * e - Math.sin(k * Math.PI) * Math.min(260, Math.abs(o.to.y - o.from.y) * 0.45 + 90);
          h.position.set(x, -y, 0);
          h.rotation.x += o.spin[0] * dt; h.rotation.y += o.spin[1] * dt; h.rotation.z += o.spin[2] * dt * (1 - k);
          h.scale.setScalar(k < 0.15 ? 0.6 + (k / 0.15) * 0.5 : 1.1 - (k - 0.15) * 0.65);
          if (k >= 1) { o.done = true; o.res(); }
        } else {
          o.vy -= 2100 * dt; h.position.x += o.vx * dt; h.position.y += o.vy * dt;
          h.rotation.x += o.spin[0] * dt; h.rotation.y += o.spin[1] * dt; h.rotation.z += o.spin[2] * dt;
          if (o.t > o.life) { const f = Math.max(0, 1 - (o.t - o.life) / 0.3); h.scale.setScalar(f); if (f <= 0) o.done = true; }
        }
      }
      for (const o of this.objs) if (o.done) { this.scene.remove(o.holder); dispose(o.holder); }
      this.objs = this.objs.filter((o) => !o.done);
      this.r.render(this.scene, this.cam);
      if (this.objs.length) this.start(); else { this.r.clear(); this.canvas.style.visibility = 'hidden'; }
    }
  }

  /* =====================================================================
     Tracking: a stylised coastal city (generic, no real outline), a route that draws itself, a scooter.
     ===================================================================== */
  class RouteMap {
    constructor(canvas, { land, island, far, route, labels, brand }) {
      this.canvas = canvas; this.labels = labels;
      this.r = baseRenderer(canvas);
      this.scene = new THREE.Scene();
      this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
      this.hemi = new THREE.HemisphereLight(0xffffff, 0x8aa0a8, 1.7); this.scene.add(this.hemi);
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-5, 12, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); this.scene.add(sun);
      this.seaMat = mat(0x9fdbe6, { roughness: 0.3, metalness: 0.1 }); this.landMat = mat(0xf1f3ee, { roughness: 0.9 });
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), this.seaMat); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.02; sea.receiveShadow = true; this.scene.add(sea);
      // Coast polygons -> extruded slabs with a soft bevel.
      for (const poly of [land, island, far]) {
        const sh = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
        const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.04, bevelSegments: 2 }), this.landMat);
        slab.rotation.x = -Math.PI / 2; slab.receiveShadow = true; this.scene.add(slab);
      }
      // City blocks: one InstancedMesh, seeded random, taller toward the centre of the bay, kept off the route.
      const N = 230, inside = (poly, x, z) => { let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins; } return ins; };
      this.blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff, { roughness: 0.8 }), N);
      const dummy = new THREE.Object3D(); let n = 0, seed = 11, guard = 0;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      this.shade = [];
      while (n < N && guard++ < 20000) {
        const x = -10 + rnd() * 16, z = -4.6 + rnd() * 9.5;
        if (!inside(land, x, z) || !inside(land, x + 0.5, z) || !inside(land, x, z - 0.5)) continue;
        if (route.some(([rx, rz]) => Math.hypot(rx - x, rz - z) < 0.5)) continue;
        const h = 0.12 + rnd() * (Math.hypot(x + 1, z - 1.4) < 2.4 ? 0.95 : 0.35);
        dummy.position.set(x, 0.16 + h / 2, z); dummy.scale.set(0.22 + rnd() * 0.25, h, 0.22 + rnd() * 0.25); dummy.rotation.y = 0.12; dummy.updateMatrix();
        this.blocks.setMatrixAt(n, dummy.matrix); this.shade.push(rnd() * 0.1 - 0.05); n++;
      }
      this.blocks.count = n; this.blocks.castShadow = true; this.blocks.receiveShadow = true; this.scene.add(this.blocks);
      // The route: a ghost tube (the whole way) and a mint tube revealed with setDrawRange (the way done).
      this.curve = new THREE.CatmullRomCurve3(route.map(([x, z]) => new THREE.Vector3(x, 0.22, z)));
      this.ghostMat = mat(0xc7d0cc);
      this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(this.curve, 200, 0.05, 8), this.ghostMat));
      this.tube = new THREE.Mesh(new THREE.TubeGeometry(this.curve, 200, 0.075, 10), new THREE.MeshStandardMaterial({ color: MINT, emissive: MINT, emissiveIntensity: 0.35 }));
      this.tube.position.y = 0.01; this.scene.add(this.tube);
      this.tubeCount = this.tube.geometry.index.count;
      const pin = (color, at) => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8), mat(color)); c.position.y = 0.5; const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), mat(color, { roughness: 0.3 })); s.position.y = 0.85; g.add(c, s); g.position.set(at[0], 0.2, at[1]); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.scene.add(g); return g; };
      this.pinA = pin(MINT, route[0]); this.pinB = pin(GRAPHITE, route[route.length - 1]);
      // The scooter, with the brand on its delivery box. METAPHOR HOOK: the courier.
      this.scooter = new THREE.Group();
      const sm = mat(MINT, { roughness: 0.4 }), dm = mat(GRAPHITE);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.18), sm); body.position.y = 0.16;
      const col1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), sm); col1.position.set(0.24, 0.32, 0); col1.rotation.z = -0.25;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.32), dm); bar.position.set(0.29, 0.49, 0);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.14), dm); seat.position.set(-0.08, 0.26, 0);
      const boxTex = canvasTex(null, 256, 256, (x, w, h) => { x.fillStyle = '#1b2024'; x.fillRect(0, 0, w, h); x.fillStyle = '#2ED5A9'; x.textAlign = 'center'; let size = 86; x.font = `900 ${size}px ${fD()}`; while (x.measureText(brand).width > w - 30 && size > 30) { size -= 4; x.font = `900 ${size}px ${fD()}`; } x.fillText(brand, w / 2, h / 2 + 30); });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), [dm, dm, dm, dm, mat(0xffffff, { map: boxTex }), mat(0xffffff, { map: boxTex })]); box.position.set(-0.2, 0.42, 0);
      const wg = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 18);
      const w1 = new THREE.Mesh(wg, dm); w1.rotation.x = Math.PI / 2; w1.position.set(0.24, 0.09, 0); const w2 = w1.clone(); w2.position.x = -0.22;
      this.scooter.add(body, col1, bar, seat, box, w1, w2);
      this.scooter.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      this.scooter.scale.setScalar(1.25);
      this.scene.add(this.scooter);
      this.progress = 0; this.target = 0; this.v = new THREE.Vector3();
      this.theme();
      this.resize();
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas);
      this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.start(); }); this.io.observe(canvas);
    }
    // Day and night: colors come from the --map-* tokens.
    theme() {
      this.seaMat.color.copy(hex('--map-sea', '#9fdbe6')); this.landMat.color.copy(hex('--map-land', '#f1f3ee'));
      this.ghostMat.color.copy(hex('--map-ghost', '#c7d0cc'));
      const base = hex('--map-block', '#ffffff'), c = new THREE.Color(), night = base.getHSL({}).l < 0.5;
      this.hemi.intensity = night ? 1.1 : 1.7;
      this.pinB.children.forEach((m) => m.material.color.copy(night ? hex('--text', '#eef2f0') : new THREE.Color(GRAPHITE)));
      for (let i = 0; i < this.blocks.count; i++) this.blocks.setColorAt(i, c.copy(base).offsetHSL(0, 0, this.shade[i] - (night ? 0 : 0.06)));
      if (this.blocks.instanceColor) this.blocks.instanceColor.needsUpdate = true;
      this.render(this.lastNow || 0);
    }
    resize() {
      const r = this.canvas.getBoundingClientRect(); if (!r.width) return;
      this.r.setSize(r.width, r.height, false);
      this.cam.aspect = r.width / r.height; this.cam.updateProjectionMatrix();
      this.narrow = this.cam.aspect < 1;
      this.render(0);
    }
    set(p, instant = false) { this.target = p; if (instant) this.progress = p; this.start(); }
    start() { if (!this.raf && !this.frozen) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); } }
    tick(now) {
      this.raf = 0;
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      this.progress += (this.target - this.progress) * Math.min(1, dt * 1.6);
      this.render(now);
      if (this.visible !== false && !this.frozen) this.start();
    }
    render(now = 0) {
      this.lastNow = now;
      const t = now / 1000, orbit = this.frozen ? 0 : Math.sin(t * 0.18) * 0.12; // a slow drift of the camera, never a spin
      const R = this.narrow ? 13.5 : 10.5;
      this.cam.position.set(-1 + Math.sin(orbit) * R * 0.5, this.narrow ? 12.5 : 8.6, 2.6 + Math.cos(orbit) * R * 0.6);
      this.cam.lookAt(-1.2, 0, -1.2);
      const p = Math.max(0.001, Math.min(1, this.progress));
      this.tube.geometry.setDrawRange(0, Math.floor((this.tubeCount * p) / 6) * 6);
      const pos = this.curve.getPointAt(p), ahead = this.curve.getPointAt(Math.min(1, p + 0.01));
      this.scooter.position.set(pos.x, 0.2 + Math.abs(Math.sin(t * 9)) * 0.02, pos.z);
      this.scooter.rotation.y = Math.atan2(-(ahead.z - pos.z), ahead.x - pos.x);
      this.pinA.children[1].position.y = 0.85 + Math.sin(t * 2) * 0.04;
      this.pinB.children[1].position.y = 0.85 + Math.sin(t * 2 + 1) * 0.04;
      this.r.render(this.scene, this.cam);
      if (this.labels) {
        const rect = this.canvas.getBoundingClientRect();
        for (const [el, obj] of this.labels(this)) {
          obj.getWorldPosition(this.v); this.v.y += 1.15; this.v.project(this.cam);
          el.style.transform = `translate(${((this.v.x + 1) / 2) * rect.width}px, ${((1 - this.v.y) / 2) * rect.height}px) translate(-50%, -100%)`;
        }
      }
    }
    freeze() { this.frozen = true; cancelAnimationFrame(this.raf); this.raf = 0; this.progress = this.target; this.render(0); }
  }

  /* ---------- Product thumbnails: a still of the same 3D model, so cards and the belt look like one world ---------- */
  let snapR = null, snapScene = null, snapCam = null;
  function snapshot(p, size = 360) {
    if (!snapR) {
      const c = document.createElement('canvas');
      snapR = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
      snapR.setPixelRatio(1); snapR.setSize(size, size, false);
      snapR.outputColorSpace = THREE.SRGBColorSpace; snapR.toneMapping = THREE.NeutralToneMapping;
      snapScene = new THREE.Scene();
      snapScene.add(new THREE.HemisphereLight(0xffffff, 0x6d7a80, 1.9));
      const d = new THREE.DirectionalLight(0xffffff, 2.3); d.position.set(-2, 4, 5); snapScene.add(d);
      snapCam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
    }
    const m = productMesh(p);
    if (['pencil', 'pen', 'ruler'].includes(p.kind)) m.rotation.set(0.55, 0.5, 0.18);
    else if (p.kind === 'sticky' || p.kind === 'eraser') m.rotation.set(0.35, 0.6, 0);
    else m.rotation.set(0.08, env.rtl ? -0.5 : 0.5, 0);
    const g = new THREE.Group(); g.add(m); snapScene.add(g);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const dist = (Math.max(s.x, s.y * 1.05, s.z) / (2 * Math.tan(THREE.MathUtils.degToRad(14)))) * 1.18;
    snapCam.position.copy(c).add(new THREE.Vector3(0, 0.28, 1).normalize().multiplyScalar(dist));
    snapCam.lookAt(c);
    snapR.render(snapScene, snapCam);
    const url = snapR.domElement.toDataURL('image/png');
    snapScene.remove(g); dispose(g);
    return url;
  }

  IWD.three = { productMesh, Lane, Overlay, RouteMap, snapshot };
})();
