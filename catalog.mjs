// Floor 1: 16 Indian Hypermarket & Grocery Sections (64 products, preserving grid & p1 pricing compatibility)
const rows = [
  ['Fruits & Vegetables', 'பழங்கள் & காய்கறிகள்', 'फल और सब्ज़ियाँ', '#57a65c',
    'Kashmiri Apple|Himachal Fresh|1 kg|149|169|produce;Yelakki Banana|Cauvery Farms|1 dozen|65|75|produce;Nattu Tomato|Pollachi Fresh|1 kg|48|55|produce;Ooty Carrot|Nilgiri Farm|500 g|35|45|produce'],
  ['Dairy & Aavin', 'பால் & தயிர்', 'डेयरी और दूध', '#4399df',
    'Aavin Curd|Aavin|500 g|55|60|cup;Milky Mist Paneer|Milky Mist|200 g|95|110|pack;Amul Pasteurised Butter|Amul|100 g|58|62|pack;Amul Cheese Slices|Amul|200 g|135|150|pack'],
  ['Milk, Ghee & Bakery', 'பால், நெய் & பேக்கரி', 'दूध, घी और बेकरी', '#c98b50',
    'Aavin Full Cream Milk|Aavin|1 L|64|68|carton;Aavin Agmark Ghee|Aavin|200 ml|145|160|cup;Modern Whole Wheat Bread|Modern|400 g|55|60|pack;Iyengar Plum Cake|Iyengar Bakery|250 g|159|180|box'],
  ['Biscuits & Indian Snacks', 'பிஸ்கட் & நொறுக்குத் தீனி', 'बिस्कुट और नमकीन', '#e8a333',
    'Britannia Milk Bikis|Britannia|200 g|35|40|pack;Britannia Good Day Cashew|Britannia|200 g|45|50|pack;Parle-G Gold Biscuits|Parle|250 g|30|35|pack;Haldiram Aloo Bhujia|Haldiram|200 g|55|65|bag'],
  ['Beverages, Tea & Coffee', 'பானங்கள், தேநீர் & காபி', 'पेय, चाय और कॉफी', '#e56b45',
    'Real Mixed Fruit Juice|Dabur Real|1 L|115|130|carton;Maaza Mango Drink|Maaza|600 ml|42|45|bottle;3 Roses Dust Tea|Brooke Bond|250 g|165|185|box;Narasus Filter Coffee|Narasus|200 g|110|125|pack'],
  ['Rice, Atta & Millets', 'அரிசி, கோதுமை & சிறுதானியம்', 'चावल, आटा और बाजरा', '#a6a05f',
    'India Gate Basmati Rice|India Gate|1 kg|155|180|bag;Aashirvaad Shudh Atta|Aashirvaad|5 kg|275|305|bag;Ragi Finger Millet Flour|24 Mantra|500 g|85|95|bag;Daawat Rozana Rice|Daawat|1 kg|115|130|bag'],
  ['Pulses & Lentils', 'பருப்பு வகைகள்', 'दाल और दलहन', '#d19b54',
    'Toor Dal Premium|Tata Sampann|1 kg|165|185|bag;Moong Dal Split|Tata Sampann|500 g|85|95|bag;Kabul Chana Chickpeas|Udhaiyam|500 g|75|90|bag;Urad Dal Whole|Udhaiyam|500 g|88|99|bag'],
  ['Cooking Oils', 'சமையல் எண்ணெய்', 'खाना पकाने का तेल', '#d9ad36',
    'Gold Winner Sunflower Oil|Gold Winner|1 L|145|160|bottle;Idhayam Gingelly Sesame Oil|Idhayam|500 ml|215|235|bottle;Fortune Soyabean Oil|Fortune|1 L|139|155|bottle;Saffola Gold Oil|Saffola|1 L|195|220|bottle'],
  ['Indian Spices & Masalas', 'மசாலா & மளிகை', 'भारतीय मसाले', '#ce5d45',
    'Aachi Turmeric Powder|Aachi|100 g|38|45|box;Sakthi Chilli Powder|Sakthi|100 g|62|70|box;Everest Garam Masala|Everest|100 g|88|98|box;Tata Iodised Salt|Tata Salt|1 kg|28|30|bag'],
  ['Personal Care & Ayurveda', 'தனிநபர் பராமரிப்பு', 'व्यक्तिगत देखभाल', '#9c80cb',
    'Medimix Classic Soap|Medimix|125 g|42|48|box;Himalaya Gentle Shampoo|Himalaya|200 ml|149|175|bottle;Cinthol Lime Soap|Cinthol|100 g|40|45|box;Dabur Red Toothpaste|Dabur|200 g|105|120|box'],
  ['Household Cleaning', 'வீட்டு சுத்தம்', 'घरेलू सफाई', '#44a6ad',
    'Surf Excel Easy Wash|Surf Excel|1 kg|145|160|bag;Vim Dishwash Gel|Vim|500 ml|105|119|bottle;Lizol Citrus Disinfectant|Lizol|1 L|185|210|bottle;Harpic Power Plus|Harpic|500 ml|99|112|bottle'],
  ['Frozen Foods & Ice Cream', 'உறைந்த உணவு & ஐஸ்கிரீம்', 'फ्रोज़न फूड और आइसक्रीम', '#62a9cf',
    'Arun Vanilla Ice Cream|Arun Icecreams|500 ml|135|150|cup;Safal Frozen Green Peas|Safal|500 g|105|120|bag;McCain French Fries|McCain|420 g|135|155|bag;Amul Kulfi Cup|Amul|100 ml|35|40|cup'],
  ['Chocolates & Indian Sweets', 'சாக்லேட் & இனிப்புகள்', 'चॉकलेट और मिठाई', '#945d6d',
    'Sunfeast Dark Fantasy|Sunfeast|150 g|90|105|box;Cadbury Dairy Milk|Cadbury|110 g|95|110|pack;A2B Mysore Pak|A2B|250 g|165|185|box;Haldiram Gulab Jamun|Haldiram|500 g|135|155|cup'],
  ['Crispy Chips & Crunch', 'சிப்ஸ் & மொறுமொறுப்பு', 'चिप्स और स्नैक्स', '#dc89a4',
    'Lays India Magic Masala|Lays|90 g|40|45|bag;Kurkure Masala Munch|Kurkure|90 g|20|25|bag;Bingo Mad Angles|Bingo|80 g|25|30|bag;Balaji Masala Wafers|Balaji|135 g|40|45|bag'],
  ['Baby & Kitchen Care', 'குழந்தை & சமையலறை', 'बेबी और किचन केयर', '#738d9b',
    'Himalaya Baby Lotion|Himalaya Baby|200 ml|185|210|bottle;Pampers Active Baby|Pampers|10 pcs|215|245|bag;Scotch-Brite Scrub Pad|Scotch-Brite|3 pcs|55|65|pack;Origami Kitchen Towel|Origami|2 rolls|115|135|pack'],
  ['Instant Meals & Noodles', 'உடனடி உணவு & நூடுல்ஸ்', 'इंस्टेंट नूडल्स और भोजन', '#e47736',
    'Maggi 2-Minute Noodles|Maggi|4 pack|56|60|pack;Sunfeast Yippee Noodles|Yippee|4 pack|52|58|pack;MTR Rava Idli Mix|MTR|500 g|125|140|box;Gits Gulab Jamun Mix|Gits|200 g|105|120|box']
];

export const sections = rows.map(([name, nameTa, nameHi, color], i) => ({
  id: `s${i + 1}`,
  floor: 1,
  name,
  nameTa,
  nameHi,
  color,
  aisle: i + 1,
  x: ((i % 4) - 1.5) * 8,
  z: (Math.floor(i / 4) - 1.5) * 8,
}));

export const products = rows.flatMap(([secName, , , color, items], i) =>
  items.split(';').map((s, j) => {
    const [name, brand, unit, price, mrp, kind] = s.split('|');
    return {
      id: `p${i * 4 + j + 1}`,
      sku: `HM1-${String(i * 4 + j + 1).padStart(4, '0')}`,
      floor: 1,
      department: secName,
      name,
      brand,
      unit,
      price: +price,
      mrp: +mrp,
      kind,
      section: sections[i].id,
      aisle: i + 1,
      shelf: j + 1,
      stock: 28 + ((i + j) % 15),
      color,
      description: `${brand} ${name} (${unit}) — Indian retail supermarket pack.`,
    };
  })
);

// Floor 2 (Fashion & Lifestyle) & Floor 3 (Electronics, Appliances, Food Court & Cinema)
export const mallSections = [
  // Floor 2 Showrooms (y = 5.5)
  { id: 'f2-ethnic', floor: 2, name: 'Vasthra Silks & Ethnic Wear', nameTa: 'வஸ்த்ரா பட்டு & பாரம்பரிய உடை', nameHi: 'वस्त्रा सिल्क और एथनिक वेयर', color: '#9c2d41', aisle: 17, x: -14, z: -12 },
  { id: 'f2-mens', floor: 2, name: 'Metro Menswear & Formals', nameTa: 'மெட்ரோ ஆண்கள் ஆடை', nameHi: 'मेट्रो मेन्सवेयर', color: '#274c6b', aisle: 18, x: 14, z: -12 },
  { id: 'f2-womens', floor: 2, name: 'Kaveri Women & Kids Studio', nameTa: 'காவேரி பெண்கள் & குழந்தைகள்', nameHi: 'कावेरी विमेन और किड्स', color: '#b55678', aisle: 19, x: -14, z: 2 },
  { id: 'f2-lifestyle', floor: 2, name: 'Aura Footwear, Watches & Perfumes', nameTa: 'ஆரா காலணி & வாசனை திரவியம்', nameHi: 'ऑरा फुटवियर और परफ्यूम', color: '#8f6b2e', aisle: 20, x: 14, z: 2 },
  // Floor 3 Electronics, Food Court & Cinema (y = 11.0)
  { id: 'f3-mobile', floor: 3, name: 'TechZone Mobiles & Laptops', nameTa: 'டெக்ஜோன் மொபைல் & லேப்டாப்', nameHi: 'टेकज़ोन मोबाइल और लैपटॉप', color: '#1b649c', aisle: 21, x: -15, z: -12 },
  { id: 'f3-appliances', floor: 3, name: 'HomePlus TVs & Appliances', nameTa: 'ஹோம்ப்ளஸ் டிவி & வீட்டு உபயோகம்', nameHi: 'होमप्लस टीवी और उपकरण', color: '#2d7a6e', aisle: 22, x: 15, z: -12 },
  { id: 'f3-foodcourt', floor: 3, name: 'Dakshin Food Court & Cafe', nameTa: 'தக்ஷின் உணவகம் & காபி', nameHi: 'दक्षिण फूड कोर्ट', color: '#c46a2b', aisle: 23, x: -15, z: 4 },
  { id: 'f3-cinema', floor: 3, name: 'CinePlex Multiplex & Arcade', nameTa: 'சினிப்ளெக்ஸ் திரையரங்கம் & ஆர்கேட்', nameHi: 'सिनेप्लेक्स मल्टीप्लेक्स', color: '#7a2c6e', aisle: 24, x: 15, z: 4 },
];

export const mallProducts = [
  // Floor 2 — Fashion & Lifestyle
  { id: 'm1', sku: 'HM2-0001', floor: 2, section: 'f2-ethnic', department: 'Traditional Indian Wear', name: 'Kanchipuram Zari Silk Saree', brand: 'Vasthra Silks', unit: '6.2 m w/ Blouse', price: 6499, mrp: 7999, kind: 'fashion', sizes: ['Free Size'], colors: ['Crimson Gold', 'Peacock Teal', 'Royal Magenta'], stock: 14, color: '#9c2d41', description: 'Handloom-inspired festive zari border silk saree.' },
  { id: 'm2', sku: 'HM2-0002', floor: 2, section: 'f2-ethnic', department: 'Traditional Indian Wear', name: 'Chanderi Embroidered Salwar Suit', brand: 'Vasthra Silks', unit: '3-Piece Set', price: 2499, mrp: 2999, kind: 'fashion', sizes: ['S', 'M', 'L', 'XL'], colors: ['Mustard', 'Emerald', 'Rose Pink'], stock: 18, color: '#b87628', description: 'Breathable cotton-silk kurta with dupatta and churidar.' },
  { id: 'm3', sku: 'HM2-0003', floor: 2, section: 'f2-ethnic', department: 'Traditional Indian Wear', name: 'Festive Cotton Kurta & Veshti', brand: 'Vasthra Men', unit: '2-Piece Set', price: 1599, mrp: 1999, kind: 'fashion', sizes: ['M', 'L', 'XL', 'XXL'], colors: ['Ivory Gold', 'Saffron', 'Navy'], stock: 22, color: '#d4b475', description: 'Pure combed cotton South Indian festive kurta set.' },
  { id: 'm4', sku: 'HM2-0004', floor: 2, section: 'f2-mens', department: 'Menswear', name: 'Oxford Formal Linen Shirt', brand: 'Metro Trends', unit: '1 Shirt', price: 1299, mrp: 1699, kind: 'fashion', sizes: ['S', 'M', 'L', 'XL'], colors: ['Sky Blue', 'Crisp White', 'Charcoal'], stock: 25, color: '#3b6a94', description: 'Tailored slim-fit breathable cotton-linen formal shirt.' },
  { id: 'm5', sku: 'HM2-0005', floor: 2, section: 'f2-mens', department: 'Menswear', name: 'Stretch Indigo Tapered Jeans', brand: 'Metro Denim', unit: '1 Pair', price: 1799, mrp: 2299, kind: 'fashion', sizes: ['30', '32', '34', '36'], colors: ['Dark Indigo', 'Slate Wash'], stock: 20, color: '#274263', description: '5-pocket comfort stretch denim jeans.' },
  { id: 'm6', sku: 'HM2-0006', floor: 2, section: 'f2-mens', department: 'Menswear', name: 'Active Dry-Fit Sports T-Shirt', brand: 'Pulse Athleisure', unit: '1 Tee', price: 699, mrp: 899, kind: 'fashion', sizes: ['S', 'M', 'L', 'XL'], colors: ['Forest Green', 'Jet Black', 'Coral'], stock: 30, color: '#2f6b4f', description: 'Moisture-wicking micro-mesh sportswear.' },
  { id: 'm7', sku: 'HM2-0007', floor: 2, section: 'f2-womens', department: 'Womens & Kids', name: 'Floral Block-Print Cotton Kurti', brand: 'Kaveri Studio', unit: '1 Kurti', price: 899, mrp: 1199, kind: 'fashion', sizes: ['XS', 'S', 'M', 'L', 'XL'], colors: ['Indigo Print', 'Terracotta'], stock: 26, color: '#b55678', description: 'Everyday Jaipur block-print A-line cotton kurti.' },
  { id: 'm8', sku: 'HM2-0008', floor: 2, section: 'f2-womens', department: 'Womens & Kids', name: 'Kids Festive Graphic Tee & Shorts', brand: 'Little Stars', unit: '2-Piece Set', price: 749, mrp: 999, kind: 'fashion', sizes: ['4-5Y', '6-7Y', '8-9Y'], colors: ['Sunshine Yellow', 'Aqua'], stock: 24, color: '#e09834', description: 'Soft organic cotton kids summer outfit.' },
  { id: 'm9', sku: 'HM2-0009', floor: 2, section: 'f2-lifestyle', department: 'Footwear & Accessories', name: 'Velocity Running Sneakers', brand: 'Stride India', unit: '1 Pair', price: 2199, mrp: 2799, kind: 'fashion', sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'], colors: ['Midnight/Lime', 'White/Navy'], stock: 16, color: '#394654', description: 'Cushioned EVA sole breathable mesh running shoes.' },
  { id: 'm10', sku: 'HM2-0010', floor: 2, section: 'f2-lifestyle', department: 'Footwear & Accessories', name: 'Chrono Steel Analog Watch', brand: 'Aura Time', unit: '1 Watch', price: 3499, mrp: 4299, kind: 'fashion', sizes: ['Standard'], colors: ['Silver Dial', 'Obsidian Black'], stock: 12, color: '#6b757d', description: 'Water-resistant stainless steel bracelet watch.' },
  { id: 'm11', sku: 'HM2-0011', floor: 2, section: 'f2-lifestyle', department: 'Footwear & Accessories', name: 'Sandalwood & Oud Eau de Parfum', brand: 'Aura Scents', unit: '100 ml', price: 1499, mrp: 1899, kind: 'bottle', sizes: ['100 ml'], colors: ['Amber Glass'], stock: 19, color: '#8f6b2e', description: 'Long-lasting Mysuru sandalwood and spice fragrance.' },
  { id: 'm12', sku: 'HM2-0012', floor: 2, section: 'f2-lifestyle', department: 'Footwear & Accessories', name: 'Structured Vegan Leather Handbag', brand: 'Aura Accessories', unit: '1 Bag', price: 1899, mrp: 2499, kind: 'fashion', sizes: ['Medium'], colors: ['Tan Cognac', 'Classic Black'], stock: 15, color: '#7d4d2c', description: 'Everyday tote handbag with laptop sleeve.' },

  // Floor 3 — Electronics, Home Appliances, Food Court & Cinema Demo
  { id: 'e1', sku: 'HM3-0001', floor: 3, section: 'f3-mobile', department: 'Smartphones & Computing', name: 'Nova 5G AMOLED Smartphone', brand: 'IndiTech', unit: '8GB / 256GB', price: 24999, mrp: 28999, kind: 'electronics', specs: '6.7" 120Hz AMOLED · 50MP OIS · 5000mAh 67W Fast Charge', stock: 16, color: '#1b649c', description: 'Dual-SIM 5G smartphone with 120Hz OLED display.' },
  { id: 'e2', sku: 'HM3-0002', floor: 3, section: 'f3-mobile', department: 'Smartphones & Computing', name: 'AeroBook 14 Thin Laptop', brand: 'IndiTech', unit: '16GB / 512GB SSD', price: 48999, mrp: 56999, kind: 'electronics', specs: '14" FHD IPS · 13th Gen Core i5 · 1.38 kg Aluminium Body', stock: 10, color: '#455464', description: 'Lightweight student & office ultrabook with backlit keyboard.' },
  { id: 'e3', sku: 'HM3-0003', floor: 3, section: 'f3-mobile', department: 'Smartphones & Computing', name: 'Studio ANC Wireless Headphones', brand: 'SonicWave', unit: 'Bluetooth 5.3', price: 3999, mrp: 4999, kind: 'electronics', specs: '45dB Hybrid ANC · 50h Battery · USB-C Fast Charge', stock: 22, color: '#272c34', description: 'Over-ear active noise-cancelling headphones.' },
  { id: 'e4', sku: 'HM3-0004', floor: 3, section: 'f3-mobile', department: 'Smartphones & Computing', name: 'FitPulse AMOLED Smartwatch', brand: 'IndiTech', unit: '1.43" GPS', price: 2999, mrp: 3999, kind: 'electronics', specs: 'Bluetooth Calling · SpO2 & HR · IP68 Waterproof', stock: 25, color: '#233648', description: 'Always-on AMOLED fitness & calling smartwatch.' },
  { id: 'e5', sku: 'HM3-0005', floor: 3, section: 'f3-mobile', department: 'Smartphones & Computing', name: 'Dual-Band Wi-Fi 6 Router', brand: 'NetLink', unit: 'AX3000', price: 3499, mrp: 4299, kind: 'electronics', specs: '3000 Mbps · 4 High-Gain Antennas · Gigabit LAN', stock: 18, color: '#1f2832', description: 'High-speed home & gaming Wi-Fi 6 router.' },
  { id: 'e6', sku: 'HM3-0006', floor: 3, section: 'f3-appliances', department: 'TVs & Home Appliances', name: 'Vision 55" 4K QLED Smart TV', brand: 'HomePlus', unit: '55 Inch', price: 39999, mrp: 49999, kind: 'electronics', specs: '4K HDR10+ · Dolby Atmos 30W · Google TV OS', stock: 8, color: '#1b2028', description: 'Bezel-less 4K QLED television for living rooms.' },
  { id: 'e7', sku: 'HM3-0007', floor: 3, section: 'f3-appliances', department: 'TVs & Home Appliances', name: 'FrostFree 320L Inverter Fridge', brand: 'HomePlus', unit: '320 Litres', price: 28999, mrp: 33999, kind: 'electronics', specs: '3-Star Digital Inverter · Convertible Freezer · Toughened Glass', stock: 7, color: '#4c5660', description: 'Convertible double-door refrigerator.' },
  { id: 'e8', sku: 'HM3-0008', floor: 3, section: 'f3-appliances', department: 'TVs & Home Appliances', name: 'Preethi Zodiac 750W Mixer Grinder', brand: 'Preethi', unit: '5 Jars', price: 6999, mrp: 8499, kind: 'electronics', specs: '750W Vega W5 Motor · Master Chef Food Processor Jar', stock: 15, color: '#2b323a', description: 'Heavy-duty South Indian wet grinding & blending system.' },
  { id: 'e9', sku: 'HM3-0009', floor: 3, section: 'f3-appliances', department: 'TVs & Home Appliances', name: 'Prestige 2000W Induction Cooktop', brand: 'Prestige', unit: 'Touch Panel', price: 2699, mrp: 3499, kind: 'electronics', specs: '2000W Micro-Crystal Plate · Indian Menu Presets', stock: 20, color: '#1c1f24', description: 'Energy-efficient Indian cooking induction stove.' },
  { id: 'e10', sku: 'HM3-0010', floor: 3, section: 'f3-appliances', department: 'TVs & Home Appliances', name: 'RO+UV Mineral Water Purifier', brand: 'PureJal', unit: '8L Tank', price: 11499, mrp: 13999, kind: 'electronics', specs: 'RO + UV + Copper Active · 8L Storage Tank', stock: 12, color: '#e0e6ea', description: 'Multi-stage drinking water purifier.' },
  { id: 'e11', sku: 'HM3-0011', floor: 3, section: 'f3-foodcourt', department: 'Dakshin Food Court (Demo)', name: 'Madras Filter Coffee & Mini Tiffin', brand: 'Dakshin Kitchen', unit: '1 Combo (Demo)', price: 180, mrp: 210, kind: 'cup', demoOnly: true, specs: 'Interactive Food Court Demo · Idli, Vada, Pongal & Brass Davara Coffee', stock: 50, color: '#c46a2b', description: 'Food court demonstration showcase item.' },
  { id: 'e12', sku: 'HM3-0012', floor: 3, section: 'f3-cinema', department: 'CinePlex Multiplex (Demo)', name: 'CinePlex Gold Ticket + Caramel Popcorn', brand: 'CinePlex', unit: 'Demo Pass', price: 390, mrp: 450, kind: 'box', demoOnly: true, specs: 'Interactive Cinema Lobby Demo · Screen 01 Dolby Atmos Showcase', stock: 50, color: '#7a2c6e', description: 'Multiplex demonstration ticket & popcorn pass (not a real cinema booking).' },
];

export const allProducts = [...products, ...mallProducts];
export const allSections = [...sections, ...mallSections];
