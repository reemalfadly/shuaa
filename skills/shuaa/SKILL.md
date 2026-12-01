---
name: shuaa
description: "Shuaa (the scan line): build an immersive marketplace or e-commerce mockup whose medium is a checkout lane. Real 3D products ride a belt under a laser arch, beep, pop a price tag and tumble into a 3D bag that squashes as it catches them while a live receipt prints; products fly in 3D to the cart with a +1 sticker; a seasonal list bursts into the air; the free-delivery threshold is a filling barcode; the order receipt prints and curls; a scooter rides a self-drawing route over a stylised 3D coast; substitutions get a stamp; past receipts carry real EAN-13 barcodes; screens change with a laser sweep. Ships an Arabic/English starter (three.js, no CDN, day/night, phone, no-WebGL and reduced-motion stills). Use for marketplaces, grocery, bookshops, pharmacies, stationery, gift and reorder-heavy stores. Not for editorial, SaaS dashboards, single luxury products or cartless services. Arabic triggers: سوق إلكتروني، متجر فخم، تجربة شراء غامرة، خط المسح، سلة ثلاثية الأبعاد، إيصال يُطبع، تتبع الطلب على خريطة."
---

# Shuaa · شُعاع — the scan line

Reach for it when a product is a store whose core act is "put it in the basket". It supplies the medium, the moments and a working starter, and it delivers a mockup for approval, never production code.

## How a job runs

1. **Brief.** Ask in one short message for what is missing: the store, what it sells, its audience, its language (Arabic, English or both), its currency, and 3 to 5 screens it needs. Do not block on details: write sensible assumptions at the top of your plan.
2. **Map.** Show the person the medium map below adapted to their store (what moves on load, scan, add, checkout, tracking), and the screens with their one signature moment each. Ask for a go-ahead before building.
3. **Build** from the starter (section "Build it from the starter").
4. **Gate.** Run `tools/check.py` and the recorder, and read the stills yourself, including the reduced-motion and no-WebGL ones.
5. **Deliver** the folder (opens by double-click), the desktop and phone videos, 4 to 6 key stills, the check report and a short note on what is mocked. Ask for approval. Write no production code until the person approves.

## The metaphor

The whole store is a checkout lane seen up close. Every product is a real object that passes under a laser: the laser is the brand's single accent, the beep is its voice, the receipt is its memory. Looking is the belt moving; choosing is lifting an item off the belt; paying is the receipt printing; waiting is a courier on a route. Nothing is decoration: the price tag pops because the item was scanned, the bag squashes because something landed in it, the barcode fills because the basket grew. The interface keeps the cashier's honesty (prices, totals, codes) and adds the physical pleasure of the counter.

## Products it fits

Fits: marketplaces with many small items; grocery and quick commerce; bookshops and stationery; pharmacies and beauty counters; gift and toy shops; office supplies and B2B reordering; bakery or flower pre-orders with pickup; school-list and seasonal bundles.

Does not fit: editorial and reading products, SaaS dashboards, a luxury single-product page (the belt makes one object look like stock), services without a cart (clinics, courses), donations (a receipt-and-cart frame trivialises giving).

## Medium map

| State | What the scan line does |
|---|---|
| Load | The headline is revealed word by word by a laser line in the reading direction; the belt starts; the first item crosses the arch, beeps, its tag pops and the live receipt prints its first line. |
| Idle | The belt runs at 1.05 units/s; the laser hums (opacity 0.45 ± 0.08); items reach the end and tumble into the bag, which squashes. |
| Hover / pointer | The item under the pointer lifts 0.18; click lifts it off with a hop and a spin and it flies to the cart; dragging the belt sideways changes its speed (mouse only); product cards tilt 4°. |
| Screen transition | Laser sweep: a graphite curtain follows a mint line across the screen (300 ms), the screen swaps, a second pass uncovers it (340 ms), direction = reading direction. |
| Success / ceremony | Confirm: the receipt feeds from a printer slot in 18 steps (1.7 s), its last three segments curl with a spring, a small burst of stationery; later a «تم» stamp approves a substitution. |
| Empty state | An empty belt idles under a dimmed laser, with two ways to fill it: search or scan. |
| Loading | An unscanned barcode skeleton with a laser shuttling across it, until the 3D product face is ready. |
| Error | Scan rejected: a red line crosses the action, it shakes once (360 ms), two low pulses if sound is on, the field is marked and focused. |

## Signature moments, one per screen

| Screen | Signature move |
|---|---|
| Home | The lane: scan, beep, price tag, tumble into the bag, live receipt. Below it, product cards scanned into view, category price tags, and the seasonal burst («add the whole list» throws the products up in 3D, then every item flies to the cart and a «+6» sticker lands). |
| Search and scan | Instant Arabic-aware search (hamza, ta marbuta, diacritics, Arabic-Indic digits) and EAN lookup; the scanner sheet: corner brackets, a sweeping laser, a flash on "found". |
| Cart and checkout | The free-delivery threshold as a barcode that fills; one-page checkout; the receipt prints and curls on confirm. |
| Tracking | A stylised 3D coastal city, a route that draws itself (tube `setDrawRange`), a scooter riding it; stages as barcodes; the substitution stamp. |
| Orders | Past orders as receipts with real EAN-13 barcodes; reorder sends each chosen item flying from its receipt to the cart. |

Everywhere: a product flies in 3D to the cart (780 ms arc), the cart bar squashes and a «+1» sticker is slapped on it.

## Tokens

| Token | Night | Day |
|---|---|---|
| `--bg` | `#121619` oklch(19.7% 0.009 240) | `#f3f5f2` oklch(96.8% 0.004 135) |
| `--surface` | `#1b2125` oklch(24.3% 0.012 237) | `#ffffff` oklch(100% 0 0) |
| `--text` | `#eef2f0` oklch(95.8% 0.005 165) | `#15191c` oklch(21.1% 0.009 240) |
| `--text-muted` | `#a3aeaa` oklch(74.1% 0.014 172) | `#545e66` oklch(47.6% 0.018 242) |
| `--accent` (the laser) | `#2ed5a9` oklch(78.1% 0.146 170) | same |
| `--accent-text` | `#4fe0b8` oklch(81.9% 0.136 171) | `#0b7a5e` oklch(51.6% 0.101 169) |
| `--danger` | `#ff8f84` oklch(76.8% 0.137 27) | `#b3261e` oklch(50.1% 0.178 29) |
| `--graphite` (counter, both) | `#1b2024` oklch(24% 0.011 242) | same |
| `--paper` (receipts, both) | `#fbfcfb` oklch(99% 0.002 146) | same |

Stationery colors live only on category tags, the sticker and the season block: pencil `#ffc83d`, berry `#e8476f`, sky `#3d8bff`, grape `#7a54d8`. The laser never appears on anything that is not an action, the scan line itself or the one accent word.

Type: Zain 300/800/900 for display (a light line against a 900 line), IBM Plex Sans Arabic 400/600/700 for text, line height 1.7. English: a grotesque such as Inter 300/800.
Radii: 12 / 18 / 24 / 28, full pills; the category price tag uses `18px 18px 18px 60px` with a punched hole.
Motion: settle `cubic-bezier(.16,1,.3,1)`, spring `cubic-bezier(.34,1.56,.64,1)` (sticker, stamp, stepper, curl), laser crossing `cubic-bezier(.65,0,.35,1)`; word scan 520 ms with a 70 ms stagger; card sweep 700 ms; tag pop 125% at 250 ms, 100% at 400 ms, gone by 1.5 s; bag squash 330 ms, three half-waves; fly 780 ms; sticker 1.3 s; feed 1.7 s `steps(18)`; curl 900 ms spring.

## Build it from the starter

1. Create the mockup (the generator copies this skill's starter and fills its copy):
   `python "<skill folder>/scripts/new_mockup.py" <folder> --lang ar --title "<store name>" --vendor --font ibm-plex-sans-arabic:400,600,700 --font zain:300,800,900`
   `--vendor` downloads three.js once from the npm registry and verifies its sha512, so the mockup opens offline by double-click. Without network it still opens, in its no-WebGL version.
   (`--lang en` with `--font inter:300,800`, and set `--font-display`/`--font-body` in `css/tokens.css`).
2. Write the product's copy into a JSON with the keys of `templates/content.ar.json` and pass `--content my.json`. `TITLE` is the brand: it is printed on the bag, the scooter box and the receipt header; set `WORDMARK_LABEL` with it.
3. Replace the catalogue in `js/data.js` (ids, names in both languages, prices marked as examples in the currency set by `CURRENCY`, `CURRENCY_BEFORE` and `DECIMALS` in the content file; the sample uses Kuwaiti dinar, «د.ك» / KWD with three decimals, `kind`, colors, 12-digit codes in the GS1 200-299 range). Add a `kind` in `productMesh()` for any object the catalogue needs.
4. Redraw the coast in `js/data.js` (`LAND`, `ISLAND`, `FAR`, `ROUTE`): invent it; never trace a real city.
5. Tune at the `METAPHOR HOOK` comments: laser position and belt end (`Lane.resize`), tag shape, bag, threshold, transition, error, sounds.
6. Gate it: `python tools/check.py`, then `node tools/record.mjs --headed`; read the `desktop_*`, `phone_*`, `reduced-motion_*` and `no-webgl_*` stills yourself.

## Sound

Synthesized with Web Audio in `js/sound.js`, off by default, started only by the sound button (`aria-pressed`). Scanner beep 1880 Hz square 90 ms (rate-limited to one per 60 ms); thud into the bag (low-passed noise + falling sine); sticker slap; scanner "found" two-tone; reject (two low pulses); a thermal printer (14 ticks); a four-note chime on confirm.

## Fallbacks

- **No WebGL** (`?nogl`, no vendor file, blocked GPU): the hero becomes a designed still (typographic covers on a striped belt, the laser, one price tag, the bag); product faces are typographic covers; the map is an SVG of the same coast and route. Every action still works.
- **Reduced motion** (OS setting or `?static`): the lane renders one composed frame (an item under the laser with its tag, one hanging over the bag), the receipt shows three printed lines, words appear without the sweep, the screen cut is a swap, the receipt appears printed and curled, the map is frozen at its progress, the sticker appears without flying.

## Accessibility

AA contrast in both modes: `check.py` measures the main token pairs; check the graphite and paper islands (receipt, map) by eye or with a contrast tool after any colour change. The lane canvas is focusable: Enter adds the item under the laser; every product is also a real button in the grid and search. Adds are announced in a polite live region; dialogs (scanner, reorder, confirm) are labelled, take focus and close on Escape. Slot radios answer arrow keys, mirrored in RTL. RTL mirrors everything that travels: belt direction (`F = ±1`), word and card sweeps, the transition, receipt lines, the substitution arrow. Arabic is revealed by whole words; codes, emails and numbers sit in `dir="ltr"`.

## Anti-patterns

- A laser on everything: the mint belongs to the scan line, the primary action and one word.
- Stock 3D icons or photos on the belt: models are procedural and share one light, or the lane looks like a collage.
- Beeping on hover, or sound before consent.
- A belt that never pauses its tags: keep tag life at 1.5 s so the lane stays readable.
- Fly-to-cart for bulk adds without stagger (110-140 ms) and a single sticker at the end.
- Price tags with fake discounts or urgency counters; the counter stays honest.
- A real city outline, real street names, or real ISBNs in sample data.
- Letter-by-letter Arabic, a typewriter receipt, or a receipt whose lines appear one character at a time.

## Adapting it to three invented products

- **«سلّة الحيّ» (a neighbourhood grocer)**: produce, bread and cartons on the belt; the bag is a paper grocery bag; the threshold is "free cold-chain delivery"; substitutions are the main post-order moment.
- **«دواء قريب» (a pharmacy)**: boxes and bottles on a white counter in day mode only; the scanner reads a prescription code; the ceremony is a sealed paper bag with a pharmacy sticker; no bursts.
- **«رفّ المكتب» (office supplies for companies)**: reorder is the hero (receipts first), the belt shows the team's usual basket, approvals use the stamp, the route map becomes a delivery bay with time slots.

## Reference files

| File | Read it when |
|---|---|
| `references/recipes.md` | Building or tuning: lane scene, product models, tag, bag physics, pointer, fly and burst, route map, transition, receipt, barcodes, search, sound |
| `references/case-study.md` | You want the whole approved build told end to end («قِرطاس») |
| `templates/starter/` | Always: copy it with `scripts/new_mockup.py`, never start from scratch |
| `scripts/new_mockup.py` | Creating a new mockup |
| `templates/content.ar.json`, `content.en.json` | Writing the product's copy |
