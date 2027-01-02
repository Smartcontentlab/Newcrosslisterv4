/**
 * Marketplace option lists for the master listing form.
 *
 * Poshmark names were read from the live category pages (Dec 2026). Depop names
 * follow the public selling taxonomy (department > group > product type) and the
 * US package-size labels. The Chrome extension matches these strings against the
 * live dropdowns; free text such as "Clothing" or "Jackets" is mapped here first.
 */

export const DEPARTMENTS = ['Women', 'Men', 'Kids', 'Home', 'Pets', 'Electronics'] as const;
export type Department = (typeof DEPARTMENTS)[number];

export type CategoryNode = { name: string; subcategories: string[] };

const women: CategoryNode[] = [
  { name: 'Tops', subcategories: ['Blouses', 'Bodysuits', 'Button Down Shirts', 'Camisoles', 'Crop Tops', 'Jerseys', 'Muscle Tees', 'Sweatshirts & Hoodies', 'Tank Tops', 'Tees - Long Sleeve', 'Tees - Short Sleeve', 'Tunics'] },
  { name: 'Jeans', subcategories: ['Ankle & Cropped', 'Boot Cut', 'Boyfriend', 'Flare & Wide Leg', 'High Rise', 'Jeggings', 'Overalls', 'Skinny', 'Straight Leg'] },
  { name: 'Pants & Jumpsuits', subcategories: ['Ankle & Cropped', 'Boot Cut & Flare', 'Capris', 'Jumpsuits & Rompers', 'Leggings', 'Pantsuits', 'Skinny', 'Straight Leg', 'Track Pants & Joggers', 'Trousers', 'Wide Leg'] },
  { name: 'Shorts', subcategories: ['Athletic Shorts', 'Bermudas', 'Bike Shorts', 'Cargos', 'High Waist', 'Jean Shorts', 'Skorts'] },
  { name: 'Skirts', subcategories: ['A-Line or Full', 'Asymmetrical', 'Circle', 'High Low', 'Maxi', 'Midi', 'Mini', 'Pencil', 'Skirt Sets'] },
  { name: 'Dresses', subcategories: ['Asymmetrical', 'Backless', 'High Low', 'Long Sleeve', 'Maxi', 'Midi', 'Mini', 'One Shoulder', 'Prom', 'Strapless', 'Wedding'] },
  { name: 'Jackets & Coats', subcategories: ['Blazers & Suit Jackets', 'Bomber Jackets', 'Capes', 'Jean Jackets', 'Leather Jackets', 'Pea Coats', 'Puffers', 'Ski & Snow Jackets', 'Teddy Jackets', 'Trench Coats', 'Utility Jackets', 'Varsity Jackets', 'Vests'] },
  { name: 'Sweaters', subcategories: ['Cardigans', 'Cowl & Turtlenecks', 'Crew & Scoop Necks', 'Off the Shoulder Sweaters', 'Shrugs & Ponchos', 'V-Necks'] },
  { name: 'Swim', subcategories: ['Bikinis', 'Coverups', 'One Pieces', 'Sarongs'] },
  { name: 'Intimates & Sleepwear', subcategories: ['Bandeaus', 'Bras', 'Chemises & Slips', 'Pajamas', 'Panties', 'Robes', 'Shapewear', 'Sports Bras'] },
  { name: 'Shoes', subcategories: ['Ankle Boots & Booties', 'Athletic Shoes', 'Combat & Moto Boots', 'Espadrilles', 'Flats & Loafers', 'Heeled Boots', 'Heels', 'Lace Up Boots', 'Moccasins', 'Mules & Clogs', 'Over the Knee Boots', 'Platforms', 'Sandals', 'Slippers', 'Sneakers', 'Wedges', 'Winter & Rain Boots'] },
  { name: 'Bags', subcategories: ['Baby Bags', 'Backpacks', 'Clutches & Wristlets', 'Cosmetic Bags', 'Crossbody Bags', 'Hobos', 'Laptop Bags', 'Mini Bags', 'Satchels', 'Shoulder Bags', 'Totes', 'Travel Bags', 'Wallets'] },
  { name: 'Jewelry', subcategories: ['Bracelets', 'Brooches', 'Earrings', 'Necklaces', 'Rings'] },
  { name: 'Accessories', subcategories: ['Belts', 'Face Masks', 'Glasses', 'Gloves & Mittens', 'Hair Accessories', 'Hats', 'Hosiery & Socks', 'Key & Card Holders', 'Laptop Cases', 'Phone Cases', 'Scarves & Wraps', 'Sunglasses', 'Watches'] },
  { name: 'Makeup', subcategories: ['Blush', 'Bronzer', 'Brows', 'Brushes & Tools', 'Concealer', 'Eye Primer', 'Eyeliner', 'Eyeshadow', 'Foundation', 'Highlighter', 'Lashes', 'Lip Balm & Gloss'] },
  { name: 'Skincare', subcategories: ['Acne & Blemish', 'Cleanser', 'Eye Cream', 'Makeup Remover', 'Mask', 'Moisturizer', 'Peel', 'Serum', 'Suncare', 'Toner', 'Tools'] },
  { name: 'Hair', subcategories: ['Color', 'Conditioner', 'Hairspray', 'Heat Protectant', 'Shampoo', 'Styling', 'Tools', 'Treatment', 'Wigs & Extensions'] },
  { name: 'Bath & Body', subcategories: [] },
  { name: 'Fragrance', subcategories: ['Body Mist', 'Gift Sets', 'Perfume', 'Perfume Oils', 'Rollerball'] },
];

const men: CategoryNode[] = [
  { name: 'Shirts', subcategories: ['Casual Button Down Shirts', 'Dress Shirts', 'Jerseys', 'Polos', 'Sweatshirts & Hoodies', 'Tank Tops', 'Tees - Long Sleeve', 'Tees - Short Sleeve'] },
  { name: 'Jeans', subcategories: ['Bootcut', 'Relaxed', 'Skinny', 'Slim', 'Slim Straight', 'Straight'] },
  { name: 'Pants', subcategories: ['Cargo', 'Chinos & Khakis', 'Corduroy', 'Dress', 'Sweatpants & Joggers'] },
  { name: 'Shorts', subcategories: ['Athletic', 'Cargo', 'Flat Front', 'Hybrids', 'Jean Shorts'] },
  { name: 'Jackets & Coats', subcategories: ['Bomber & Varsity', 'Lightweight & Shirt Jackets', 'Military & Field', 'Pea Coats', 'Performance Jackets', 'Puffers', 'Raincoats', 'Ski & Snowboard', 'Trench Coats', 'Vests', 'Windbreakers'] },
  { name: 'Sweaters', subcategories: ['Cardigan', 'Crewneck', 'Turtleneck', 'V-Neck', 'Zip Up'] },
  { name: 'Suits & Blazers', subcategories: ['Sport Coats & Blazers', 'Suits', 'Tuxedos', 'Vests'] },
  { name: 'Swim', subcategories: ['Board Shorts', 'Hybrids', 'Rash Guards', 'Swim Trunks'] },
  { name: 'Underwear & Socks', subcategories: ['Athletic Socks', 'Boxer Briefs', 'Boxers', 'Briefs', 'Casual Socks', 'Dress Socks', 'Undershirts'] },
  { name: 'Shoes', subcategories: ['Athletic Shoes', 'Boat Shoes', 'Boots', 'Chukka Boots', 'Cowboy & Western Boots', 'Loafers & Slip-Ons', 'Oxfords & Derbys', 'Rain & Snow Boots', 'Sandals & Flip-Flops', 'Sneakers'] },
  { name: 'Bags', subcategories: ['Backpacks', 'Belt Bags', 'Briefcases', 'Duffel Bags', 'Laptop Bags', 'Luggage & Carry-On', 'Messenger Bags', 'Toiletry Bags', 'Wallets'] },
  { name: 'Accessories', subcategories: ['Belts', 'Cuff Links', 'Face Masks', 'Glasses', 'Gloves', 'Hats', 'Jewelry', 'Key & Card Holders', 'Money Clips', 'Phone Cases', 'Pocket Squares', 'Scarves', 'Sunglasses', 'Watches'] },
  { name: 'Fragrance', subcategories: ['Body Mist', 'Cologne', 'Gift Sets', 'Rollerball'] },
  { name: 'Grooming', subcategories: ['Cleanser', 'Grooming Tools', 'Hair Care', 'Moisturizer', 'Shaving', 'Suncare', 'Treatments'] },
];

const kids: CategoryNode[] = [
  { name: 'Shirts & Tops', subcategories: ['Blouses', 'Button Down Shirts', 'Camisoles', 'Jerseys', 'Polos', 'Sweaters', 'Sweatshirts & Hoodies', 'Tank Tops', 'Tees - Long Sleeve', 'Tees - Short Sleeve'] },
  { name: 'Bottoms', subcategories: ['Casual', 'Formal', 'Jeans', 'Jumpsuits & Rompers', 'Leggings', 'Overalls', 'Shorts', 'Skirts', 'Skorts', 'Sweatpants & Joggers'] },
  { name: 'Dresses', subcategories: ['Casual', 'Formal'] },
  { name: 'Jackets & Coats', subcategories: ['Blazers', 'Capes', 'Jean Jackets', 'Pea Coats', 'Puffers', 'Raincoats', 'Vests'] },
  { name: 'One Pieces', subcategories: ['Bodysuits', 'Footies'] },
  { name: 'Pajamas', subcategories: ['Nightgowns', 'Pajama Bottoms', 'Pajama Sets', 'Pajama Tops', 'Robes', 'Sleep Sacks'] },
  { name: 'Swim', subcategories: ['Bikinis', 'Coverups', 'One Piece', 'Rashguards', 'Swim Trunks'] },
  { name: 'Shoes', subcategories: ['Baby & Walker', 'Boots', 'Dress Shoes', 'Moccasins', 'Rain & Snow Boots', 'Sandals & Flip Flops', 'Slippers', 'Sneakers', 'Water Shoes'] },
  { name: 'Accessories', subcategories: ['Bags', 'Belts', 'Bibs', 'Diaper Covers', 'Face Masks', 'Hair Accessories', 'Hats', 'Jewelry', 'Mittens', 'Socks & Tights', 'Sunglasses', 'Suspenders'] },
  { name: 'Costumes', subcategories: ['Dance', 'Halloween', 'Seasonal', 'Superhero', 'Theater'] },
  { name: 'Toys', subcategories: ['Action Figures & Playsets', 'Building Sets & Blocks', 'Cars & Vehicles', 'Dolls & Accessories', 'Learning Toys', 'Puzzles & Games', 'Stuffed Animals', 'Trading Cards'] },
  { name: 'Bath, Skin & Hair', subcategories: [] },
];

const home: CategoryNode[] = [
  { name: 'Accents', subcategories: ['Candles & Holders', 'Curtains & Drapes', 'Decor', 'Picture Frames'] },
  { name: 'Art', subcategories: ['Ceramics', 'Drawing & Illustrations'] },
  { name: 'Bath', subcategories: [] },
  { name: 'Bedding', subcategories: ['Blankets & Throws', 'Sheets'] },
  { name: 'Design', subcategories: [] },
  { name: 'Dining', subcategories: ['Mugs', 'Water Bottles & Thermoses'] },
  { name: 'Games', subcategories: ['Board Games', 'Card Games', 'Puzzles'] },
  { name: 'Holiday', subcategories: ['Holiday Decor', 'Ornaments'] },
  { name: 'Kitchen', subcategories: [] },
  { name: 'Office', subcategories: ['Calendars', 'Notebooks & Journals', 'Shipping Supplies'] },
  { name: 'Party Supplies', subcategories: [] },
  { name: 'Storage & Organization', subcategories: [] },
  { name: 'Wall Decor', subcategories: ['Clocks', 'Wallpaper'] },
];

const pets: CategoryNode[] = [
  { name: 'Dog', subcategories: ['Bedding', 'Bowls & Feeders', 'Carriers & Travel', 'Clothing & Accessories', 'Collars', 'Grooming', 'Housebreaking', 'Toys'] },
  { name: 'Cat', subcategories: ['Beds', 'Bowls & Feeders', 'Carriers & Travel', 'Clothing & Accessories', 'Collars', 'Grooming', 'Scratchers', 'Toys'] },
  { name: 'Bird', subcategories: ['Cages', 'Feeders'] },
  { name: 'Fish', subcategories: ['Decor'] },
  { name: 'Reptile', subcategories: [] },
  { name: 'Small Pets', subcategories: ['Cages'] },
];

const electronics: CategoryNode[] = [
  { name: 'Cameras, Photo & Video', subcategories: [] },
  { name: 'Car Audio, Video & GPS', subcategories: [] },
  { name: 'Cell Phones & Accessories', subcategories: [] },
  { name: 'Computers, Laptops & Parts', subcategories: [] },
  { name: 'Headphones', subcategories: ['Earbud Headphones'] },
  { name: 'Media', subcategories: ['CDs', 'DVDs & Blu-ray', 'Vinyl Records'] },
  { name: 'Networking', subcategories: [] },
  { name: 'Portable Audio & Video', subcategories: [] },
  { name: 'Tablets & Accessories', subcategories: [] },
  { name: 'VR Headsets', subcategories: [] },
  { name: 'Video Games & Consoles', subcategories: [] },
  { name: 'Wearables', subcategories: ['Smart Glasses', 'Smart Rings'] },
];

export const POSHMARK_TREE: Record<Department, CategoryNode[]> = {
  Women: women, Men: men, Kids: kids, Home: home, Pets: pets, Electronics: electronics,
};

export const MARKETPLACE_COLORS = ['Black', 'Gray', 'White', 'Cream', 'Tan', 'Brown', 'Red', 'Pink', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Gold', 'Silver', 'Navy', 'Burgundy', 'Khaki', 'Multi'] as const;
export const MARKETPLACE_MATERIALS = ['Cotton', 'Denim', 'Polyester', 'Nylon', 'Wool', 'Cashmere', 'Silk', 'Linen', 'Leather', 'Suede', 'Rayon', 'Spandex', 'Fleece', 'Canvas', 'Velvet', 'Satin'] as const;
export const DEPOP_SOURCES = ['Vintage', 'Preloved', 'Reworked', 'Handmade', 'Deadstock', 'Designer'] as const;
export const DEPOP_AGES = ['Modern', '2010s', '2000s', '90s', '80s', '70s', '60s', '50s'] as const;
export const DEPOP_STYLES = ['Casual', 'Streetwear', 'Vintage', 'Y2K', 'Minimalist', 'Boho', 'Grunge', 'Preppy', 'Workwear', 'Sportswear'] as const;

const COLOR_ALIASES: Record<string, string> = {
  grey: 'Gray', navy: 'Navy', denim: 'Blue', beige: 'Tan', khaki: 'Khaki', ivory: 'Cream', burgundy: 'Burgundy', maroon: 'Burgundy', olive: 'Green', lavender: 'Purple', magenta: 'Pink', multicolor: 'Multi', multi: 'Multi',
};

export function mapColor(value: string): string {
  const raw = value.trim();
  if (!raw) return '';
  const alias = COLOR_ALIASES[raw.toLowerCase()];
  if (alias) return alias;
  return MARKETPLACE_COLORS.find((color) => color.toLowerCase() === raw.toLowerCase())
    ?? MARKETPLACE_COLORS.find((color) => raw.toLowerCase().includes(color.toLowerCase()))
    ?? raw;
}

export const DEPOP_PACKAGE_SIZES = [
  { value: 'Extra extra small', hint: 'Under 4 oz' },
  { value: 'Extra small', hint: 'Under 8 oz' },
  { value: 'Small', hint: 'Under 12 oz' },
  { value: 'Medium', hint: 'Under 1 lb' },
  { value: 'Large', hint: 'Under 2 lb' },
  { value: 'Extra large', hint: 'Up to 10 lb' },
] as const;

const APPAREL_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '1X', '2X', '3X', '4X', '00', '0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20', '22', '24', 'One Size'];
const WAIST_SIZES = ['23', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '36', '38', '40', '42', '44'];
const WOMENS_SHOE_SIZES = ['5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12'];
const MENS_SHOE_SIZES = ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12', '13', '14', '15'];
const KIDS_SIZES = ['Preemie', 'Newborn', '0-3M', '3-6M', '6-9M', '9-12M', '12-18M', '18-24M', '2T', '3T', '4T', '5T', '4', '5', '6', '7', '8', '10', '12', '14', '16', 'XS', 'S', 'M', 'L', 'XL'];
const ONE_SIZE = ['One Size'];

const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function categoriesFor(department: string): string[] {
  const key = DEPARTMENTS.find((entry) => entry.toLowerCase() === department.trim().toLowerCase());
  return key ? POSHMARK_TREE[key].map((node) => node.name) : [];
}

export function subcategoriesFor(department: string, category: string): string[] {
  const key = DEPARTMENTS.find((entry) => entry.toLowerCase() === department.trim().toLowerCase());
  if (!key) return [];
  return POSHMARK_TREE[key].find((node) => node.name === category)?.subcategories ?? [];
}

export function sizesFor(department: string, category: string): string[] {
  const cat = norm(category);
  const dept = norm(department);
  if (/shoe/.test(cat)) return dept === 'men' ? MENS_SHOE_SIZES : dept === 'kids' ? KIDS_SIZES : WOMENS_SHOE_SIZES;
  if (dept === 'kids') return KIDS_SIZES;
  if (/jean|pant/.test(cat)) return [...WAIST_SIZES, ...APPAREL_SIZES];
  if (/bag|jewel|accessor|makeup|skin|hair|bath|fragrance|groom|home|pet|electronic|toy/.test(cat) || ['home', 'pets', 'electronics'].includes(dept)) return ONE_SIZE;
  return APPAREL_SIZES;
}

export function packageSizeForWeight(weightLb: number): string {
  if (!(weightLb > 0)) return '';
  const oz = weightLb * 16;
  if (oz < 4) return 'Extra extra small';
  if (oz < 8) return 'Extra small';
  if (oz < 12) return 'Small';
  if (weightLb < 1) return 'Medium';
  if (weightLb < 2) return 'Large';
  return 'Extra large';
}

function bestMatch(wanted: string, options: string[]): string {
  const target = norm(wanted);
  if (!target) return '';
  const exact = options.find((option) => norm(option) === target);
  if (exact) return exact;
  const starts = options.find((option) => {
    const label = norm(option);
    return label.startsWith(`${target} `) || target.startsWith(`${label} `);
  });
  if (starts) return starts;
  const words = target.split(' ').filter((word) => word.length > 2);
  if (words.length < 2) return '';
  return options.find((option) => {
    const label = norm(option).split(' ');
    return words.every((word) => label.includes(word));
  }) ?? '';
}

const CATEGORY_ALIASES: Array<{ test: RegExp; women?: string; men?: string; kids?: string; any?: string }> = [
  { test: /\b(jean|denim)\b/, women: 'Jeans', men: 'Jeans', kids: 'Bottoms' },
  { test: /\b(hoodie|sweatshirt|crewneck)\b/, women: 'Tops', men: 'Shirts', kids: 'Shirts & Tops' },
  { test: /\b(tee|t shirt|tshirt|tank|cami|blouse|crop top|bodysuit|polo|button)\b/, women: 'Tops', men: 'Shirts', kids: 'Shirts & Tops' },
  { test: /\b(sweater|cardigan|knit)\b/, women: 'Sweaters', men: 'Sweaters', kids: 'Shirts & Tops' },
  { test: /\b(jacket|coat|puffer|blazer|vest|parka|trench)\b/, women: 'Jackets & Coats', men: 'Jackets & Coats', kids: 'Jackets & Coats' },
  { test: /\b(dress|gown)\b/, women: 'Dresses', kids: 'Dresses' },
  { test: /\b(skirt)\b/, women: 'Skirts', kids: 'Bottoms' },
  { test: /\b(short)\b/, women: 'Shorts', men: 'Shorts', kids: 'Bottoms' },
  { test: /\b(legging|jogger|sweatpant|trouser|chino|cargo|pant|jumpsuit|romper)\b/, women: 'Pants & Jumpsuits', men: 'Pants', kids: 'Bottoms' },
  { test: /\b(sneaker|shoe|boot|heel|sandal|loafer|flat)\b/, women: 'Shoes', men: 'Shoes', kids: 'Shoes' },
  { test: /\b(bag|tote|backpack|purse|wallet|crossbody)\b/, women: 'Bags', men: 'Bags', kids: 'Accessories' },
  { test: /\b(jewel|necklace|earring|bracelet|ring)\b/, women: 'Jewelry', men: 'Accessories', kids: 'Accessories' },
  { test: /\b(hat|belt|scarf|sunglass|watch)\b/, any: 'Accessories' },
  { test: /\b(swim|bikini)\b/, any: 'Swim' },
];

const SUBCATEGORY_ALIASES: Array<{ test: RegExp; value: string }> = [
  { test: /hoodie|sweatshirt/, value: 'Sweatshirts & Hoodies' },
  { test: /long sleeve/, value: 'Tees - Long Sleeve' },
  { test: /\btee|t shirt|tshirt/, value: 'Tees - Short Sleeve' },
  { test: /tank/, value: 'Tank Tops' },
  { test: /crop/, value: 'Crop Tops' },
  { test: /blouse/, value: 'Blouses' },
  { test: /polo/, value: 'Polos' },
  { test: /sneaker|trainer/, value: 'Sneakers' },
  { test: /boot/, value: 'Boots' },
  { test: /skinny jean|skinny/, value: 'Skinny' },
  { test: /straight/, value: 'Straight Leg' },
  { test: /puffer/, value: 'Puffers' },
  { test: /jean jacket|denim jacket/, value: 'Jean Jackets' },
  { test: /leather jacket/, value: 'Leather Jackets' },
  { test: /crossbody/, value: 'Crossbody Bags' },
  { test: /tote/, value: 'Totes' },
  { test: /backpack/, value: 'Backpacks' },
  { test: /\bcargo\b/, value: 'Cargo' },
];

export type MappedListing = {
  department: string;
  category: string;
  subcategory: string;
  size: string;
  depopDepartment: string;
  depopCategory: string;
  depopSubcategory: string;
};

function mapDepartment(value: string): string {
  const n = norm(value);
  if (!n) return '';
  if (/^women|womens|woman|ladies|female/.test(n)) return 'Women';
  if (/^men|mens|man|male/.test(n) && !/women/.test(n)) return 'Men';
  if (/kid|child|boy|girl|baby|toddler/.test(n)) return 'Kids';
  if (/home|garden/.test(n)) return 'Home';
  if (/pet/.test(n)) return 'Pets';
  if (/electron/.test(n)) return 'Electronics';
  return bestMatch(value, [...DEPARTMENTS]);
}

function mapCategory(department: string, category: string, subcategory: string, title = ''): string {
  const options = categoriesFor(department);
  const direct = bestMatch(category, options) || bestMatch(subcategory, options);
  if (direct) return direct;
  const hay = `${category} ${subcategory} ${title}`;
  const alias = CATEGORY_ALIASES.find((entry) => entry.test.test(norm(hay)));
  if (!alias) return category.trim();
  if (department === 'Women' && alias.women) return alias.women;
  if (department === 'Men' && alias.men) return alias.men;
  if (department === 'Kids' && alias.kids) return alias.kids;
  return alias.any ?? alias.women ?? alias.men ?? category.trim();
}

function mapSubcategory(department: string, category: string, subcategory: string, title = ''): string {
  const options = subcategoriesFor(department, category);
  if (!options.length) return subcategory.trim();
  const direct = bestMatch(subcategory, options) || bestMatch(category, options);
  if (direct) return direct;
  const hay = `${subcategory} ${category} ${title}`;
  for (const alias of SUBCATEGORY_ALIASES) {
    if (!alias.test.test(norm(hay))) continue;
    const hit = bestMatch(alias.value, options) || options.find((option) => norm(option) === norm(alias.value));
    if (hit) return hit;
  }
  return subcategory.trim();
}

const SIZE_ALIASES: Record<string, string> = {
  xxs: 'XXS', xs: 'XS', s: 'S', small: 'S', m: 'M', medium: 'M', med: 'M', l: 'L', large: 'L', lg: 'L',
  xl: 'XL', xxl: 'XXL', xxxl: 'XXL', 'one size': 'One Size', os: 'One Size', osfa: 'One Size',
};

function mapSize(department: string, category: string, size: string): string {
  const options = sizesFor(department, category);
  if (!size.trim()) return '';
  const cleaned = size.replace(/^(us|size|sz)\s+/i, '').trim();
  const alias = SIZE_ALIASES[norm(cleaned)];
  if (alias && (options.includes(alias) || !options.length)) return alias;
  return bestMatch(cleaned, options) || cleaned;
}

/** Depop's create form groups product types under headers such as "Women > Tops". */
export function mapToDepop(department: string, category: string, subcategory: string): { depopDepartment: string; depopCategory: string; depopSubcategory: string } {
  const dept = department === 'Women' || department === 'Men' || department === 'Kids' ? department : department ? 'Everything else' : '';
  const cat = norm(category);
  const sub = norm(subcategory);
  let group = '';
  let leaf = subcategory || category;
  if (/top|shirt/.test(cat)) {
    group = 'Tops';
    if (/hoodie|sweatshirt/.test(sub)) leaf = 'Hoodies';
    else if (/jean/.test(sub)) leaf = 'Shirts';
    else if (/polo/.test(sub)) leaf = 'Polo shirts';
    else if (/blouse/.test(sub)) leaf = 'Blouses';
    else if (/tank|cami/.test(sub)) leaf = 'Tank tops and camis';
    else if (/crop/.test(sub)) leaf = 'Crop tops';
    else leaf = 'T-shirts';
  } else if (/jean/.test(cat)) { group = 'Bottoms'; leaf = 'Jeans'; }
  else if (/pant|short|skirt|bottom/.test(cat)) {
    group = 'Bottoms';
    if (/short/.test(cat) || /short/.test(sub)) leaf = 'Shorts';
    else if (/skirt/.test(cat) || /skirt/.test(sub)) leaf = 'Skirts';
    else if (/legging/.test(sub)) leaf = 'Leggings';
    else if (/jogger|sweatpant|track/.test(sub)) leaf = 'Sweatpants';
    else leaf = 'Pants';
  } else if (/dress/.test(cat)) { group = 'Dresses'; leaf = /formal|prom|wedding/.test(sub) ? 'Formal dresses' : 'Casual dresses'; }
  else if (/jacket|coat|sweater/.test(cat)) {
    group = 'Coats and jackets';
    if (/sweater|cardigan/.test(cat)) { group = 'Tops'; leaf = 'Sweaters'; }
    else if (/puffer/.test(sub)) leaf = 'Puffer jackets';
    else if (/blazer/.test(sub)) leaf = 'Blazers';
    else leaf = 'Jackets';
  } else if (/shoe/.test(cat)) {
    group = 'Footwear';
    if (/sneaker|athletic/.test(sub) || /sneaker/.test(cat)) leaf = 'Sneakers';
    else if (/boot/.test(sub)) leaf = 'Boots';
    else if (/heel/.test(sub)) leaf = 'Heels';
    else if (/sandal/.test(sub)) leaf = 'Sandals';
    else leaf = 'Shoes';
  } else if (/bag/.test(cat)) { group = 'Accessories'; leaf = 'Bags'; }
  else if (/jewel/.test(cat)) { group = 'Accessories'; leaf = 'Jewellery'; }
  else if (/accessor|hat/.test(cat)) { group = 'Accessories'; leaf = subcategory || 'Other accessories'; }
  else if (/swim/.test(cat)) { group = 'Swimwear'; leaf = subcategory || 'Swimwear'; }
  else if (dept === 'Everything else') { group = category || 'Other'; leaf = subcategory || category; }
  return { depopDepartment: dept, depopCategory: group, depopSubcategory: leaf };
}

/** Turns free-text AI / sheet values into marketplace dropdown labels. */
export function mapListingFields(input: { department?: string; category?: string; subcategory?: string; size?: string; title?: string }): MappedListing {
  const department = mapDepartment(input.department ?? '') || '';
  const category = mapCategory(department, input.category ?? '', input.subcategory ?? '', input.title ?? '');
  const subcategory = mapSubcategory(department, category, input.subcategory ?? '', input.title ?? '');
  const size = mapSize(department, category, input.size ?? '');
  return { department, category, subcategory, size, ...mapToDepop(department, category, subcategory) };
}

export type ListingReadiness = { site: 'Poshmark' | 'Depop'; missing: string[] };

/** What still blocks a ready Poshmark or Depop draft, in the same words the studio shows. */
export function listingReadiness(input: {
  title?: string; description?: string; brand?: string; department?: string; category?: string; subcategory?: string;
  size?: string; color?: string; price?: string | number; originalPrice?: string; photos?: number; depopPackageSize?: string; weight?: string | number;
}): ListingReadiness[] {
  const price = Number(input.price);
  const photos = Number(input.photos) || 0;
  const posh: string[] = [];
  const depop: string[] = [];
  if (!input.title?.trim()) { posh.push('Title'); }
  if (!input.description?.trim()) { posh.push('Description'); depop.push('Description'); }
  if (!input.department?.trim()) posh.push('Department');
  if (!input.category?.trim()) { posh.push('Category'); depop.push('Category'); }
  if (!input.subcategory?.trim()) { posh.push('Subcategory'); depop.push('Subcategory'); }
  if (!input.size?.trim()) { posh.push('Size'); depop.push('Size'); }
  if (!(Number(input.originalPrice) > 0)) posh.push('Original price');
  if (!(price > 0)) { posh.push('List price'); depop.push('List price'); }
  if (photos < 1) { posh.push('Cover photo'); depop.push('At least one photo'); }
  if (!input.brand?.trim()) depop.push('Brand');
  if (!input.color?.trim()) depop.push('Color');
  if (!input.depopPackageSize?.trim() && !(Number(input.weight) > 0)) depop.push('Depop package size');
  return [{ site: 'Poshmark', missing: posh }, { site: 'Depop', missing: depop }];
}

/** Extra fields the extension uses when filling Depop, without overwriting Poshmark values. */
export function depopHandoffFields(details: Record<string, string>): Record<string, string> {
  const mapped = mapListingFields({
    department: details.department,
    category: details.category,
    subcategory: details.subcategory,
    size: details.size,
  });
  const extra: Record<string, string> = {};
  if (mapped.depopDepartment) extra.depopDepartment = mapped.depopDepartment;
  if (mapped.depopCategory) extra.depopCategory = mapped.depopCategory;
  if (mapped.depopSubcategory) extra.depopSubcategory = mapped.depopSubcategory;
  if (details.depopPackageSize) extra.depopPackageSize = details.depopPackageSize;
  else if (details.weight) extra.depopPackageSize = packageSizeForWeight(Number(details.weight));
  return extra;
}
