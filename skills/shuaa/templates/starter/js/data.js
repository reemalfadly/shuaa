// data.js: the sample catalogue. EVERYTHING here is invented: titles, authors, prices, codes, order numbers and the map.
// METAPHOR HOOK: replace this file with the product's own catalogue. Keep the shape: id, name, by, cat, price, kind, color, ean.
//   kind  = the 3D model and the typographic face (book, notebook, pen, pencil, sticky, ruler, eraser, colors, case, bag)
//   ean   = 12 digits; the 13th (check digit) is computed. Sample codes use the GS1 prefixes 200-299, which are reserved
//           for internal use and never point to a real product.
(function () {
  'use strict';
  const IWD = window.IWD;
  const L = (ar, en) => (IWD.env.lang.startsWith('ar') ? ar : en);

  const CATS = [
    { id: 'books', name: L('كتب', 'Books'), sub: L('روايات، أطفال، فكر', 'Novels, children, ideas'), hue: '#7A54D8', ink: '#ffffff' },
    { id: 'stationery', name: L('قرطاسية', 'Stationery'), sub: L('دفاتر، أقلام، ألوان', 'Notebooks, pens, colours'), hue: '#E8476F', ink: '#15191C' },
    { id: 'school', name: L('مستلزمات مدرسية', 'School supplies'), sub: L('حقائب، أدوات هندسة، ألوان', 'Bags, geometry sets, colours'), hue: '#FFC83D', ink: '#15191C' },
  ];

  // Prices are examples (Kuwaiti dinar, three decimals, as set by CURRENCY and DECIMALS in the content file).
  const PRODUCTS = [
    { id: 'hourglass', name: L('ساعة الرمل الزرقاء', 'The Blue Hourglass'), by: L('مازن العطّار', 'Mazen Al-Attar'), cat: 'books', price: 4.25, kind: 'book', color: '#5E3C22', ean: '200140103021', popular: true },
    { id: 'paper', name: L('مدينة تحت الورق', 'A City Under Paper'), by: L('يُمنى الدرّاج', 'Yumna Al-Darraj'), cat: 'books', price: 3.5, kind: 'book', color: '#1D3F7A', ean: '200140102116' },
    { id: 'whale', name: L('الحوت الذي تعلّم القراءة', 'The Whale Who Learned to Read'), by: L('ليان القصّاب', 'Layan Al-Qassab'), cat: 'books', price: 2.0, kind: 'book', color: '#D19A35', ink: '#1f1607', ean: '200140101454', popular: true },
    { id: 'dots', name: L('حديقة النقاط الصغيرة', 'The Garden of Small Dots'), by: L('ليان القصّاب', 'Layan Al-Qassab'), cat: 'books', price: 1.75, kind: 'book', color: '#19665F', ean: '200140101003' },
    { id: 'grid', name: L('دفتر مربعات A5', 'Grid notebook A5'), cat: 'stationery', price: 0.75, kind: 'notebook', color: '#3D8BFF', ean: '210110450021', popular: true },
    { id: 'lanterns', name: L('دفتر الفوانيس السبعة', 'Seven Lanterns notebook'), cat: 'stationery', price: 0.85, kind: 'notebook', color: '#7A54D8', ean: '210110450038' },
    { id: 'sticky', name: L('ملاحظات لاصقة، 6 ألوان', 'Sticky notes, 6 colours'), cat: 'stationery', price: 0.95, kind: 'sticky', color: '#FFC83D', ean: '210110450045', popular: true },
    { id: 'pens', name: L('قلم حبر جاف أزرق، 10 أقلام', 'Blue ballpoint pens, pack of 10'), cat: 'stationery', price: 1.2, kind: 'pen', color: '#2B5BD7', ean: '210110450052' },
    { id: 'colors', name: L('ألوان خشبية، 24 لونًا', 'Colouring pencils, 24 colours'), cat: 'stationery', price: 2.25, kind: 'colors', color: '#E8476F', ean: '210110450069', popular: true },
    { id: 'case', name: L('مقلمة قماشية', 'Fabric pencil case'), cat: 'school', price: 1.5, kind: 'case', color: '#2ED5A9', ean: '210110450076' },
    { id: 'bag', name: L('حقيبة مدرسية', 'School backpack'), cat: 'school', price: 9.9, kind: 'bag', color: '#E8476F', ean: '210110450083', popular: true },
    { id: 'pencils', name: L('أقلام رصاص HB، 12 قلمًا', 'HB pencils, pack of 12'), cat: 'school', price: 0.9, kind: 'pencil', color: '#FFC83D', ean: '210110450090', popular: true },
    { id: 'ruler', name: L('مسطرة 30 سم', 'Ruler, 30 cm'), cat: 'school', price: 0.35, kind: 'ruler', color: '#FFC83D', ean: '210110450106' },
    { id: 'eraser', name: L('ممحاة وبرّاية', 'Eraser and sharpener'), cat: 'school', price: 0.4, kind: 'eraser', color: '#3D8BFF', ean: '210110450113' },
  ];
  // The substitute offered when an item runs out (tracking screen).
  const SUBSTITUTE = { id: 'colors-tin', name: L('ألوان خشبية، 24 لونًا، علبة معدنية', 'Colouring pencils, 24 colours, metal tin'), cat: 'stationery', price: 2.25, kind: 'colors', color: '#7A54D8', ean: '210110450120' };
  const byId = (id) => PRODUCTS.find((p) => p.id === id) || (id === SUBSTITUTE.id ? SUBSTITUTE : null);

  IWD.data = {
    CATS, PRODUCTS, SUBSTITUTE, byId,
    FREE_FROM: 10, // delivery is on the store from this subtotal (example, in the content file's currency)
    FEE: 1,
    // The cart starts with a sample basket so the checkout and the receipt can be reviewed at once.
    DEMO_CART: [['hourglass', 1], ['grid', 2], ['pens', 1]],
    SEASON_LIST: ['bag', 'case', 'pencils', 'ruler', 'eraser', 'grid'],
    SCAN_DEMO: 'whale', // the book the scanner sheet "finds"
    ORDER_BARCODE: '290270000000',
    PAST_ORDERS: [
      { id: '48213', day: 0, items: [['grid', 3], ['pencils', 1], ['eraser', 2], ['colors', 1]] },
      { id: '47106', day: 1, items: [['whale', 1], ['sticky', 2], ['ruler', 1]] },
    ],
    PAST_DAYS: [L('الخميس الماضي', 'last Thursday'), L('قبل أسبوعين', 'two weeks ago')],

    // ---- The map: a stylised coastal city, NOT a real place. Units are scene metres on the x/z plane;
    // the sea lies toward negative z (away from the camera). METAPHOR HOOK: draw your own coast.
    // A crescent bay between two capes, one island at its mouth, a far shore on the horizon.
    LAND: [[-14, 9], [-14, -4.0], [-10, -4.8], [-7, -4.0], [-5.6, -5.2], [-4.4, -4.6], [-3.4, -3.2], [-2, -1.6], [-0.6, -1.0], [0.8, -1.0], [2.2, -1.5], [3.4, -2.6], [4.4, -4.0], [5.4, -5.0], [6.6, -4.9], [8.4, -4.1], [11, -3.8], [14, -4.2], [14, 9]],
    ISLAND: [[-1.2, -4.3], [-0.2, -4.9], [1.4, -4.8], [2.0, -4.1], [1.0, -3.6], [-0.4, -3.6]],
    FAR: [[-14, -8.6], [-8, -8.0], [-3, -8.8], [2, -8.4], [7, -9.0], [14, -8.4], [14, -14], [-14, -14]],
    ROUTE: [[-8.0, -2.6], [-6.0, -3.1], [-4.3, -2.0], [-2.5, -0.4], [-0.5, 0.2], [1.5, -0.2], [3.1, -1.5], [4.6, -2.8]],
  };
})();
