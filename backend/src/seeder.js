import dotenv from 'dotenv';
import { toPaise } from '@khushi/shared';
import connectDB from './config/db.js';
import Category from './models/Category.js';
import Product from './models/Product.js';
import StoreSettings from './models/StoreSettings.js';
import { PricingRule } from './models/Pricing.js';
import { Coupon } from './models/Operations.js';
import User from './models/User.js';
import { SEED_CATEGORIES, buildSeedProducts } from './seeds/kiranaCatalogData.js';

dotenv.config();

await connectDB();

async function importData() {
  try {
    await Category.deleteMany();
    await Product.deleteMany({ catalogSource: 'seed' });

    const seededCategories = await Category.insertMany(SEED_CATEGORIES);
    const productsData = buildSeedProducts();
    const seededProducts = await Product.insertMany(productsData);
    const totalVariants = seededProducts.reduce((sum, p) => sum + (p.variants?.length || 1), 0);

    await StoreSettings.getSingleton();

    const defaultRules = [
      { name: 'Grocery & Staples Default 12% Markup', scope: 'category', category: 'Grocery & Staples', mode: 'markup_percent', value: 12, roundingRule: 'nearest_rupee', priority: 10 },
      { name: 'Cooking Essentials 10% Markup', scope: 'category', category: 'Cooking Essentials', mode: 'markup_percent', value: 10, roundingRule: 'nearest_rupee', priority: 10 },
      { name: 'Packaged Grocery 15% Markup', scope: 'category', category: 'Packaged Grocery', mode: 'markup_percent', value: 15, roundingRule: 'nearest_rupee', priority: 10 },
      { name: 'Household Essentials 16% Markup', scope: 'category', category: 'Household Essentials', mode: 'markup_percent', value: 16, roundingRule: 'nearest_rupee', priority: 10 }
    ];
    for (const r of defaultRules) {
      await PricingRule.findOneAndUpdate({ name: r.name }, r, { upsert: true });
    }

    await Coupon.findOneAndUpdate(
      { code: 'KHUSHI10' },
      {
        code: 'KHUSHI10',
        description: '10% off on orders above ₹300 (Max ₹100)',
        discountType: 'percent',
        value: 10,
        maxDiscountPaise: toPaise(100),
        minOrderPaise: toPaise(300),
        isActive: true
      },
      { upsert: true }
    );
    await Coupon.findOneAndUpdate(
      { code: 'RATION50' },
      {
        code: 'RATION50',
        description: 'Flat ₹50 off on monthly ration orders above ₹1000',
        discountType: 'flat_paise',
        value: toPaise(50),
        minOrderPaise: toPaise(1000),
        isActive: true
      },
      { upsert: true }
    );

    // Demo accounts created ONLY when explicitly requested via --with-demo-accounts
    if (process.argv.includes('--with-demo-accounts')) {
      const ownerExists = await User.findOne({ role: 'owner' });
      if (!ownerExists) {
        await User.create({
          name: 'Annu Rajawat (Owner)',
          email: process.env.DEMO_OWNER_EMAIL || 'owner@khushikirana.local',
          phone: '9876543210',
          password: process.env.DEMO_OWNER_PASSWORD || 'KhushiOwner#2026!',
          role: 'owner',
          isPhoneVerified: true
        });
      }
      const customerExists = await User.findOne({ phone: '9999988888' });
      if (!customerExists) {
        await User.create({
          name: 'Ramesh Kumar',
          phone: '9999988888',
          email: 'customer@khushikirana.local',
          password: process.env.DEMO_CUSTOMER_PASSWORD || 'KhushiUser#2026!',
          role: 'customer',
          isPhoneVerified: true,
          khataApproved: true,
          khataCreditLimitPaise: toPaise(5000),
          addresses: [{
            label: 'Home',
            village: 'Heerapura',
            mohalla: 'Main Chowk',
            street: 'Near Hanuman Mandir',
            landmark: 'Ajmer Road',
            city: 'Jaipur',
            district: 'Jaipur',
            state: 'Rajasthan',
            zipCode: '302021',
            isDefault: true
          }]
        });
      }
    }

    console.log(`Seeded ${seededCategories.length} categories, ${seededProducts.length} kirana products (${totalVariants} variants).`);
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error.message);
    process.exit(1);
  }
}

async function destroyData() {
  await Category.deleteMany();
  await Product.deleteMany({ catalogSource: 'seed' });
  console.log('Seeded categories and seed products removed.');
  process.exit(0);
}

if (process.argv[2] === '-d') {
  await destroyData();
} else {
  await importData();
}
