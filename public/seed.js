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
