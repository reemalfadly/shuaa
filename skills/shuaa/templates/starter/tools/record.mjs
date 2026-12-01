#!/usr/bin/env node
// Record the mockup for review: a desktop video, a phone video, key stills per screen and mode,
// a reduced-motion still set, a no-WebGL still, and a report (console errors, frame rate, WebGL state).
//
//   npm i -D playwright && npx playwright install chromium     (once, in the mockup folder)
//   node tools/record.mjs                    headless (frame rate is NOT representative: software GPU)
//   node tools/record.mjs --headed           real GPU: use this for the video you show
//   node tools/record.mjs --out deliverables --seconds 6
//   node tools/record.mjs --url https://example.com   any page: desktop + phone scroll-through (for reference study)
//
// Output (default ./deliverables): desktop.webm/.mp4, phone.webm/.mp4, stills/*.png, report.json.
// Exit code 1 if the page threw errors or logged console errors.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const HEADED = process.argv.includes('--headed');
const OUT = resolve(arg('--out', join(root, 'deliverables')));
const SECONDS = Number(arg('--seconds', 6));
const URL0 = arg('--url', pathToFileURL(join(root, 'index.html')).href);
// --url records any page (a reference site, a deployed build): scroll-through videos and stills only.
const SITE = process.argv.includes('--url');
if (SITE && !/^https?:$/.test(new URL(URL0).protocol)) { console.error('--url must start with http:// or https://'); process.exit(2); }

// Find Playwright installed next to the mockup (npm i -D playwright in this folder), or in the current folder.
async function loadPlaywright() {
  const bases = [join(root, 'x.js'), join(process.cwd(), 'x.js')];
  for (const b of bases) {
    try { const p = createRequire(b).resolve('playwright'); return (await import(pathToFileURL(p).href)).default ?? (await import(pathToFileURL(p).href)); } catch {}
  }
  console.error('Playwright not found. In the mockup folder run:\n  npm i -D playwright\n  npx playwright install chromium');
  process.exit(2);
}
const { chromium } = await loadPlaywright();

mkdirSync(join(OUT, 'stills'), { recursive: true });
const report = { url: URL0, headed: HEADED, runs: [], errors: [] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const withParams = (u, params) => { const x = new URL(u); for (const [k, v] of Object.entries(params)) x.searchParams.set(k, v); x.hash = ''; return x.href; };

async function run(name, ctxOpts, { video = true, params = {}, stillsOnly = false, introWait = 6500 } = {}) {
  const browser = await chromium.launch({ headless: !HEADED, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
  const vdir = join(OUT, '_video_' + name);
  const ctx = await browser.newContext({ ...ctxOpts, ...(video ? { recordVideo: { dir: vdir, size: ctxOpts.viewport } } : {}) });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(SITE ? URL0 : withParams(URL0, params), { waitUntil: 'load' });
  if (!SITE) await page.evaluate(() => window.__mockup && window.__mockup.ready);
  // Screen names come from the page: keep only safe characters before using them in file names.
  const screens = (SITE ? ['page'] : await page.evaluate(() => window.__mockup.screens)).map((x) => String(x).replace(/[^\w-]/g, '_'));
  const fps = [];
  // Frames counted over one second inside the page.
  const sampleFps = async () => fps.push(await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : r(n); }; requestAnimationFrame(f); })));
  if (SITE) await wait(2000);
  else if (introWait > 3500) { // catch the signature moment mid-intro (the medium writing the word), then let it finish
    await wait(3300); await page.screenshot({ path: join(OUT, 'stills', `${name}_intro-medium.png`) }); await wait(introWait - 3300);
  } else await wait(introWait); // the still versions have no intro to wait for
  for (const s of screens) {
    if (s !== screens[0]) { await page.evaluate((n) => window.__mockup.go(n), s); await wait(1800); } // the cut between screens lasts about 1.5 s
    await page.screenshot({ path: join(OUT, 'stills', `${name}_${s}.png`) });
    await sampleFps();
    if (!stillsOnly) { // scroll through the screen so scroll-linked motion is on the record
      const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const steps = Math.max(1, Math.round((SECONDS * 1000) / 60));
      for (let i = 1; i <= steps && h > 0; i++) { await page.mouse.wheel(0, h / steps); await wait(60); }
      await sampleFps();
      const trigger = SITE ? null : await page.$(`#s-${s} [data-ceremony-trigger]`);
      if (trigger) { await trigger.click().catch(() => {}); await wait(2600); await page.screenshot({ path: join(OUT, 'stills', `${name}_${s}_ceremony.png`) }); await wait(1200); }
      await page.evaluate(() => scrollTo(0, 0)); await wait(400);
    }
  }
  const info = SITE ? { gl: null, rm: null, quality: null } : await page.evaluate(() => ({ gl: window.__mockup.gl, rm: window.__mockup.rm, quality: window.__mockup.quality }));
  await ctx.close(); await browser.close();
  if (video && existsSync(vdir)) {
    const f = readdirSync(vdir).find((x) => x.endsWith('.webm'));
    if (f) {
      const webm = join(OUT, `${name}.webm`); renameSync(join(vdir, f), webm);
      const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', join(OUT, `${name}.mp4`)]);
      if (ff.status !== 0) console.log(`  (ffmpeg not available: kept ${name}.webm only)`);
    }
    rmSync(vdir, { recursive: true, force: true });
  }
  const avg = fps.length ? fps.reduce((a, b) => a + b, 0) / fps.length : 0;
  if (!SITE && !params.nogl && info.gl === false) errs.push('WebGL is off in this run: the video shows the still version. Record with --headed on a machine with a GPU.');
  report.runs.push({ name, ...info, fpsAvg: Math.round(avg), fpsMin: Math.round(Math.min(...fps)), errors: errs });
  report.errors.push(...errs.map((e) => `[${name}] ${e}`));
  console.log(`${name.padEnd(16)} gl=${info.gl} rm=${info.rm} fps avg ${Math.round(avg)} min ${Math.round(Math.min(...fps))} errors ${errs.length}`);
}

await run('desktop', { viewport: { width: 1440, height: 900 } }, { params: { theme: 'night' } });
await run('phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, { params: { theme: 'night' } });
if (!SITE) {
await run('desktop-day', { viewport: { width: 1440, height: 900 } }, { video: false, params: { theme: 'day' }, stillsOnly: true });
await run('reduced-motion', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, { video: false, params: { theme: 'night' }, stillsOnly: true, introWait: 800 });
await run('no-webgl', { viewport: { width: 1440, height: 900 } }, { video: false, params: { nogl: '1', theme: 'night' }, stillsOnly: true, introWait: 800 });
}

if (!HEADED) report.note = 'Headless Chromium may render WebGL without the GPU and records video at about 25 fps: these frame rates are not representative. Record with --headed on real hardware for the video and the numbers you show.';
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log(`\nSaved to ${OUT}\n${report.errors.length ? 'ERRORS:\n  ' + report.errors.join('\n  ') : 'No page or console errors.'}`);
process.exit(report.errors.length && !SITE ? 1 : 0); // a foreign site's own errors do not fail the run
