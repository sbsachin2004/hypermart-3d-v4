const rows = [
['Fruits & Vegetables','#57a65c','Apple|Royal Orchard|1 kg|149|169|produce;Banana|Fresh Farm|1 dozen|65|75|produce;Tomato|Fresh Farm|1 kg|48|55|produce;Carrot|Fresh Farm|500 g|35|45|produce'],
['Dairy Products','#4399df','Fresh Curd|Daily Dairy|500 g|55|60|cup;Paneer|Daily Dairy|200 g|95|110|pack;Butter|Daily Dairy|100 g|62|65|pack;Cheese Slices|Daily Dairy|200 g|135|150|pack'],
['Milk & Bakery','#c98b50','Whole Milk|Daily Dairy|1 L|64|68|carton;Whole Wheat Bread|Baker Street|400 g|55|60|pack;Brioche Buns|Baker Street|4 pcs|80|90|pack;Chocolate Cake|Baker Street|250 g|159|180|box'],
['Snacks & Biscuits','#e8a333','Butter Cookies|Crunch Co.|200 g|75|90|box;Potato Chips|Crunch Co.|100 g|45|50|bag;Cream Biscuits|Crunch Co.|150 g|35|40|pack;Masala Namkeen|Crunch Co.|200 g|85|100|bag'],
['Beverages & Juices','#e56b45','Orange Juice|Sun Sip|1 L|115|130|carton;Mango Drink|Sun Sip|500 ml|45|55|bottle;Sparkling Water|Clear Spring|750 ml|60|70|bottle;Cold Coffee|Bean & Brew|250 ml|95|110|bottle'],
['Rice & Grains','#a6a05f','Basmati Rice|Harvest Gold|1 kg|155|180|bag;Wheat Flour|Harvest Gold|5 kg|275|305|bag;Rolled Oats|Harvest Gold|500 g|120|145|box;Brown Rice|Harvest Gold|1 kg|125|140|bag'],
['Pulses & Lentils','#d19b54','Toor Dal|Harvest Gold|1 kg|145|165|bag;Moong Dal|Harvest Gold|500 g|80|95|bag;Chickpeas|Harvest Gold|500 g|65|80|bag;Masoor Dal|Harvest Gold|500 g|70|85|bag'],
['Cooking Oil','#d9ad36','Sunflower Oil|Pure Press|1 L|145|160|bottle;Groundnut Oil|Pure Press|1 L|185|210|bottle;Olive Oil|Pure Press|500 ml|399|450|bottle;Coconut Oil|Pure Press|500 ml|180|195|bottle'],
['Spices & Masalas','#ce5d45','Turmeric Powder|Spice Route|100 g|45|55|box;Chilli Powder|Spice Route|100 g|65|75|box;Garam Masala|Spice Route|100 g|85|100|box;Cumin Seeds|Spice Route|100 g|75|90|bag'],
['Personal Care','#9c80cb','Shampoo|Pure Care|200 ml|149|175|bottle;Body Wash|Pure Care|250 ml|169|190|bottle;Toothpaste|Pure Care|150 g|95|110|box;Hand Soap|Pure Care|100 g|45|55|box'],
['Household Cleaning','#44a6ad','Laundry Liquid|Clean Home|1 L|199|240|bottle;Dishwash Gel|Clean Home|500 ml|99|115|bottle;Floor Cleaner|Clean Home|1 L|155|180|bottle;Scrub Pads|Clean Home|3 pcs|65|75|pack'],
['Frozen Foods','#62a9cf','Frozen Peas|Frost Farm|500 g|95|110|bag;French Fries|Frost Farm|500 g|145|165|bag;Veg Nuggets|Frost Farm|300 g|175|199|box;Vanilla Ice Cream|Frost Farm|500 ml|155|180|cup'],
['Chocolates & Sweets','#945d6d','Dark Chocolate|Cocoa Lane|100 g|135|150|pack;Milk Chocolate|Cocoa Lane|100 g|95|110|pack;Caramel Bites|Cocoa Lane|150 g|125|145|box;Fruit Candy|Sweet Spot|200 g|65|75|bag'],
['Baby Care','#dc89a4','Baby Lotion|Little Nest|200 ml|185|210|bottle;Baby Wipes|Little Nest|72 pcs|149|175|pack;Baby Soap|Little Nest|100 g|65|75|box;Diapers|Little Nest|10 pcs|235|260|bag'],
['Pet Supplies','#738d9b','Dog Kibble|Happy Paws|1 kg|299|340|bag;Cat Food|Happy Paws|400 g|185|210|bag;Pet Treats|Happy Paws|100 g|95|110|bag;Pet Shampoo|Happy Paws|200 ml|155|180|bottle'],
['Special Offers','#e47736','Breakfast Cereal|Good Morning|500 g|199|260|box;Mixed Nuts|Harvest Gold|200 g|245|300|cup;Instant Noodles|Quick Bowl|4 pack|85|110|pack;Green Tea|Leaf & Co.|25 bags|129|165|box']
];
export const sections=rows.map(([name,color],i)=>({id:`s${i+1}`,name,color,aisle:i+1,x:(i%4-1.5)*8,z:(Math.floor(i/4)-1.5)*8}));
export const products=rows.flatMap(([name,color,items],i)=>items.split(';').map((s,j)=>{const [name,brand,unit,price,mrp,kind]=s.split('|');return {id:`p${i*4+j+1}`,sku:`MW-${String(i*4+j+1).padStart(4,'0')}`,name,brand,unit,price:+price,mrp:+mrp,kind,section:sections[i].id,aisle:i+1,shelf:j+1,stock:24+(i+j)%13,color,description:`${brand} ${name}, ${unit}. Sample catalogue product.`}}));
