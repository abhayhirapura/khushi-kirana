import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Category from './models/Category.js';
import Product from './models/Product.js';
import User from './models/User.js';
import Order from './models/Order.js';
import connectDB from './config/db.js';

dotenv.config();

await connectDB();

// ─── Categories ──────────────────────────────────────────────────────────────
const categories = [
  { name: 'Fruits & Vegetables',  image: 'https://images.unsplash.com/photo-1610832958506-ee56336191d8?w=400&auto=format&fit=crop&q=60' },
  { name: 'Rice & Grains',        image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=60' },
  { name: 'Atta & Flour',         image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=400&auto=format&fit=crop&q=60' },
  { name: 'Pulses & Dal',         image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&auto=format&fit=crop&q=60' },
  { name: 'Oil & Ghee',           image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=60' },
  { name: 'Spices & Masala',      image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&auto=format&fit=crop&q=60' },
  { name: 'Snacks & Namkeen',     image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=400&auto=format&fit=crop&q=60' },
  { name: 'Biscuits & Bakery',    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=400&auto=format&fit=crop&q=60' },
  { name: 'Tea & Coffee',         image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=400&auto=format&fit=crop&q=60' },
  { name: 'Dry Fruits',           image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=400&auto=format&fit=crop&q=60' },
  { name: 'Noodles & Pasta',      image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=400&auto=format&fit=crop&q=60' },
];

// ─── Products ─────────────────────────────────────────────────────────────────
const products = [

  // ══════════════════════════════════════════════
  // FRUITS & VEGETABLES  (18 products)
  // ══════════════════════════════════════════════
  {
    name: 'Fresh Organic Apples - 1kg',
    description: 'Crisp, sweet organic red apples direct from Himachal orchards. Rich in fibre and antioxidants.',
    price: 180, discount: 10,
    category: 'Fruits & Vegetables', stock: 60, ratings: 4.8, numReviews: 124,
    image: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Banana (Desi Kela) - 1 Dozen',
    description: 'Farm-fresh ripe yellow bananas, great for energy, kids snack, and smoothies.',
    price: 45, discount: 0,
    category: 'Fruits & Vegetables', stock: 80, ratings: 4.5, numReviews: 88,
    image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Fresh Tomatoes - 1kg',
    description: 'Juicy red tomatoes, perfect for curries, salads and soups.',
    price: 45, discount: 15,
    category: 'Fruits & Vegetables', stock: 100, ratings: 4.2, numReviews: 60,
    image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: false
  },
  {
    name: 'Fresh Spinach (Palak) - 500g',
    description: 'Freshly harvested green spinach, washed and ready to cook. High in iron and calcium.',
    price: 30, discount: 0,
    category: 'Fruits & Vegetables', stock: 50, ratings: 4.5, numReviews: 42,
    image: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Onion (Pyaaz) - 2kg',
    description: 'Premium quality Indian red onions. Essential kitchen staple for every Indian household.',
    price: 60, discount: 5,
    category: 'Fruits & Vegetables', stock: 200, ratings: 4.4, numReviews: 75,
    image: 'https://images.unsplash.com/photo-1508747703725-719777637510?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Potato (Aloo) - 2kg',
    description: 'Fresh farm potatoes, perfect for sabzi, aloo paratha, and fries.',
    price: 50, discount: 0,
    category: 'Fruits & Vegetables', stock: 150, ratings: 4.3, numReviews: 90,
    image: 'https://images.unsplash.com/photo-1518977820054-b05a04e4ec74?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Cauliflower (Phool Gobhi) - 1 piece',
    description: 'Fresh large cauliflower head, perfect for gobhi matar and pakoda.',
    price: 40, discount: 0,
    category: 'Fruits & Vegetables', stock: 60, ratings: 4.1, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1568584711075-3d021a7c3ca3?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Carrot (Gajar) - 500g',
    description: 'Sweet crunchy orange carrots, great for salads, gajar halwa, and juices.',
    price: 35, discount: 10,
    category: 'Fruits & Vegetables', stock: 70, ratings: 4.4, numReviews: 38,
    image: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Fresh Green Peas (Matar) - 500g',
    description: 'Tender green peas, shelled and ready for matar paneer, pulao and soups.',
    price: 55, discount: 0,
    category: 'Fruits & Vegetables', stock: 40, ratings: 4.6, numReviews: 22,
    image: 'https://images.unsplash.com/photo-1617642171507-dc543a2a6b8b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Garlic (Lehsun) - 250g',
    description: 'Fresh Indian garlic cloves, strong aroma and high medicinal value.',
    price: 60, discount: 0,
    category: 'Fruits & Vegetables', stock: 90, ratings: 4.5, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Ginger (Adrak) - 250g',
    description: 'Fresh raw ginger for chai, curries, and health drinks. Pungent and aromatic.',
    price: 45, discount: 0,
    category: 'Fruits & Vegetables', stock: 80, ratings: 4.4, numReviews: 47,
    image: 'https://images.unsplash.com/photo-1615485500704-8e990f9900f7?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Green Chilli (Hari Mirch) - 100g',
    description: 'Spicy fresh green chillies for tadka, chutney and pickles.',
    price: 20, discount: 0,
    category: 'Fruits & Vegetables', stock: 120, ratings: 4.2, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1583119022894-919a68a3d0e3?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Cucumber (Kheera) - 500g',
    description: 'Crisp, cool cucumbers perfect for raita, salads and detox drinks.',
    price: 30, discount: 0,
    category: 'Fruits & Vegetables', stock: 90, ratings: 4.3, numReviews: 20,
    image: 'https://images.unsplash.com/photo-1449300079323-02e209d9d3a6?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Watermelon (Tarbooz) - 1 piece',
    description: 'Large, sweet and juicy seedless watermelon. Perfect summer fruit.',
    price: 80, discount: 10,
    category: 'Fruits & Vegetables', stock: 30, ratings: 4.7, numReviews: 45,
    image: 'https://images.unsplash.com/photo-1589984662646-e7b2e4962f18?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Mango (Aam) - Dussehri 1kg',
    description: 'Sweet and fragrant Dussehri mangoes from UP. Seasonal specialty.',
    price: 150, discount: 0,
    category: 'Fruits & Vegetables', stock: 25, ratings: 4.9, numReviews: 78,
    image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Bitter Gourd (Karela) - 500g',
    description: 'Fresh karela, excellent for blood sugar control and diabetic diet.',
    price: 40, discount: 0,
    category: 'Fruits & Vegetables', stock: 50, ratings: 4.0, numReviews: 15,
    image: 'https://images.unsplash.com/photo-1627843563737-e7daf56b3a62?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Bottle Gourd (Lauki) - 1 piece',
    description: 'Large fresh lauki ideal for sabzi, juice and halwa.',
    price: 35, discount: 0,
    category: 'Fruits & Vegetables', stock: 60, ratings: 4.1, numReviews: 18,
    image: 'https://images.unsplash.com/photo-1518492104633-130d0cc84637?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Papaya (Papita) - 1kg',
    description: 'Ripe, sweet papaya rich in digestive enzymes and vitamins A & C.',
    price: 55, discount: 5,
    category: 'Fruits & Vegetables', stock: 35, ratings: 4.5, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1526318896980-cf78c088247c?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },

  // ══════════════════════════════════════════════
  // RICE & GRAINS  (16 products)
  // ══════════════════════════════════════════════
  {
    name: 'Basmati Rice Premium - 5kg',
    description: 'Long grain, highly aromatic aged Basmati rice for beautiful biryanis and pulaos.',
    price: 650, discount: 12,
    category: 'Rice & Grains', stock: 40, ratings: 4.7, numReviews: 135,
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Sona Masoori Rice - 5kg',
    description: 'Medium-grain lightweight Sona Masoori rice, ideal for everyday cooking.',
    price: 380, discount: 8,
    category: 'Rice & Grains', stock: 50, ratings: 4.5, numReviews: 85,
    image: 'https://images.unsplash.com/photo-1536304929831-ee1ca9d44906?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Brown Rice - 1kg',
    description: 'Whole grain brown rice with bran layer intact. High fibre and nutritious.',
    price: 120, discount: 0,
    category: 'Rice & Grains', stock: 35, ratings: 4.3, numReviews: 42,
    image: 'https://images.unsplash.com/photo-1603833665858-e61d17a86224?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Jowar (Sorghum) - 1kg',
    description: 'Gluten-free jowar grains, rich in protein. Great for rotis and porridge.',
    price: 70, discount: 0,
    category: 'Rice & Grains', stock: 45, ratings: 4.4, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Bajra (Pearl Millet) - 1kg',
    description: 'Nutritious bajra grains high in iron. Traditional Rajasthani staple.',
    price: 60, discount: 0,
    category: 'Rice & Grains', stock: 60, ratings: 4.3, numReviews: 22,
    image: 'https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Maize (Makka) Flour - 1kg',
    description: 'Coarse ground maize flour for makki ki roti and corn porridge.',
    price: 55, discount: 5,
    category: 'Rice & Grains', stock: 55, ratings: 4.2, numReviews: 18,
    image: 'https://images.unsplash.com/photo-1604437219433-5c95b9fba4a3?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Wheat (Gehu) - 10kg',
    description: 'Premium MP Sharbati wheat, perfect for home chakki grinding.',
    price: 360, discount: 5,
    category: 'Rice & Grains', stock: 30, ratings: 4.6, numReviews: 52,
    image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Quinoa - 500g',
    description: 'Organic white quinoa, complete protein grain. Ideal for health-conscious families.',
    price: 280, discount: 10,
    category: 'Rice & Grains', stock: 20, ratings: 4.5, numReviews: 38,
    image: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Oats (Rolled) - 1kg',
    description: 'Quick cooking rolled oats. Healthy breakfast for the whole family.',
    price: 180, discount: 0,
    category: 'Rice & Grains', stock: 55, ratings: 4.6, numReviews: 70,
    image: 'https://images.unsplash.com/photo-1614961233913-a5113a4a34ed?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Ragi (Finger Millet) - 1kg',
    description: 'Ragi is calcium-rich and great for weight management and bone health.',
    price: 85, discount: 0,
    category: 'Rice & Grains', stock: 40, ratings: 4.5, numReviews: 33,
    image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Poha (Flattened Rice) - 1kg',
    description: 'Light and fluffy poha for quick breakfast and snack recipes.',
    price: 65, discount: 0,
    category: 'Rice & Grains', stock: 90, ratings: 4.4, numReviews: 48,
    image: 'https://images.unsplash.com/photo-1599043513900-ed6fe01d3833?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Semolina (Sooji/Rava) - 1kg',
    description: 'Fine grain sooji for upma, halwa, rava idli and sheera.',
    price: 55, discount: 0,
    category: 'Rice & Grains', stock: 100, ratings: 4.3, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1606787364406-a3cdf06c6d0c?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Besan (Chickpea Flour) - 1kg',
    description: 'Fine quality besan for pakoda, kadhi, ladoo and cheela.',
    price: 90, discount: 5,
    category: 'Rice & Grains', stock: 80, ratings: 4.5, numReviews: 65,
    image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Daliya (Broken Wheat) - 1kg',
    description: 'Nutritious broken wheat porridge for healthy breakfast and khichdi.',
    price: 60, discount: 0,
    category: 'Rice & Grains', stock: 70, ratings: 4.4, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Kolam Rice - 5kg',
    description: 'Short-grain Kolam rice, ideal for everyday rice dishes and khichdi.',
    price: 280, discount: 0,
    category: 'Rice & Grains', stock: 35, ratings: 4.2, numReviews: 25,
    image: 'https://images.unsplash.com/photo-1536304929831-ee1ca9d44906?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Parboiled Rice (Sela Chawal) - 5kg',
    description: 'Parboiled rice with firmer texture, ideal for tiffin boxes and packed meals.',
    price: 320, discount: 5,
    category: 'Rice & Grains', stock: 40, ratings: 4.3, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },

  // ══════════════════════════════════════════════
  // ATTA & FLOUR  (16 products)
  // ══════════════════════════════════════════════
  {
    name: 'Chakki Fresh Atta - 10kg',
    description: '100% whole wheat stone-ground atta. Makes soft, healthy rotis every time.',
    price: 460, discount: 8,
    category: 'Atta & Flour', stock: 40, ratings: 4.6, numReviews: 150,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Aashirvaad Atta - 5kg',
    description: 'Whole wheat atta for soft rotis. Enriched with natural fibre.',
    price: 290, discount: 5,
    category: 'Atta & Flour', stock: 60, ratings: 4.7, numReviews: 200,
    image: 'https://images.unsplash.com/photo-1567364474848-a43bdf51d729?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Maida (All Purpose Flour) - 1kg',
    description: 'Refined wheat flour for baking, puris, samosas and naan.',
    price: 45, discount: 0,
    category: 'Atta & Flour', stock: 100, ratings: 4.3, numReviews: 60,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Multigrain Atta - 5kg',
    description: 'Nutritious blend of 7 grains including wheat, oats, ragi, and soy.',
    price: 350, discount: 10,
    category: 'Atta & Flour', stock: 30, ratings: 4.5, numReviews: 85,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Rajasthani Chakki Atta - 10kg',
    description: 'Traditional stone-ground atta from local wheat. Rich nutty flavour.',
    price: 420, discount: 5,
    category: 'Atta & Flour', stock: 25, ratings: 4.6, numReviews: 70,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Jowar (Sorghum) Flour - 1kg',
    description: 'Gluten-free jowar flour for bhakri and flatbreads. High in protein.',
    price: 75, discount: 0,
    category: 'Atta & Flour', stock: 45, ratings: 4.4, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Bajra (Millet) Flour - 1kg',
    description: 'Traditional bajra atta for bajra rotis and thalipeeth. Iron-rich.',
    price: 65, discount: 0,
    category: 'Atta & Flour', stock: 55, ratings: 4.3, numReviews: 22,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Ragi (Finger Millet) Flour - 1kg',
    description: 'Nutritious ragi flour for dosas, rotis and porridge. Calcium-rich.',
    price: 90, discount: 5,
    category: 'Atta & Flour', stock: 40, ratings: 4.5, numReviews: 38,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Cornflour (Makka Starch) - 500g',
    description: 'Fine cornflour for thickening gravies, batters and desserts.',
    price: 55, discount: 0,
    category: 'Atta & Flour', stock: 70, ratings: 4.2, numReviews: 25,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Sattu (Roasted Chana Flour) - 500g',
    description: 'Protein-packed sattu for summer drinks, parathas and laddoos.',
    price: 80, discount: 0,
    category: 'Atta & Flour', stock: 50, ratings: 4.6, numReviews: 44,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Rice Flour - 500g',
    description: 'Fine rice flour for idiyappam, akki roti and frying batters.',
    price: 50, discount: 0,
    category: 'Atta & Flour', stock: 60, ratings: 4.3, numReviews: 20,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Sharbati Atta (MP Special) - 5kg',
    description: 'Made from premium Sharbati wheat from MP. Extra fine and soft.',
    price: 310, discount: 8,
    category: 'Atta & Flour', stock: 35, ratings: 4.7, numReviews: 90,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Nature Fresh Atta - 10kg',
    description: 'Light & healthy whole wheat atta with natural fibre for digestion.',
    price: 450, discount: 6,
    category: 'Atta & Flour', stock: 30, ratings: 4.5, numReviews: 60,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Dosa Mix Flour - 1kg',
    description: 'Instant dosa batter mix, just add water. Ready in 5 minutes.',
    price: 110, discount: 10,
    category: 'Atta & Flour', stock: 45, ratings: 4.4, numReviews: 50,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Paratha Mix - 500g',
    description: 'Ready-to-use spiced paratha mix for crispy, flavorful parathas.',
    price: 85, discount: 0,
    category: 'Atta & Flour', stock: 55, ratings: 4.3, numReviews: 35,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Singhada (Water Chestnut) Flour - 500g',
    description: 'Used for vrat (fasting) recipes. Gluten-free and easy to digest.',
    price: 120, discount: 0,
    category: 'Atta & Flour', stock: 30, ratings: 4.4, numReviews: 18,
    image: 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },

  // ══════════════════════════════════════════════
  // PULSES & DAL  (17 products)
  // ══════════════════════════════════════════════
  {
    name: 'Premium Toor Dal (Arhar) - 1kg',
    description: 'Unpolished high-protein Arhar dal. Daily nutrition staple.',
    price: 160, discount: 5,
    category: 'Pulses & Dal', stock: 80, ratings: 4.4, numReviews: 85,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Moong Dal (Split Yellow) - 1kg',
    description: 'Light, easy-to-digest yellow moong dal for khichdi and soups.',
    price: 140, discount: 0,
    category: 'Pulses & Dal', stock: 90, ratings: 4.5, numReviews: 70,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Masoor Dal (Red Lentil) - 1kg',
    description: 'Whole red masoor, high in iron and protein. Quick to cook.',
    price: 130, discount: 5,
    category: 'Pulses & Dal', stock: 70, ratings: 4.4, numReviews: 60,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Chana Dal (Bengal Gram) - 1kg',
    description: 'Split Bengal gram, perfect for dal tadka, halwa and snacks.',
    price: 120, discount: 0,
    category: 'Pulses & Dal', stock: 85, ratings: 4.3, numReviews: 50,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Urad Dal (Black Lentil) Whole - 1kg',
    description: 'Whole black urad for makhani dal and idli batter. Rich and creamy.',
    price: 170, discount: 5,
    category: 'Pulses & Dal', stock: 60, ratings: 4.5, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Rajma (Kidney Beans) - 1kg',
    description: 'Premium red kidney beans from Jammu. Creamy texture for rajma curry.',
    price: 175, discount: 0,
    category: 'Pulses & Dal', stock: 65, ratings: 4.6, numReviews: 80,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Kabuli Chana (Chickpeas) - 1kg',
    description: 'White chickpeas for chole, hummus and salads. High protein.',
    price: 150, discount: 0,
    category: 'Pulses & Dal', stock: 75, ratings: 4.5, numReviews: 68,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Kala Chana (Black Chickpeas) - 1kg',
    description: 'Desi black chana, high in fibre and iron. Great for kachori and sabzi.',
    price: 110, discount: 5,
    category: 'Pulses & Dal', stock: 80, ratings: 4.3, numReviews: 35,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Moth Dal - 1kg',
    description: 'Rajasthani staple dal, used in dal baati and khichdi.',
    price: 120, discount: 0,
    category: 'Pulses & Dal', stock: 55, ratings: 4.2, numReviews: 25,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Lobia (Black-Eyed Peas) - 1kg',
    description: 'Nutritious lobia beans for curry, salads and sundal.',
    price: 130, discount: 0,
    category: 'Pulses & Dal', stock: 50, ratings: 4.3, numReviews: 22,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Green Moong Whole - 1kg',
    description: 'Whole green moong for sprouts, curry and dosa. Easy to digest.',
    price: 145, discount: 0,
    category: 'Pulses & Dal', stock: 65, ratings: 4.5, numReviews: 45,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Toor Dal Oily - 1kg',
    description: 'Polished toor dal coated with food-grade oil. Long shelf life.',
    price: 155, discount: 0,
    category: 'Pulses & Dal', stock: 70, ratings: 4.4, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Mixed Dal Pack - 1kg',
    description: 'Blend of 5 dals in one pack — perfect for panchmel dal.',
    price: 150, discount: 10,
    category: 'Pulses & Dal', stock: 45, ratings: 4.6, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Urad Dal (White Split) - 1kg',
    description: 'Skinned split urad dal for idli, dosa batter and dal makhani.',
    price: 155, discount: 0,
    category: 'Pulses & Dal', stock: 60, ratings: 4.4, numReviews: 38,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Chana Sattu Powder - 500g',
    description: 'Roasted chana sattu for Bihar-style drinks and parathas.',
    price: 95, discount: 0,
    category: 'Pulses & Dal', stock: 40, ratings: 4.5, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Soybean (Soya) - 1kg',
    description: 'Protein-packed soybeans for curries and dry roasting snacks.',
    price: 90, discount: 5,
    category: 'Pulses & Dal', stock: 55, ratings: 4.2, numReviews: 22,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Dal Baati Mix - 500g',
    description: 'Authentic Rajasthani panchmel dal mix. Just cook and serve.',
    price: 125, discount: 0,
    category: 'Pulses & Dal', stock: 35, ratings: 4.7, numReviews: 48,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },

  // ══════════════════════════════════════════════
  // OIL & GHEE  (15 products)
  // ══════════════════════════════════════════════
  {
    name: 'Pure Desi Cow Ghee - 1L',
    description: 'Traditional danedar cow ghee, golden texture and rich aroma. Packed in tin.',
    price: 720, discount: 10,
    category: 'Oil & Ghee', stock: 30, ratings: 4.9, numReviews: 160,
    image: 'https://images.unsplash.com/photo-1622484211148-716598e04041?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Fortune Sunflower Oil - 1L',
    description: 'Light, healthy sunflower oil rich in Vitamin E. For everyday cooking.',
    price: 145, discount: 5,
    category: 'Oil & Ghee', stock: 80, ratings: 4.4, numReviews: 90,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Mustard Oil (Sarson Ka Tel) - 1L',
    description: 'Cold-pressed pungent mustard oil, popular in North Indian cooking and pickles.',
    price: 180, discount: 8,
    category: 'Oil & Ghee', stock: 60, ratings: 4.5, numReviews: 75,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Coconut Oil - 500ml',
    description: 'Pure virgin coconut oil for cooking, hair and skin. Cold-pressed.',
    price: 220, discount: 0,
    category: 'Oil & Ghee', stock: 45, ratings: 4.6, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Groundnut (Moongfali) Oil - 1L',
    description: 'Traditional groundnut oil with high smoke point. Perfect for deep frying.',
    price: 195, discount: 5,
    category: 'Oil & Ghee', stock: 50, ratings: 4.5, numReviews: 45,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Soybean Oil - 1L',
    description: 'Refined soybean oil, light and neutral. Good for salads and baking.',
    price: 130, discount: 0,
    category: 'Oil & Ghee', stock: 70, ratings: 4.3, numReviews: 35,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Olive Oil (Extra Virgin) - 500ml',
    description: 'Italian extra virgin olive oil for salads, drizzling and baking.',
    price: 550, discount: 10,
    category: 'Oil & Ghee', stock: 20, ratings: 4.7, numReviews: 65,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Dalda Vanaspati - 1kg',
    description: 'Traditional vegetable shortening for parathas, mithai and puri.',
    price: 220, discount: 5,
    category: 'Oil & Ghee', stock: 40, ratings: 4.2, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Rice Bran Oil - 1L',
    description: 'Heart-healthy rice bran oil with neutral flavor. High smoke point.',
    price: 175, discount: 0,
    category: 'Oil & Ghee', stock: 55, ratings: 4.4, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Amul Butter - 500g',
    description: 'Salted Amul butter, perfect for spreading on toast and cooking.',
    price: 260, discount: 0,
    category: 'Oil & Ghee', stock: 50, ratings: 4.7, numReviews: 110,
    image: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Sesame (Til) Oil - 500ml',
    description: 'Pure roasted sesame oil for Chinese stir-fries and salad dressings.',
    price: 280, discount: 5,
    category: 'Oil & Ghee', stock: 30, ratings: 4.5, numReviews: 25,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Patanjali Ghee - 500g',
    description: 'Patanjali cow ghee with traditional aroma. Pure and preservative-free.',
    price: 350, discount: 8,
    category: 'Oil & Ghee', stock: 45, ratings: 4.6, numReviews: 95,
    image: 'https://images.unsplash.com/photo-1622484211148-716598e04041?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Sunflower Oil - 5L',
    description: 'Economy 5L pack of light sunflower oil. Family value pack.',
    price: 680, discount: 12,
    category: 'Oil & Ghee', stock: 25, ratings: 4.4, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Mustard Oil - 5L',
    description: 'Economy bulk pack of pungent mustard oil. Best for North Indian cooking.',
    price: 850, discount: 8,
    category: 'Oil & Ghee', stock: 20, ratings: 4.5, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Buffalo Desi Ghee - 500g',
    description: 'Creamy and thick buffalo milk ghee. Rich flavour for dal and roti.',
    price: 380, discount: 5,
    category: 'Oil & Ghee', stock: 35, ratings: 4.5, numReviews: 42,
    image: 'https://images.unsplash.com/photo-1622484211148-716598e04041?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },

  // ══════════════════════════════════════════════
  // SPICES & MASALA  (17 products)
  // ══════════════════════════════════════════════
  {
    name: 'Turmeric Powder (Haldi) - 200g',
    description: 'High-curcumin turmeric powder from selected roots. Boosts immunity.',
    price: 55, discount: 5,
    category: 'Spices & Masala', stock: 120, ratings: 4.7, numReviews: 95,
    image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Red Chilli Powder (Lal Mirch) - 200g',
    description: 'Vibrant red chilli powder with medium heat and rich colour.',
    price: 65, discount: 0,
    category: 'Spices & Masala', stock: 100, ratings: 4.5, numReviews: 70,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Coriander Powder (Dhania) - 200g',
    description: 'Freshly ground coriander powder with warm, citrusy flavor.',
    price: 50, discount: 0,
    category: 'Spices & Masala', stock: 110, ratings: 4.4, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Cumin Seeds (Jeera) - 100g',
    description: 'Whole cumin seeds for tadka, rice and spice blends.',
    price: 70, discount: 0,
    category: 'Spices & Masala', stock: 90, ratings: 4.6, numReviews: 62,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Garam Masala - 100g',
    description: 'Aromatic blend of whole spices — cinnamon, clove, cardamom and more.',
    price: 90, discount: 5,
    category: 'Spices & Masala', stock: 80, ratings: 4.7, numReviews: 88,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Cardamom (Elaichi) - 50g',
    description: 'Green cardamom pods for chai, biryani and sweet dishes.',
    price: 130, discount: 0,
    category: 'Spices & Masala', stock: 60, ratings: 4.8, numReviews: 75,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Black Pepper (Kali Mirch) - 100g',
    description: 'Whole black peppercorns, freshly dried for maximum flavour.',
    price: 115, discount: 0,
    category: 'Spices & Masala', stock: 75, ratings: 4.6, numReviews: 50,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Cinnamon (Dalchini) - 50g',
    description: 'Ceylon cinnamon sticks for chai, biryani and baking.',
    price: 80, discount: 0,
    category: 'Spices & Masala', stock: 65, ratings: 4.5, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Cloves (Laung) - 50g',
    description: 'Whole cloves with strong aroma, essential for masala chai and curries.',
    price: 100, discount: 0,
    category: 'Spices & Masala', stock: 55, ratings: 4.5, numReviews: 32,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Chicken Masala - 100g',
    description: 'Ready spice blend for restaurant-style chicken curry at home.',
    price: 75, discount: 10,
    category: 'Spices & Masala', stock: 85, ratings: 4.6, numReviews: 110,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Rajma Masala - 100g',
    description: 'Specially blended spice mix for perfect Punjabi rajma curry.',
    price: 65, discount: 5,
    category: 'Spices & Masala', stock: 70, ratings: 4.5, numReviews: 58,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Chaat Masala - 100g',
    description: 'Tangy chaat masala for fruit chaat, samosas and street food.',
    price: 55, discount: 0,
    category: 'Spices & Masala', stock: 95, ratings: 4.4, numReviews: 65,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Kashmiri Red Chilli - 100g',
    description: 'Mild red chilli powder giving deep red colour without too much heat.',
    price: 90, discount: 0,
    category: 'Spices & Masala', stock: 65, ratings: 4.7, numReviews: 45,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Biryani Masala - 100g',
    description: 'Classic biryani spice blend with saffron and rose for authentic flavour.',
    price: 80, discount: 8,
    category: 'Spices & Masala', stock: 75, ratings: 4.8, numReviews: 95,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Dry Mango Powder (Amchur) - 100g',
    description: 'Tangy dried mango powder for chutneys, curries and marinades.',
    price: 55, discount: 0,
    category: 'Spices & Masala', stock: 80, ratings: 4.4, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Mustard Seeds (Rai) - 100g',
    description: 'Whole black mustard seeds for tadka and pickles.',
    price: 35, discount: 0,
    category: 'Spices & Masala', stock: 110, ratings: 4.3, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Asafoetida (Hing) - 50g',
    description: 'Compounded asafoetida for dal tadka and curry. Strong aroma.',
    price: 70, discount: 0,
    category: 'Spices & Masala', stock: 90, ratings: 4.6, numReviews: 42,
    image: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },

  // ══════════════════════════════════════════════
  // SNACKS & NAMKEEN  (16 products)
  // ══════════════════════════════════════════════
  {
    name: 'Aloo Bhujia Namkeen - 400g',
    description: 'Crispy spicy potato-chickpea noodles. Classic Indian teatime snack.',
    price: 110, discount: 10,
    category: 'Snacks & Namkeen', stock: 80, ratings: 4.6, numReviews: 128,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Haldiram Mixture - 400g',
    description: 'Crunchy mixed namkeen with sev, nuts and fried lentils.',
    price: 120, discount: 8,
    category: 'Snacks & Namkeen', stock: 70, ratings: 4.5, numReviews: 95,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Lay\'s Classic Salted Chips - 90g',
    description: 'Classic thin & light salted potato chips, perfectly crunchy.',
    price: 30, discount: 0,
    category: 'Snacks & Namkeen', stock: 150, ratings: 4.4, numReviews: 200,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Kurkure Masala Munch - 90g',
    description: 'Crunchy corn puff snack with masala tadka flavour.',
    price: 30, discount: 0,
    category: 'Snacks & Namkeen', stock: 140, ratings: 4.5, numReviews: 180,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Roasted Peanuts (Moongfali) - 500g',
    description: 'Salted roasted groundnuts, a healthy and filling evening snack.',
    price: 85, discount: 5,
    category: 'Snacks & Namkeen', stock: 90, ratings: 4.4, numReviews: 68,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Cornflakes - 500g',
    description: 'Crispy breakfast cornflakes with fortified vitamins and iron.',
    price: 140, discount: 10,
    category: 'Snacks & Namkeen', stock: 65, ratings: 4.3, numReviews: 52,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Sev Plain - 400g',
    description: 'Thin crispy gram flour sev, perfect for bhel, sev puri and snacking.',
    price: 90, discount: 0,
    category: 'Snacks & Namkeen', stock: 80, ratings: 4.4, numReviews: 45,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Chana Dal Roasted (Chivda) - 300g',
    description: 'Spiced and roasted chana dal, a healthy munching option.',
    price: 75, discount: 5,
    category: 'Snacks & Namkeen', stock: 70, ratings: 4.3, numReviews: 35,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Popcorn (Salted Butter) - 100g',
    description: 'Ready-to-eat movie-style butter salted popcorn.',
    price: 60, discount: 0,
    category: 'Snacks & Namkeen', stock: 100, ratings: 4.2, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Puffed Rice (Murmura) - 500g',
    description: 'Light puffed rice for bhel, chivda and quick snack mixes.',
    price: 40, discount: 0,
    category: 'Snacks & Namkeen', stock: 110, ratings: 4.2, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Boondi (Salted) - 300g',
    description: 'Crispy gram flour boondi, perfect for raita and chaat.',
    price: 65, discount: 0,
    category: 'Snacks & Namkeen', stock: 75, ratings: 4.3, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Chakli (Rice Murukku) - 300g',
    description: 'Crunchy spiral rice-sesame murukku, a South Indian classic.',
    price: 95, discount: 5,
    category: 'Snacks & Namkeen', stock: 55, ratings: 4.5, numReviews: 42,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Protein Bar (Assorted) - Pack of 6',
    description: 'High-protein energy bars with chocolate, peanut butter and berry flavour.',
    price: 360, discount: 15,
    category: 'Snacks & Namkeen', stock: 30, ratings: 4.6, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Cashew (Kaju) Snack Pack - 200g',
    description: 'Roasted and lightly salted cashew, a premium party snack.',
    price: 250, discount: 10,
    category: 'Snacks & Namkeen', stock: 40, ratings: 4.7, numReviews: 60,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Rusk (Double Toasted) - 400g',
    description: 'Crispy twice-baked bread rusk, ideal with morning chai.',
    price: 70, discount: 0,
    category: 'Snacks & Namkeen', stock: 90, ratings: 4.3, numReviews: 48,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Mathri (Flaky Crackers) - 400g',
    description: 'Flaky fried wheat crackers with cumin and ajwain. Perfect chai snack.',
    price: 100, discount: 5,
    category: 'Snacks & Namkeen', stock: 65, ratings: 4.5, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bb087?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },

  // ══════════════════════════════════════════════
  // BISCUITS & BAKERY  (16 products)
  // ══════════════════════════════════════════════
  {
    name: 'Chocolate Chip Cookies - 150g',
    description: 'Rich crumbly cookies packed with premium milk chocolate chips.',
    price: 80, discount: 15,
    category: 'Biscuits & Bakery', stock: 70, ratings: 4.5, numReviews: 85,
    image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Parle-G Glucose Biscuits - 400g',
    description: 'India\'s favourite glucose biscuit. Great with chai.',
    price: 50, discount: 0,
    category: 'Biscuits & Bakery', stock: 200, ratings: 4.6, numReviews: 250,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Bourbon Biscuits - 200g',
    description: 'Chocolate cream filled biscuit sandwich. A classic favourite.',
    price: 45, discount: 0,
    category: 'Biscuits & Bakery', stock: 130, ratings: 4.4, numReviews: 120,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Digestive Biscuits - 250g',
    description: 'Whole wheat digestive biscuits with a nutty, slightly sweet taste.',
    price: 70, discount: 5,
    category: 'Biscuits & Bakery', stock: 90, ratings: 4.3, numReviews: 65,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Whole Wheat Bread - 400g',
    description: 'Soft brown bread made with whole wheat for healthy sandwiches.',
    price: 55, discount: 0,
    category: 'Biscuits & Bakery', stock: 60, ratings: 4.4, numReviews: 70,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Pav (Bread Rolls) - Pack of 6',
    description: 'Soft dinner rolls for vada pav and bhaji pav.',
    price: 35, discount: 0,
    category: 'Biscuits & Bakery', stock: 80, ratings: 4.3, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Cream Crackers - 200g',
    description: 'Light, crispy cream crackers. Good with cheese and dips.',
    price: 60, discount: 0,
    category: 'Biscuits & Bakery', stock: 85, ratings: 4.2, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Marie Biscuits - 250g',
    description: 'Thin, light, slightly sweet biscuits perfect with tea.',
    price: 40, discount: 0,
    category: 'Biscuits & Bakery', stock: 120, ratings: 4.4, numReviews: 80,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Butter Croissant - Pack of 4',
    description: 'Flaky, buttery croissants baked fresh. Ideal for breakfast.',
    price: 120, discount: 10,
    category: 'Biscuits & Bakery', stock: 30, ratings: 4.6, numReviews: 48,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Atta Biscuits (Wheat) - 200g',
    description: 'Whole wheat biscuits with low sugar. A healthier snack option.',
    price: 55, discount: 5,
    category: 'Biscuits & Bakery', stock: 95, ratings: 4.3, numReviews: 45,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Nan Khatai (Eggless) - 300g',
    description: 'Traditional Indian shortbread cookies with cardamom flavour.',
    price: 85, discount: 0,
    category: 'Biscuits & Bakery', stock: 50, ratings: 4.7, numReviews: 60,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Pita Bread - Pack of 4',
    description: 'Soft flatbread pitas for wraps, hummus and dipping.',
    price: 65, discount: 0,
    category: 'Biscuits & Bakery', stock: 40, ratings: 4.3, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Khari Puri (Salted Puff) - 300g',
    description: 'Light, flaky salted puff pastry biscuits for chai time.',
    price: 75, discount: 0,
    category: 'Biscuits & Bakery', stock: 60, ratings: 4.4, numReviews: 38,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Dark Chocolate Biscuits - 200g',
    description: 'Rich dark chocolate dipped biscuits for dessert lovers.',
    price: 110, discount: 10,
    category: 'Biscuits & Bakery', stock: 55, ratings: 4.6, numReviews: 65,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Fruit Cake - 250g',
    description: 'Moist fruit cake with dry fruits and candied peel. Festive favourite.',
    price: 180, discount: 5,
    category: 'Biscuits & Bakery', stock: 25, ratings: 4.5, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Mawa Cake (Desi Bakery) - 250g',
    description: 'Traditional Indian mawa cake made with condensed milk and cardamom.',
    price: 150, discount: 0,
    category: 'Biscuits & Bakery', stock: 20, ratings: 4.8, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1558961309-db6f1a3eb84d?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },

  // ══════════════════════════════════════════════
  // TEA & COFFEE  (16 products)
  // ══════════════════════════════════════════════
  {
    name: 'Classic Assam Tea - 1kg',
    description: 'Strong orthodox black tea from Assam. Ideal for aromatic milk chai.',
    price: 380, discount: 10,
    category: 'Tea & Coffee', stock: 40, ratings: 4.7, numReviews: 142,
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Tata Tea Premium - 500g',
    description: 'Premium blend of Assam and Darjeeling teas. Brisk and refreshing.',
    price: 210, discount: 5,
    category: 'Tea & Coffee', stock: 70, ratings: 4.6, numReviews: 120,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Green Tea (Tulsi Ginger) - 25 bags',
    description: 'Refreshing green tea with tulsi and ginger. Antioxidant-rich.',
    price: 120, discount: 10,
    category: 'Tea & Coffee', stock: 65, ratings: 4.5, numReviews: 88,
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Kadak Masala Chai Powder - 200g',
    description: 'Spiced chai powder with ginger, cardamom, pepper and more. Just add milk.',
    price: 90, discount: 0,
    category: 'Tea & Coffee', stock: 80, ratings: 4.7, numReviews: 95,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Darjeeling First Flush Tea - 100g',
    description: 'Light, muscatel Darjeeling first flush. Premium gift-worthy tea.',
    price: 450, discount: 0,
    category: 'Tea & Coffee', stock: 15, ratings: 4.8, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Chamomile Tea Bags - 25 bags',
    description: 'Soothing chamomile flower tea. Helps with sleep and relaxation.',
    price: 150, discount: 5,
    category: 'Tea & Coffee', stock: 50, ratings: 4.4, numReviews: 42,
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Nescafe Classic Coffee - 200g',
    description: 'Instant coffee with rich aroma and bold taste. Every morning staple.',
    price: 480, discount: 8,
    category: 'Tea & Coffee', stock: 45, ratings: 4.7, numReviews: 135,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Bru Gold Coffee - 200g',
    description: 'Premium filter coffee blend. Rich, strong and aromatic.',
    price: 380, discount: 5,
    category: 'Tea & Coffee', stock: 40, ratings: 4.6, numReviews: 88,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Instant Cappuccino Mix - 200g',
    description: 'Creamy cappuccino powder. Just add hot water for a cafe experience at home.',
    price: 280, discount: 10,
    category: 'Tea & Coffee', stock: 55, ratings: 4.4, numReviews: 60,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Lemon Green Tea - 25 bags',
    description: 'Light lemon and green tea blend, high in antioxidants. Zero calories.',
    price: 100, discount: 5,
    category: 'Tea & Coffee', stock: 70, ratings: 4.5, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Herbal Tulsi Tea - 25 bags',
    description: 'Holy basil herbal tea. Boosts immunity and promotes relaxation.',
    price: 110, discount: 0,
    category: 'Tea & Coffee', stock: 60, ratings: 4.6, numReviews: 48,
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Cold Brew Coffee Pack - 10 bags',
    description: 'Make smooth cold brew at home overnight. No bitterness.',
    price: 350, discount: 12,
    category: 'Tea & Coffee', stock: 20, ratings: 4.6, numReviews: 35,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Patanjali Herbal Tea - 200g',
    description: 'Ayurvedic herbal tea with 7 herbs. For immunity and digestion.',
    price: 120, discount: 0,
    category: 'Tea & Coffee', stock: 55, ratings: 4.5, numReviews: 70,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Elaichi Chai Powder - 200g',
    description: 'Cardamom-infused chai powder for sweet, fragrant Indian elaichi chai.',
    price: 95, discount: 5,
    category: 'Tea & Coffee', stock: 75, ratings: 4.6, numReviews: 80,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Lipton Yellow Label Tea - 250g',
    description: 'Bold and bright Lipton tea for energising morning cuppa.',
    price: 180, discount: 5,
    category: 'Tea & Coffee', stock: 80, ratings: 4.4, numReviews: 90,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'South Indian Filter Coffee - 500g',
    description: 'Traditional chicory blended filter coffee for authentic South Indian decoction.',
    price: 320, discount: 5,
    category: 'Tea & Coffee', stock: 30, ratings: 4.7, numReviews: 58,
    image: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },

  // ══════════════════════════════════════════════
  // DRY FRUITS  (17 products)
  // ══════════════════════════════════════════════
  {
    name: 'Premium Almonds (Badam) - 500g',
    description: 'Handpicked California almonds, high in Vitamin E and healthy fats.',
    price: 490, discount: 15,
    category: 'Dry Fruits', stock: 40, ratings: 4.8, numReviews: 155,
    image: 'https://images.unsplash.com/photo-1508061253366-f7da158b6d96?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Cashews (Kaju) W-320 - 500g',
    description: 'Premium whole cashews, buttery and nutritious. Great for cooking and snacking.',
    price: 550, discount: 10,
    category: 'Dry Fruits', stock: 35, ratings: 4.8, numReviews: 130,
    image: 'https://images.unsplash.com/photo-1608797178974-15b35a64ede9?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Raisins (Kishmish) - 500g',
    description: 'Sweet dried Thompson seedless grapes. Great in desserts and trail mix.',
    price: 220, discount: 5,
    category: 'Dry Fruits', stock: 55, ratings: 4.5, numReviews: 75,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Walnuts (Akhrot) - 500g',
    description: 'Whole walnuts in shell, rich in Omega-3. Excellent brain food.',
    price: 480, discount: 8,
    category: 'Dry Fruits', stock: 30, ratings: 4.7, numReviews: 95,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Pistachios (Pista) - 250g',
    description: 'Roasted salted Iranian pistachios. The king of dry fruits.',
    price: 520, discount: 0,
    category: 'Dry Fruits', stock: 25, ratings: 4.8, numReviews: 88,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Dates (Khajoor) Medjool - 500g',
    description: 'Soft, caramel-sweet Medjool dates from Saudi Arabia. High in natural sugars.',
    price: 380, discount: 10,
    category: 'Dry Fruits', stock: 40, ratings: 4.7, numReviews: 80,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Apricots (Khurmani) Dry - 500g',
    description: 'Sun-dried tart apricots from Gilgit. Rich in Vitamin A and iron.',
    price: 320, discount: 5,
    category: 'Dry Fruits', stock: 35, ratings: 4.5, numReviews: 48,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Figs (Anjeer) Dry - 500g',
    description: 'Soft dried figs, excellent for constipation relief and bone strength.',
    price: 350, discount: 0,
    category: 'Dry Fruits', stock: 30, ratings: 4.6, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Pine Nuts (Chilgoza) - 100g',
    description: 'Premium pine nuts for pesto, salads and Indian desserts.',
    price: 650, discount: 0,
    category: 'Dry Fruits', stock: 15, ratings: 4.8, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Mixed Dry Fruit Pack - 500g',
    description: 'Assorted blend of almonds, cashews, raisins and pistachios.',
    price: 480, discount: 12,
    category: 'Dry Fruits', stock: 45, ratings: 4.7, numReviews: 100,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Sunflower Seeds - 250g',
    description: 'Roasted sunflower seeds, high in Vitamin E. Great for salads and snacking.',
    price: 120, discount: 0,
    category: 'Dry Fruits', stock: 60, ratings: 4.4, numReviews: 42,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Pumpkin Seeds - 250g',
    description: 'Organic pumpkin seeds rich in zinc and magnesium. Crunchy and healthy.',
    price: 150, discount: 0,
    category: 'Dry Fruits', stock: 50, ratings: 4.5, numReviews: 38,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Flax Seeds (Alsi) - 250g',
    description: 'Whole flax seeds rich in Omega-3 and lignans. Add to smoothies and rotis.',
    price: 80, discount: 0,
    category: 'Dry Fruits', stock: 70, ratings: 4.4, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Chia Seeds - 250g',
    description: 'Organic chia seeds for pudding, smoothies and weight management.',
    price: 200, discount: 10,
    category: 'Dry Fruits', stock: 45, ratings: 4.6, numReviews: 52,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Hazelnut (Pahadi Badam) - 250g',
    description: 'Crunchy whole hazelnuts great for chocolate desserts and snacking.',
    price: 420, discount: 5,
    category: 'Dry Fruits', stock: 20, ratings: 4.6, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Dried Cranberries - 200g',
    description: 'Sweetened dried cranberries for baking, muesli and trail mixes.',
    price: 250, discount: 5,
    category: 'Dry Fruits', stock: 35, ratings: 4.5, numReviews: 38,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Premium Dry Fruit Gift Box - 1kg',
    description: 'Beautifully packed premium dry fruit assortment. Perfect for gifting.',
    price: 950, discount: 5,
    category: 'Dry Fruits', stock: 10, ratings: 4.9, numReviews: 65,
    image: 'https://images.unsplash.com/photo-1596547609652-9cf5d8d76921?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },

  // ══════════════════════════════════════════════
  // NOODLES & PASTA  (16 products)
  // ══════════════════════════════════════════════
  {
    name: 'Maggi 2-Minute Noodles - 8 Pack',
    description: 'India\'s favourite instant noodles with iconic masala tastemaker.',
    price: 120, discount: 5,
    category: 'Noodles & Pasta', stock: 100, ratings: 4.6, numReviews: 280,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Knorr Soupy Noodles - Tomato Chatpata',
    description: 'Thick noodles in tangy tomato soup base. Warm, hearty and filling.',
    price: 30, discount: 0,
    category: 'Noodles & Pasta', stock: 150, ratings: 4.4, numReviews: 120,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Penne Pasta - 500g',
    description: 'Durum wheat penne pasta for arrabbiata, baked pasta and salads.',
    price: 90, discount: 0,
    category: 'Noodles & Pasta', stock: 80, ratings: 4.3, numReviews: 65,
    image: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Spaghetti - 500g',
    description: 'Classic Italian spaghetti from 100% durum wheat semolina.',
    price: 95, discount: 5,
    category: 'Noodles & Pasta', stock: 70, ratings: 4.4, numReviews: 55,
    image: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Hakka Noodles - 400g',
    description: 'Round Hakka noodles for Chinese-style stir-fry. Firm texture.',
    price: 70, discount: 0,
    category: 'Noodles & Pasta', stock: 90, ratings: 4.4, numReviews: 75,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Cup Noodles - Pack of 5',
    description: 'Ready-in-3-minutes cup noodles in chicken masala flavour.',
    price: 150, discount: 10,
    category: 'Noodles & Pasta', stock: 80, ratings: 4.3, numReviews: 90,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Whole Wheat Pasta - 500g',
    description: 'Healthy whole wheat pasta with higher fibre content than regular pasta.',
    price: 120, discount: 5,
    category: 'Noodles & Pasta', stock: 55, ratings: 4.3, numReviews: 40,
    image: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Rice Noodles (Thin) - 400g',
    description: 'Thin rice noodles for Pad Thai, vermicelli salad and soups.',
    price: 80, discount: 0,
    category: 'Noodles & Pasta', stock: 65, ratings: 4.2, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Fusilli Pasta - 500g',
    description: 'Spiral fusilli pasta that holds chunky sauces and works great in salads.',
    price: 95, discount: 0,
    category: 'Noodles & Pasta', stock: 55, ratings: 4.3, numReviews: 35,
    image: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Yippee Noodles Magic Masala - 6 Pack',
    description: 'Sunfeast Yippee with unique flat noodles. Non-sticky and delicious.',
    price: 90, discount: 5,
    category: 'Noodles & Pasta', stock: 120, ratings: 4.5, numReviews: 145,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Pasta Sauce (Arrabbiata) - 350g',
    description: 'Ready tomato arrabbiata pasta sauce. Cook pasta, pour and serve.',
    price: 130, discount: 10,
    category: 'Noodles & Pasta', stock: 50, ratings: 4.3, numReviews: 45,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Vermicelli (Seviyan) - 400g',
    description: 'Thin wheat vermicelli for kheer, upma and Eid seviyan.',
    price: 55, discount: 0,
    category: 'Noodles & Pasta', stock: 95, ratings: 4.5, numReviews: 68,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: true
  },
  {
    name: 'Ramen Noodles Pack - 5 Pack',
    description: 'Japanese-style ramen with seasoning packet. Rich and satisfying.',
    price: 200, discount: 10,
    category: 'Noodles & Pasta', stock: 40, ratings: 4.5, numReviews: 58,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: true, isPopular: true
  },
  {
    name: 'Pasta Macaroni - 500g',
    description: 'Short elbow macaroni perfect for mac and cheese and pasta bakes.',
    price: 85, discount: 0,
    category: 'Noodles & Pasta', stock: 65, ratings: 4.2, numReviews: 30,
    image: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Glass Noodles (Cellophane) - 200g',
    description: 'Transparent glass noodles for soups, stir fries and spring rolls.',
    price: 110, discount: 0,
    category: 'Noodles & Pasta', stock: 35, ratings: 4.3, numReviews: 22,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
  {
    name: 'Oats Noodles (Healthy) - 400g',
    description: 'Oats-based noodles with added vegetables. Low calorie and filling.',
    price: 130, discount: 5,
    category: 'Noodles & Pasta', stock: 45, ratings: 4.2, numReviews: 28,
    image: 'https://images.unsplash.com/photo-1612966608967-312ba599102e?w=500&auto=format&fit=crop&q=60',
    isTrending: false, isPopular: false
  },
];

// ─── Seeder Functions ─────────────────────────────────────────────────────────
const importData = async () => {
  try {
    await Category.deleteMany();
    await Product.deleteMany();

    const seededCategories = await Category.insertMany(categories);
    console.log(`✅ ${seededCategories.length} Categories seeded!`);

    const seededProducts = await Product.insertMany(products);
    console.log(`✅ ${seededProducts.length} Products seeded!`);

    console.log('🎉 Seeding complete.');
    process.exit();
  } catch (error) {
    console.error(`❌ Seeding error: ${error.message}`);
    process.exit(1);
  }
};

const destroyData = async () => {
  try {
    await Category.deleteMany();
    await Product.deleteMany();
    await User.deleteMany();
    await Order.deleteMany();
    console.log('🗑️  Database wiped clean!');
    process.exit();
  } catch (error) {
    console.error(`❌ Error wiping data: ${error.message}`);
    process.exit(1);
  }
};

if (process.argv[2] === '-d') {
  destroyData();
} else {
  importData();
}
