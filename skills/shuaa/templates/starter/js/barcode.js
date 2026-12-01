// barcode.js: real EAN-13 structure (guard bars, L/G/R digit codes, first-digit parity, check digit), drawn as SVG bars.
// The barcode is data, not an illustration: the same 13 digits are searchable on the search screen.
(function () {
  'use strict';
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  // Check digit: weights 1,3,1,3... over the first 12 digits.
  function checksum(d12) {
    let s = 0;
    for (let i = 0; i < 12; i++) s += Number(d12.charAt(i)) * (i % 2 ? 3 : 1);
    return String((10 - (s % 10)) % 10);
  }
  // 95 modules: 101 + 6 left digits (L or G by parity of the first digit) + 01010 + 6 right digits (R) + 101.
  function ean13(d12) {
    const code = d12 + checksum(d12), first = Number(code.charAt(0));
    let bits = '101';
    for (let i = 1; i <= 6; i++) bits += (PARITY[first].charAt(i - 1) === 'L' ? L : G)[Number(code.charAt(i))];
    bits += '01010';
    for (let i = 7; i <= 12; i++) bits += R[Number(code.charAt(i))];
    return { code, bits: bits + '101' };
  }
  // SVG bars. Guard bars run longer when the digits are printed underneath, like a real label.
  function svg(d12, { h = 56, digits = true, color = 'currentColor', cls = '' } = {}) {
    const { code, bits } = ean13(d12);
    const guards = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);
    let x = 0, rects = '';
    while (x < bits.length) {
      if (bits.charAt(x) === '1') {
        let w = 1;
        while (bits.charAt(x + w) === '1') w++;
        rects += `<rect x="${x + 9}" y="0" width="${w}" height="${digits && !guards.has(x) ? h - 8 : h}"/>`;
        x += w;
      } else x++;
    }
    const txt = digits ? `<text x="4" y="${h + 3}" font-size="9">${code.charAt(0)}</text><text x="33" y="${h + 3}" font-size="9" text-anchor="middle" letter-spacing="1.4">${code.slice(1, 7)}</text><text x="79" y="${h + 3}" font-size="9" text-anchor="middle" letter-spacing="1.4">${code.slice(7)}</text>` : '';
    return `<svg class="bc ${cls}" viewBox="0 0 113 ${digits ? h + 6 : h}" fill="${color}" aria-hidden="true" style="direction:ltr">${rects}${txt}</svg>`;
  }
  window.IWD.barcode = { checksum, ean13, svg, full: (d12) => d12 + checksum(d12) };
})();
