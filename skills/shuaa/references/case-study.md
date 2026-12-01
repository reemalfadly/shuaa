# Case study: «قِرطاس» (Qirtas), a books and stationery marketplace

The approved build this skill was distilled from, retold under an invented product name. Shop names, people, addresses and the city are replaced with invented ones; every title, author, price and code in the sample data is invented. It covers what was specific to the scan line.

## Brief

A marketplace that gathers books and stationery from several bookshops into one basket and delivers the same day. Five screens: home, search and scan, cart and checkout on one page, tracking with substitutions, and "order again". Arabic first (RTL), night and day, phone first for checkout. The brief asked for something a customer would want to touch, not another grid of product cards, and for honesty at the till: prices, totals and delivery fees always visible.

## Metaphor candidates

| Candidate | Moves | Carries state | Marks a transition | Ceremony | Still frame | Verdict |
|---|---|---|---|---|---|---|
| A bookshop shelf | slides | weak | page of shelves | none | good | static, every bookstore uses it |
| A paper bag | fills | yes (fullness) | weak | handing over | good | one object, no rhythm |
| A price tag | swings | weak | weak | weak | good | became a detail of the winner |
| A receipt | prints | yes (lines) | weak | prints and curls | good | became the ceremony of the winner |
| A delivery map | drives | yes (progress) | weak | arrival | good | only one screen |
| **The checkout lane (the scan line)** | belt, laser, tumble | basket, threshold, stages | the laser sweep | the receipt | an item under the laser with its tag | **chosen** |

The scan line won because it is the only one in which the other candidates become parts: the tag pops when an item is scanned, the bag catches what was chosen, the receipt prints what was paid, the map continues the journey. It passes all five tests, and it is honest by nature: a till shows the price before you pay.

## Medium map as built

Load: the headline is revealed by the line word by word while the belt starts and the first item is scanned. Idle: the belt runs, items tumble into the bag, the live receipt keeps printing. Pointer: hover lifts an item; a click flies it to the cart; dragging the belt changes its speed. Transition: a graphite curtain behind a mint laser sweeps in the reading direction. Ceremony: the receipt prints and curls. Empty: an idle belt under a dimmed laser. Loading: an unscanned barcode skeleton. Error: a red line rejects the scan.

## Screens and signature moments

| Screen | Signature move | Supporting details |
|---|---|---|
| Home | the 3D lane: scan, beep, tag, tumble into the bag, live receipt | category price tags with a punched hole and a faint barcode; a reorder receipt; product cards scanned into view; the school-list burst with «+6» |
| Search and scan | the scanner sheet: brackets, a sweeping laser, a flash, the found product | instant Arabic-aware search, EAN lookup, recent queries, results entering from the start edge |
| Cart and checkout | the threshold as a filling barcode | one page: lines with steppers, address, four time slots (the fastest marked), name and email, a sticky summary; the receipt ceremony |
| Tracking | the route drawing itself over a 3D coast, the scooter riding it | stages as barcodes; a substitution card with a deadline bar and the «تم» stamp |
| Orders | past receipts with real EAN-13 barcodes | reorder sheet; every chosen item flies from its receipt to the cart |

Across screens: the fly-to-cart arc, the cart bar that squashes and the slapped-on «+1».

## Tokens as approved

Checkout graphite `#1b2024` for the counter (hero, masthead, cart bar, scanner, confirm) in both modes; a light store floor by day (`#f3f5f2`) and a graphite floor by night (`#121619`); one mint laser `#2ed5a9` for the scan line, the primary action and one word of the headline; receipts on paper `#fbfcfb`; stationery colors (pencil yellow, berry, sky, grape) only on departments, the sticker and the season block. Zain 300 against 900 for headlines, IBM Plex Sans Arabic for text.

## What the owner reacted to

The direction was approved from two recordings (desktop 1440 and phone 375), four stills and a five-line concept note, as one of five concept mockups shown together. The approval note leads with, in order: the belt where products are scanned and printed on a live receipt; the fun of the fly-to-cart, the «+1» sticker and the school-list burst; the receipt printing and curling, then the scooter on a self-drawing route over a stylised city; clarity (one action color, one-tap add, instant Arabic search, a scannable barcode, a substitution approved with a stamp); and the foundation (two typefaces, whole-word reveals, a 2D version without WebGL, a calm version for reduced motion). Those five lines became the medium map, the signature moments and the fallbacks of this skill. For publication, the original city outline and area names were replaced by an invented coast, and the catalogue was rewritten.

## Measured results (this skill's starter, Arabic content)

| Check | Result |
|---|---|
| `tools/check.py` | 20 PASS, 0 WARN, 0 FAIL: no remote URL; contrast AA in both modes (lowest pair: day accent text on bg 4.84:1); no letter splitting; reduced motion in CSS and JS |
| Weight | own code (HTML + CSS + JS) 171 KB of 250; three.js r170 674 KB of 800; fonts (Plex 400/600/700 + Zain 300/800/900, Arabic and Latin) 336 KB of 600 |
| `tools/record.mjs` (headless Chromium, software GL) | 5 runs (desktop, phone, desktop day, reduced motion, no WebGL), WebGL on where expected, 0 page or console errors; 59-61 fps sampled (headless numbers are not representative: record with `--headed` on real hardware) |
| English build (`--lang en`, Inter) | check.py 0 FAIL, recorder 0 errors; the belt, sweeps and transition run left to right |
| Budgets held | lane, overlay and map each one renderer, pixel ratio 1.75 (1.5 on phones), shadow maps 1024, 230 instanced blocks, text textures cached per product, loops stop off-screen and when hidden, adaptive quality steps down under 45 fps |

## What made it work

1. One medium with parts: belt, laser, tag, bag, receipt and route are one machine, so every screen feels like the same place.
2. Physical feedback over decoration: things land, squash, stick and print because something happened.
3. Honesty kept from the till: prices on every tag, the threshold as data, a real barcode on every receipt.
4. Direction is meaning: everything that travels moves in the reading direction, and flips cleanly for English.
5. The stills were composed, not frozen: an item under the laser with its tag, one hanging over the bag.
