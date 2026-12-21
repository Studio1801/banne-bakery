export const groups = [
  { id: 'bread', name: 'Bread', photo: 'baguette', alt: 'B’anne baguettes', detail: 'Sourdough, baguettes & more' },
  { id: 'pastry', name: 'Pastries & cookies', photo: 'croissant', alt: 'B’anne croissant', detail: 'Croissants, tarts & more' },
  { id: 'lunch', name: 'Lunch', photo: 'salami-swiss', alt: 'B’anne baguette sandwich', detail: 'Sandwiches on house bread' },
  { id: 'drinks', name: 'Drinks', photo: 'latte', alt: 'Latte from the bakery café', detail: 'Coffee, matcha & cold drinks' }
];

const inventory = {
  bread: [
    ['baguette', 'Baguette', 500, 'baguette'], ['epis', 'Épis de Blé', 600, 'epis'],
    ['batard', 'Sourdough Batard', 1500, 'batard'], ['boule', 'Sourdough Boule', 1500, 'boule'],
    ['chocolate-loaf', 'Chocolate Chocolate Chip Sourdough', 1200, 'chocolate-loaf'],
    ['cheese-bread', 'Cheese Bread', 1200], ['oat-bread', 'Oat Bread', 1000, 'oat-bread'],
    ['ciabatta', 'Ciabatta Roll 4 Pack', 650], ['pan-bread', 'Pan Bread', 900]
  ],
  pastry: [
    ['croissant', 'Croissant', 500, 'croissant'], ['chocolate-croissant', 'Chocolate Croissant', 550, 'chocolate-croissant'],
    ['almond-croissant', 'Almond Croissant', 650, 'almond-croissant'],
    ['ham-croissant', 'Ham & Cheese Croissant', 650], ['bacon-egg-croissant', 'Bacon & Egg Croissant', 750, 'bacon-egg-croissant'],
    ['kouign-amann', 'Plain Kouign Amann', 600, 'kouign-amann'], ['kouign-chocolate', 'Chocolate Kouign Amann', 650, 'kouign-chocolate'],
    ['kouign-strawberry', 'Strawberry Kouign Amann', 650, 'kouign-strawberry'],
    ['brioche', 'Cinnamon Sugar Brioche Bun', 400, 'brioche'], ['cinnamon-bun', 'Braided Cinnamon Bun', 500, 'cinnamon-bun'],
    ['cheese-danish', 'Sweet Cheese Danish', 450, 'cheese-danish'], ['apple-danish', 'Apple Danish', 450, 'apple-danish'],
    ['blueberry-scone', 'Blueberry Scone', 550, 'blueberry-scone'], ['cheddar-scone', 'Cheddar Chive Scone', 550],
    ['banana-bread', 'Chocolate Chip Banana Bread', 800, 'banana-bread'],
    ['spinach-bistro', 'Spinach Feta Bistro', 750], ['leek-bistro', 'Leek Parmesan Bistro', 750], ['tomato-bistro', 'Tomato Olive Bistro', 750],
    ['fruit-tart', 'Vanilla Cream Tart with Mixed Fruit', 650, 'fruit-tart'],
    ['raspberry-tart', 'Chocolate Cream Tart with Raspberries', 750],
    ['yuzu', 'Yuzu Tart', 650, 'yuzu'], ['passion-tart', 'Passion Fruit Tart', 650],
    ['apple-galette', 'Apple Galette', 600], ['berry-galette', 'Mixed Berry Galette', 600], ['peach-galette', 'Seasonal Peach Galette', 650],
    ['rye-cookie', 'Rye Chocolate Chip Cookie', 350, 'rye-cookie']
  ],
  lunch: [
    ['vegetarian', 'Vegetarian', 1050], ['salami-swiss', 'Salami & Swiss', 1050, 'salami-swiss'],
    ['prosciutto', 'Prosciutto & Brie', 1200], ['ham-havarti', 'Ham & Havarti', 1200],
    ['turkey-cheddar', 'Turkey & Cheddar', 1200], ['chicken-pesto', 'Chicken Pesto', 1200]
  ],
  drinks: [
    ['small-coffee', 'Small Drip Coffee', 400], ['large-coffee', 'Large Drip Coffee', 450],
    ['espresso', 'Espresso', 325], ['americano', 'Americano', 425], ['macchiato', 'Traditional Macchiato', 400],
    ['cortado', 'Cortado', 425], ['cappuccino', 'Cappuccino', 450, 'cappuccino'],
    ['latte', 'Latte', 500, 'latte'], ['flat-white', 'Flat White', 450],
    ['mocha', 'Mocha', 550, 'mocha'], ['hazelnut-mocha', 'Hazelnut Mocha', 575],
    ['white-mocha', 'White Mocha', 550], ['caramel-macchiato', 'Caramel Macchiato', 575],
    ['small-au-lait', 'Small Café Au Lait', 450], ['large-au-lait', 'Large Café Au Lait', 500],
    ['matcha', 'Matcha Latte', 750, 'matcha'], ['strawberry-matcha', 'Strawberry Matcha Latte', 800],
    ['hot-chocolate-small', 'Small Hot Chocolate', 375], ['hot-chocolate-large', 'Large Hot Chocolate', 425],
    ['milk', 'Milk', 300], ['chocolate-milk', 'Chocolate Milk', 300], ['steamed-milk', 'Steamed Milk', 425],
    ['green-tea', 'Cold Green Tea', 300, 'green-tea'], ['orange-juice', 'Orange Juice', 450],
    ['sparkling-water', 'Sparkling Water', 250, 'sparkling-water'], ['water', 'Water', 150, 'water'],
    ['coke', 'Coke', 200, 'coke'], ['diet-coke', 'Diet Coke', 200, 'diet-coke']
  ]
};

export const seed = {
  title: 'From our oven\nto Japantown.',
  intro: 'Handcrafted breads, fresh pastries, and coffee on Jackson Street.',
  featureTitle: 'It starts with sourdough.',
  featureText: 'Naturally fermented loaves are at the heart of B’anne. Pick up a boule for the table or a pastry for the walk home.',
  visitTitle: 'See you on Jackson Street.',
  photos: [
    { src: '/assets/hero-loaves.webp', alt: 'B’anne loaves, scones and buns laid out on linen' },
    { src: '/assets/hero-baskets.webp', alt: 'Sourdough loaves in woven baskets' },
    { src: '/assets/hero-dough.webp', alt: 'Hands shaping dough on a wooden bench' }
  ],
  featurePhoto: { src: '/assets/chocolate-loaf.webp', alt: 'A slice of B’anne’s chocolate chocolate chip sourdough' },
  visitPhoto: { src: '/assets/counter.webp', alt: 'The B’anne Bakery pastry counter on Jackson Street' },
  hours: [['08:00', '14:00'], null, null, null, ['08:00', '14:00'], ['08:00', '14:00'], ['08:00', '14:00']],
  exceptions: {
    '2026-12-23': ['08:00', '14:00'],
    '2026-12-25': null,
    '2026-12-26': null,
    '2026-12-27': null
  },
  items: Object.entries(inventory).flatMap(([group, rows]) =>
    rows.map(([id, name, cents, image]) => ({
      id, name, group, cents, soldOut: false,
      photo: image ? { src: '/assets/' + image + '.webp', alt: name } : null
    }))
  )
};


// Everything below is editable from /dashboard. Defaults reproduce the site as designed.
const coffeeIds = ['small-coffee', 'large-coffee', 'espresso', 'americano', 'macchiato', 'cortado', 'cappuccino', 'latte', 'flat-white',
  'mocha', 'hazelnut-mocha', 'white-mocha', 'caramel-macchiato', 'small-au-lait', 'large-au-lait'];
const sandwichNotes = {
  vegetarian: 'House baguette, brie, fig jam, baby arugula, balsamic vinegar, black pepper',
  'salami-swiss': 'House baguette, Euro butter, salami, Swiss cheese, pickles',
  prosciutto: 'House baguette, prosciutto, brie, herb butter, fig jam, baby arugula, black pepper',
  'ham-havarti': 'House baguette, ham, Havarti cheese, salted butter, tomato, romaine lettuce',
  'turkey-cheddar': 'House ciabatta, turkey, cheddar cheese, mayonnaise, shredded lettuce, tomato',
  'chicken-pesto': 'House ciabatta, house made pesto mayo, chicken, fresh mozzarella, tomato, arugula. Made to order and served warm.'
};
const menuRows = Object.entries(inventory).flatMap(([group, rows]) => rows.map(([id, name, cents]) => ({ id, group, name, cents })));
const pick = (test) => menuRows.filter(test).map(({ id, name, cents }) => ({ name, cents, note: sandwichNotes[id] || '', soldOut: false }));
const defaultMenu = [
  { jump: 'Bread', title: 'Breads', note: '', items: pick((row) => row.group === 'bread') },
  { jump: 'Pastries', title: 'Pastries', note: '', items: pick((row) => row.group === 'pastry' && !/tart|yuzu|galette|cookie/.test(row.id)) },
  { jump: '', title: 'Tarts', note: '', items: pick((row) => row.group === 'pastry' && /tart|yuzu/.test(row.id)) },
  { jump: '', title: 'Galettes', note: '', items: pick((row) => row.group === 'pastry' && /galette/.test(row.id)) },
  { jump: '', title: 'Cookies', note: '', items: pick((row) => row.group === 'pastry' && /cookie/.test(row.id)) },
  { jump: 'Sandwiches', title: 'Sandwiches', note: 'On our own baguette and ciabatta.', items: pick((row) => row.group === 'lunch') },
  { jump: 'Drinks', title: 'Coffee', note: '', items: pick((row) => coffeeIds.includes(row.id)) },
  { jump: '', title: 'Not coffee', note: '', items: pick((row) => row.group === 'drinks' && !coffeeIds.includes(row.id)) }
];
const clip = (file, title) => ({ title, video: '/assets/video/' + file + '.mp4', poster: '/assets/video/' + file + '.webp' });

Object.assign(seed, {
  business: {
    street: '224 Jackson Street, Suite 100', city: 'San Jose, CA 95112', phone: '(408) 709-7978',
    instagram: 'https://www.instagram.com/banne.sj/',
    orderUrl: 'https://order.spoton.com/so-banne-bakery-24688/san-jose-ca/BL-8969-7892-685F',
    maps: 'https://www.google.com/maps/search/?api=1&query=B%27anne+Bakery+224+Jackson+Street+San+Jose+CA',
    email: 'info@japantownbaking.com'
  },
  reelsTitle: 'From the kitchen',
  reels: [
    clip('strawberry-matcha', 'Strawberry Matcha Latte'), clip('pastries', 'Out of the oven'),
    clip('tarts-baguette', 'Fruit tarts and baguettes'), clip('chicken-pesto', 'Chicken Pesto'), clip('roast-beef', 'Roast beef sandwich')
  ],
  split: {
    title: 'Baked here, every morning.',
    text: 'Bread, pastries and sandwiches, made in the building on Jackson Street.',
    link: 'Our story',
    photo: { src: '/assets/home-sourdough.webp', alt: 'Sourdough loaves fresh from the oven' }
  },
  menu: defaultMenu,
  menuNote: 'Prices match our online ordering page and may change.',
  menuUpdated: '',
  visitIntro: 'Walk in at 224 Jackson Street in Japantown. Bread comes out of the oven through the morning, so the counter looks different at 8:00 am than it does at noon.',
  visitCaption: 'The counter on a Saturday morning.',
  story: {
    title: 'Our story',
    lede: 'The aroma of baking bread. A wonderful slice of chocolate cake.',
    intro: 'These are the experiences that take us back to memorable meals and close times with family. They’re also the inspiration for B’anne Japantown.',
    topPhoto: { src: '/assets/story-edith.webp', alt: 'Edith Pietkiewicz in the B’anne kitchen' },
    sections: [
      { heading: 'The baker', photo: null, caption: '',
        text: 'B’anne Bakery is a woman-owned bakery in the heart of Japantown, San Jose, built from a love of great bread and the craft behind it. Founder Edith Pietkiewicz trained at the renowned San Francisco Baking Institute, where she developed a deep respect for traditional bread baking and the patience it requires.\n\nBefore opening the bakery, Edith spent years refining her craft through early mornings, apprenticeships, and countless hours in a test kitchen perfecting recipes.' },
      { heading: 'The building', photo: { src: '/assets/story-jackson.webp', alt: 'Jackson Street in Japantown, decades ago, crowded with market stalls' },
        caption: 'Jackson Street, years ago. The Tsugaru Restaurant sign is on the right.',
        text: 'Located at 224 Jackson Street, the bakery occupies the former Tsugaru Sushi Restaurant building, originally built in 1939 and previously owned by the Dobashi family. Over the decades, it has been home to a grocery store, a bank, a Japanese restaurant, and finally a bakery, each adding to its rich history.' },
      { heading: 'The travels', photo: { src: '/assets/story-travels.webp', alt: 'A painted mill sign reading Kunstmühle Jakob Blum' },
        caption: 'From Edith and Steve’s travels in Europe.',
        text: 'Inspired by travels through Germany, Austria, France, and Switzerland, Edith and her husband, Steve, explored the heart of European baking culture. In Munich, Edith toured a bakery that milled its own flour and saw the full process, from wheat berries to beautifully baked loaves.\n\nVisits to pastry shops like Ladurée and Pierre Hermé in Paris deepened her appreciation for the artistry and community that bakeries bring. Edith is bringing that same cafe culture and sense of community to San Jose through B’anne Bakery.' },
      { heading: 'Today', photo: null, caption: '',
        text: 'Every item at B’anne Bakery is made with high-quality ingredients and care, from flaky pastries to naturally fermented sourdough breads. Inspired by European baking traditions, the bakery offers finely crafted baked goods in a warm, welcoming space for the community to gather and enjoy.' }
    ],
    endPhotos: [
      { src: '/assets/story-boules.webp', alt: 'A pile of B’anne sourdough boules' },
      { src: '/assets/story-cheese-bread.webp', alt: 'A torn loaf of B’anne cheese bread' }
    ]
  }
});

export const shop = {
  street: '224 Jackson Street, Suite 100',
  city: 'San Jose, CA 95112',
  phone: '(408) 709-7978',
  tel: '+14087097978',
  maps: 'https://www.google.com/maps/search/?api=1&query=B%27anne+Bakery+224+Jackson+Street+San+Jose+CA',
  instagram: 'https://www.instagram.com/banne.sj/',
  privacy: 'https://www.bannebakery.com/privacy-policy/',
  terms: 'https://www.bannebakery.com/terms-of-use/',
  currentOrder: 'https://order.spoton.com/so-banne-bakery-24688/san-jose-ca/BL-8969-7892-685F'
};

// Events and catering. Orders are private: each one has its own page at /order-status?code=…
Object.assign(seed, {
  eventsTitle: 'Events & catering',
  eventsIntro: 'Pastry tables for weddings, bread for a long dinner, and what’s coming up at the bakery.',
  // Sample events for the demo. Replace with real dates from the editor.
  events: [
    { name: 'Christmas Eve pre-order pickup', date: '2026-12-24', time: '8 am to 2 pm', place: '',
      text: 'Order loaves and pastries ahead and skip the line on Christmas Eve. Call or stop by to reserve yours.', link: '' },
    { name: 'Lunar New Year pastries', date: '2027-02-06', time: 'Opening until sold out', place: '',
      text: 'A small run of seasonal pastries for the New Year weekend, made for that Saturday only.', link: '' },
    { name: 'Pop-up at the Japantown Farmers Market', date: '2027-03-14', time: '9 am to 1 pm', place: 'Jackson and Taylor Streets',
      text: 'Sourdough, baguettes and a table of morning pastries, a few blocks from the shop.', link: '' }
  ],
  catering: {
    title: 'Catering and large orders',
    text: 'Tell us the date, how many guests and what you have in mind. We bake it all here on Jackson Street and plan the quantities with you.',
    photo: { src: '/assets/bread-table.webp', alt: 'Breads and pastries from B’anne laid out on a table' }
  },
  orders: [{
    code: 'EXAMPLE', event: 'Example wedding pastry table', client: 'Example client', date: '2027-02-13', time: '09:00',
    fulfilment: 'pickup', place: '', status: 'confirmed', updated: '2026-12-18T22:15:00.000Z',
    note: 'This is an example order to show how the page works. Your quantities are confirmed and baking starts the day before.',
    items: [
      { qty: 80, name: 'Croissant' }, { qty: 60, name: 'Chocolate Croissant' },
      { qty: 40, name: 'Vanilla Cream Tart with Mixed Fruit' }, { qty: 20, name: 'Ham & Cheese Croissant' }
    ]
  }]
});
