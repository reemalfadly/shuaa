# Recipes: the scan line

Working excerpts from the starter (`templates/starter/js/*.js`, `css/app.css`), trimmed and commented. Each one ends with what to tune. The starter uses three.js r170 as a classic script (`window.THREE`), `requestAnimationFrame` loops and the Web Animations API; GSAP equivalents are given where a timeline is involved.

## Contents
1. Renderer, camera framing and light
2. Procedural products and cached text textures
3. The belt in lane coordinates (RTL without mirroring the scene)
4. The scan: laser crossing, flash, price tag
5. The bag: tumble, damping, squash
6. Pointer and keyboard on a 3D lane
7. Fly to the cart and the +1 sticker
8. The seasonal burst
9. The threshold barcode and the stations
10. The laser-sweep transition
11. The ceremony: a receipt that prints and curls
12. The route map: coast, blocks, a self-drawing route, a scooter
13. EAN-13 barcodes
14. Arabic-aware search
15. Words revealed by the scan line
16. Sound
17. The still versions

## 1. Renderer, camera framing and light

One renderer per canvas (lane, overlay, map, thumbnails), pixel ratio capped, neutral tone mapping so the mint stays mint.

```js
function baseRenderer(canvas, { alpha = true, shadows = true, maxDpr = 1.75 } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, env.phone() ? Math.min(maxDpr, 1.5) : maxDpr));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;   // keeps brand colors close to their hex values
  if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; }
  return r;
}
```

The lane frames itself from the visible half-width, so the laser and the bag land at the same screen fractions on any aspect:

```js
const narrow = this.cam.aspect < 1;
this.cam.fov = narrow ? 40 : 28;                       // phones need a wider lens and a closer camera
const dist = narrow ? 9.5 : 12;
this.cam.position.set(0, narrow ? 3.4 : 3.0, dist);
this.cam.lookAt(0, narrow ? 1.25 : 1.45, 0);
const halfW = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * dist * this.cam.aspect;
this.laserU = narrow ? halfW * 0.42 : halfW * 0.18;   // the arch, as a fraction of the visible half-width
this.endU   = -halfW + (narrow ? 1.05 : 2.6);         // where items fall off into the bag
```

Light: hemisphere (sky white, ground graphite 1.6) + a sun with a 1024 shadow map + a mint rim light from behind at 0.8, which is what makes the products read as sitting in the laser's room. A `ShadowMaterial` floor at y = -1 gives the bag a contact shadow without drawing a floor.

Tune: `laserU`/`endU` fractions (keep the arch clear of the headline), fov and distance, sun direction (`3 * F` follows the reading direction), DPR caps.

## 2. Procedural products and cached text textures

Every product is built from boxes, cylinders, cones and canvas textures: no model files, one shared light, one look. Covers are drawn on a 2D canvas with the page's own fonts (after `document.fonts.ready`), wrapped by whole words, aligned to the start edge.

```js
function canvasTex(key, w, h, draw) {
  if (key && texCache.has(key)) return texCache.get(key);       // drawing text + uploading it is the expensive part
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.direction = env.rtl ? 'rtl' : 'ltr'; draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (key) { t.userData.keep = true; texCache.set(key, t); }   // dispose() skips kept textures
  return t;
}
// a book: spine, page edges, cover, back as the six faces of one box
const cover = canvasTex(p.id + ':cover', 512, 724, (x, w, h) => {
  x.fillStyle = p.color; x.fillRect(0, 0, w, h);
  x.fillStyle = p.ink || '#fff'; x.textAlign = 'start'; x.font = `800 70px ${fD()}`;
  wrap(x, p.name, w - 100).forEach((l, i) => x.fillText(l, startX(w, 50), 140 + i * 78));
});
const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.16, 0.2),
  [mat(0xffffff, { map: spine }), mat(0xffffff, { map: pv }), mat(0xffffff, { map: ph }), mat(0xffffff, { map: ph }), mat(0xffffff, { map: cover }), mat(col)]);
```

Kinds in the starter: book, notebook (with nine metal rings), pen and pencil (bundles of 2-3 with ferrule, eraser, cap and clip), sticky notes (six fanned slabs), ruler (printed scale, digits always LTR), eraser and sharpener, colouring pencils (striped box with tips), pencil case (capsule), backpack.

Tune: add a `kind` per product family; keep every model about 1 unit tall so the belt rhythm holds; cache by `id:part`.

## 3. The belt in lane coordinates

Logic runs in a lane coordinate `u` that always decreases toward the bag. The screen x is `F * u` with `F = 1` in RTL and `-1` in LTR, so Arabic flows right to left and English left to right without mirroring any model (mirroring would flip the cover text).

```js
this.F = env.rtl ? 1 : -1;
// tick
this.speed += (this.targetSpeed - this.speed) * Math.min(1, dt * 4);      // eased speed changes (drag, release)
this.beltTex.offset.x += (this.speed * dt * 16) / 30;                    // 16 texture repeats over a 30-unit belt
it.u -= this.speed * dt; it.m.position.x = this.F * it.u;
let lastU = -99; for (const i of this.items) if (i.state === 'belt' && i.u > lastU) lastU = i.u;
if (lastU < this.spawnU - this.gap) this.spawn(this.spawnU);              // constant spacing, no timers
```

Tune: `speed` 1.05 (one scan every ~1.7 s on desktop), `gap` 1.75 / 1.25 on phones, the product order (lead with the most photogenic item).

## 4. The scan: laser crossing, flash, price tag

The arch is two posts, a beam, an LED strip, an additive laser plane (`opacity 0.45 ± 0.08` at 90 ms: a hum, never a strobe), a soft gradient glow and a line on the belt. Crossing the laser fires the scan once:

```js
if (!it.scanned && it.u < this.laserU) { it.scanned = true; it.flash = 1; this.onScan(it.p); this.tag(it); }
if (it.flash > 0) {                                           // the item glows mint and fades in ~380 ms
  it.flash = Math.max(0, it.flash - dt * 2.6);
  it.m.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((mm) => { if (mm.emissive) { mm.emissive.setHex(MINT); mm.emissiveIntensity = it.flash * 0.55; } }); });
}
this.led.material.color.setHex(this.items.some((i) => i.flash > 0.6) ? 0xffffff : MINT);  // the LED blinks white on a read
```

The price tag is a sprite with a canvas pill (text auto-shrinks to fit). Its pop curve:

```js
const k = tg.t, sc = k < 0.25 ? 1.25 * (k / 0.25) : k < 0.4 ? 1.25 - (k - 0.25) * 1.6 : 1;  // 0 -> 125% -> 100%
tg.s.scale.set(1.1 * sc, 0.41 * sc, 1); tg.s.position.y = 1.6 + Math.min(k, 1.5) * 0.5;      // rises while it lives
tg.s.material.opacity = k > 1.0 ? Math.max(0, 1 - (k - 1.0) / 0.5) : 1;                     // gone at 1.5 s
```

`onScan` prepends a line to the live receipt (`<ol id="ticker">`, max 6 lines, each line revealed with a clip-path from the start edge). GSAP equivalent of the tag: `gsap.timeline().to(s.scale, {x:1.375, y:.51, duration:.25, ease:'power2.out'}).to(s.scale, {x:1.1, y:.41, duration:.15}).to(s.material, {opacity:0, duration:.5}, 1)`.

Tune: tag life (1.5 s keeps the lane readable), pop overshoot (1.25), the receipt length.

## 5. The bag: tumble, damping, squash

Past `endU` an item becomes a ballistic body; forward speed is damped over the bag so it drops in instead of flying past; the first frame below the rim squashes the bag.

```js
it.state = 'fall'; it.vu = -this.speed; it.vy = 0.6;
it.spin = [(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (2 + Math.random() * 4) * this.F];
// tick
it.vy -= 9.5 * dt; it.u += it.vu * dt; it.y += it.vy * dt;
if (it.u < bagU + bw / 2 - 0.3) it.vu *= 0.9;                           // brakes over the opening
if (it.y < rim - 0.4 && !it.landed) { it.landed = true; this.squash = 1; this.onLand(it.p); }
if (it.y < rim - 1.4) it.state = 'gone';                                 // disposed (kept textures survive)
// the bag: three half-waves decaying in 330 ms, volume roughly preserved
if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 3);
const s = this.squash, wob = Math.sin((1 - s) * Math.PI * 3) * s;
this.bag.scale.set(1 + wob * 0.06, 1 - wob * 0.08, 1 + wob * 0.06);
```

The bag is six planes (front with the brand drawn on canvas, `BackSide` inner face so the opening reads) and two half-torus handles.

Tune: gravity 9.5, the 0.9 damping, squash depth (0.06 / 0.08), the vessel (a paper grocery bag, a crate, a gift box).

## 6. Pointer and keyboard on a 3D lane

```js
pick(e) {
  const r = this.canvas.getBoundingClientRect();
  this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  this.ray.setFromCamera(this.mouse, this.cam);
  const hits = this.ray.intersectObjects(this.items.filter((i) => i.state === 'belt').map((i) => i.m), true);
  if (!hits.length) return null;
  let o = hits[0].object; while (o.parent && !this.items.find((i) => i.m === o)) o = o.parent;  // climb to the product group
  return this.items.find((i) => i.m === o) || null;
}
// hover lifts 0.18 (lerp 10/s); click hops (sin arc 0.7 high, 0.45 s, spinning 9 rad/s) and flies to the cart;
// dragging empty belt with a mouse: targetSpeed = clamp(1.05 - dx * F * 0.012, -1.5, 5), released back to 1.05.
c.addEventListener('keydown', (e) => {                                  // Enter/Space: the item nearest the laser
  if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault();
  const it = this.items.filter((i) => i.state === 'belt').sort((a, b) => Math.abs(a.u - this.laserU) - Math.abs(b.u - this.laserU))[0];
  if (it) this.add(it);
});
```

Touch never hovers and never drags the belt (`touch-action: pan-y` keeps page scroll). Every product is also a real button in the grid and the search.

## 7. Fly to the cart and the +1 sticker

A transparent full-screen canvas with an orthographic camera in screen pixels (`top: 0, bottom: -innerHeight`). The product model flies on an arc:

```js
const k = Math.min(1, o.t / 0.78), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;   // easeInOutQuad
const x = from.x + (to.x - from.x) * e;
const y = from.y + (to.y - from.y) * e - Math.sin(k * Math.PI) * Math.min(260, Math.abs(to.y - from.y) * 0.45 + 90);
h.position.set(x, -y, 0);
h.rotation.z += o.spin[2] * dt * (1 - k);                                   // the spin settles as it arrives
h.scale.setScalar(k < 0.15 ? 0.6 + (k / 0.15) * 0.5 : 1.1 - (k - 0.15) * 0.65); // grows off the shelf, shrinks into the cart
```

On arrival: the cart count updates, the bar squashes (`scale(1.04,.86)` at 25%, `scale(.98,1.05)` at 60%, 460 ms spring) and the sticker is slapped:

```css
.sticker.slap { animation: slap 1300ms cubic-bezier(.34,1.56,.64,1) both; }
@keyframes slap { 0% { opacity: 0; transform: scale(2.4) rotate(-40deg); } 14% { opacity: 1; transform: scale(.86) rotate(-8deg); }
  24% { transform: scale(1.06) rotate(-12deg); } 32%, 80% { opacity: 1; transform: scale(1) rotate(-10deg); } 100% { opacity: 0; transform: scale(.9) rotate(-10deg) translateY(-8px); } }
```

Tune: duration 780 ms, the lift cap (260 px), the start scale (62 px per unit), the sticker color (stationery, not the laser).

## 8. The seasonal burst

```js
const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 700 + Math.random() * 700;   // a 125-degree fan, upward
o.vx = Math.cos(a) * sp; o.vy = -Math.sin(a) * sp;                                       // screen px per second
o.vy -= 2100 * dt; h.position.x += o.vx * dt; h.position.y += o.vy * dt;                 // gravity in px/s2
if (o.t > o.life) { const f = Math.max(0, 1 - (o.t - o.life) / 0.3); h.scale.setScalar(f); }  // life 1.6-2.1 s, shrink out
```

28 objects on desktop, 18 on phones, 12-18 for the confirm burst. The list items then fly to the cart 110 ms apart with no stickers, and one «+6» lands at the end.

## 9. The threshold barcode and the stations

```css
.bars { position: relative; display: inline-block; }
.bars i { position: absolute; inset-block: 0; inset-inline-start: 0; width: calc(var(--p) * 100%); transition: width 600ms var(--e-out); }
.thresh .bars { width: 140px; height: 22px; background: repeating-linear-gradient(90deg, #4a545b 0 2px, transparent 2px 5px); }
.thresh .bars i { background: repeating-linear-gradient(90deg, var(--accent) 0 2px, transparent 2px 5px); }
```

`--p` is `subtotal / threshold`; the fill grows from the start edge (logical property, so it mirrors in RTL). The same component draws the cart-bar threshold, the tracking stations (900 ms, the current one in `--accent-text`) and the substitution deadline (berry).

## 10. The laser-sweep transition

```js
const coverFrom = R ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', full = 'inset(0 0 0 0)', revealTo = R ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)';
const lineKF = R ? [{ left: '100%' }, { left: '0%' }] : [{ left: '0%' }, { left: '100%' }];
const E = 'cubic-bezier(.65,0,.35,1)';
await wipe.animate([{ clipPath: coverFrom }, { clipPath: full }], { duration: 300, easing: E, fill: 'forwards' }).finished;
line.animate(lineKF, { duration: 300, easing: E });   // (started together with the curtain)
swap(); await sleep(30);
await wipe.animate([{ clipPath: full }, { clipPath: revealTo }], { duration: 340, easing: E, fill: 'forwards' }).finished;
```

Both passes travel in the reading direction, so the cut feels like the page itself passing the scanner. Total 670 ms. GSAP: `gsap.timeline().fromTo(wipe, {clipPath: coverFrom}, {clipPath: full, duration: .3, ease: 'power2.inOut'}).call(swap).to(wipe, {clipPath: revealTo, duration: .34, ease: 'power2.inOut'}, '+=.03')`.

## 11. The ceremony: a receipt that prints and curls

Each segment of the receipt contains all the segments after it, so rotating a late segment carries the tail with it:

```js
const nest = segs.reduceRight((inner, s, i) => `<div class="rseg" data-i="${i}"><div class="rin">${s}</div>${inner}</div>`, '');
// feed: 1.7 s in 18 steps (fast, pause, fast) like a thermal printer
rc.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(-55%)', offset: 0.35 }, { transform: 'translateY(-30%)', offset: 0.6 }, { transform: 'translateY(0)' }],
  { duration: 1700, easing: 'steps(18, end)', fill: 'forwards' });
// curl: the last three segments tilt 10, 18 and 26 degrees, compounding, with a spring
last.forEach((s, i) => s.animate([{ transform: 'rotateX(0)' }, { transform: `rotateX(${10 + i * 8}deg)` }],
  { duration: 900, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards', delay: i * 40 }));
```

```css
.receipt-wrap { perspective: 900px; }
.rseg { transform-origin: top; transform-style: preserve-3d; }
.receipt .rend { height: 12px; background: radial-gradient(circle at 8px 12px, transparent 6px, var(--paper) 6.5px) 0 0 / 16px 12px repeat-x; } /* torn edge */
```

Then the headline is revealed by the scan line, a small burst of stationery fires, focus moves to «تابع طلبك», and the cart empties (the empty state is now live).

## 12. The route map

The coast is an invented polygon (a crescent bay between two capes, an island, a far shore) extruded with a soft bevel. Blocks are one `InstancedMesh` scattered with a seeded generator, kept inside the land and off the route, taller near the centre:

```js
const sh = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.04, bevelSegments: 2 }), landMat);
slab.rotation.x = -Math.PI / 2;
// the route draws itself: a ghost tube for the whole way, a mint tube revealed by index range
this.tube.geometry.setDrawRange(0, Math.floor((this.tubeCount * p) / 6) * 6);   // whole triangles only
const pos = this.curve.getPointAt(p), ahead = this.curve.getPointAt(Math.min(1, p + 0.01));
this.scooter.position.set(pos.x, 0.2 + Math.abs(Math.sin(t * 9)) * 0.02, pos.z);  // a small road bounce
this.scooter.rotation.y = Math.atan2(-(ahead.z - pos.z), ahead.x - pos.x);        // faces the way it goes
// HTML labels follow the pins: project the pin top to screen space every frame
obj.getWorldPosition(v); v.y += 1.15; v.project(cam);
el.style.transform = `translate(${(v.x + 1) / 2 * w}px, ${(1 - v.y) / 2 * h}px) translate(-50%, -100%)`;
```

`progress` eases toward `target` at 1.6/s; the camera drifts by ±0.12 rad (never spins). Colors come from `--map-*` tokens and are re-read on the theme switch. Tune: draw your own coast in `js/data.js` (never trace a real one), block count 230, the route points.

## 13. EAN-13 barcodes

Real structure: start guard `101`, six left digits encoded L or G by the parity pattern of the first digit, centre guard `01010`, six right digits in R, end guard `101`; check digit with weights 1,3,1,3...

```js
function checksum(d12) { let s = 0; for (let i = 0; i < 12; i++) s += Number(d12.charAt(i)) * (i % 2 ? 3 : 1); return String((10 - (s % 10)) % 10); }
```

Bars are SVG `<rect>`s merged per run; guards run 8 px longer when digits are printed. Sample codes use the GS1 prefixes 200-299 (restricted circulation): valid barcodes that never collide with a real product. The same 13 digits are searchable.

## 14. Arabic-aware search

```js
IWD.normalize = (v) => String(v ?? '').normalize('NFKC').replace(DIAC, '')      // diacritics and tatweel
  .replace(/[آأإٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/ة/g, 'ه').replace(/[ىی]/g, 'ي')
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))                    // Arabic-Indic digits
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
```

All terms must appear in name + author + department; a query of 4+ digits searches the EAN. Matches are highlighted by whole words (`split(/(\s+)/)`), results enter with a clip-path from the start edge, 45 ms apart.

## 15. Words revealed by the scan line

Each whole word is clipped and uncovered from the start edge while a 3 px mint line rides its edge. A child element (the accent word) counts as one word.

```css
.w { display: inline-block; position: relative; clip-path: inset(-20% 0 -30% 100%); transition: clip-path 520ms var(--e-out); transition-delay: calc(var(--i) * 70ms + var(--d0, 0ms)); }
[dir="ltr"] .w { clip-path: inset(-20% 100% -30% 0); }
.is-in .w { clip-path: inset(-20% 0 -30% 0); }
.w::after { content: ""; position: absolute; top: 4%; bottom: 4%; left: 0; width: 3px; background: var(--accent); box-shadow: 0 0 12px var(--accent); opacity: 0; }
.is-in .w::after { animation: wscan 520ms var(--e-out) both; }   /* left: 100% -> 0, fades at the end */
```

Product cards use the same idea at card scale: the face is uncovered by a 700 ms sweep when the card enters the viewport.

## 16. Sound

All synthesized (Web Audio), silent until the sound button is pressed.

```js
function tone(freq, dur, { type = 'square', gain = 0.05, at = 0, slide = 0 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.type = 'lowpass'; f.frequency.value = 5200;                      // tames the square wave
  o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
beep()  { tone(1880, 0.09, { gain: 0.035 }); }                      // the scanner (rate-limited: one per 60 ms)
print() { for (let i = 0; i < 14; i++) tone(2600 + Math.random() * 400, 0.02, { gain: 0.012, at: i * 0.06 }); }
chime() { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.35, { type: 'sine', gain: 0.04, at: i * 0.07 })); }
```

Plus `drop` (low-passed noise 420 Hz + a sine falling 520 -> 312 Hz), `slap`, `ok` (1320 then 1760 Hz), `reject` (220 then 196 Hz squares), `pop`.

## 17. The still versions

Reduced motion composes the lane instead of freezing it at a random frame:

```js
still() {
  this.reduced = true; cancelAnimationFrame(this.raf);
  const near = belt.sort((a, b) => Math.abs(a.u - this.laserU) - Math.abs(b.u - this.laserU))[0];
  near.u = this.laserU - 0.75; near.m.position.x = this.F * near.u;          // just past the laser, cover visible
  const tg = this.tag(near, 0.6); this.tagPose(tg);                         // its tag at full size
  last.m.position.set(this.F * (bagU + 0.35), 0.35, 0.1); last.m.rotation.set(0.5, -0.4 * this.F, 0.6 * this.F); // one item mid-tumble
  this.render();
}
```

The receipt gets three printed lines, the order receipt appears printed and already curled, the map renders once at its progress, the sticker appears in place. Without WebGL the hero is a CSS still (typographic covers on a striped belt, the laser, one tag, the bag), the thumbnails are typographic covers and the map is an SVG of the same coast, blocks and route.
