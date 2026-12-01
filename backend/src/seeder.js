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

    const store = await StoreSettings.getSingleton();
    if (!store.phone || /9876543210|98765 43210/.test(store.phone)) {
      store.phone = '+91 9329341756';
    }
    if (!store.whatsappNumber || /9876543210|98765 43210/.test(store.whatsappNumber)) {
      store.whatsappNumber = '+91 9329341756';
    }
    if (!store.customerSupportPhone || /9876543210|98765 43210/.test(store.customerSupportPhone)) {
      store.customerSupportPhone = '+91 9329341756';
    }
    await store.save();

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

    // Demo accounts created ONLY when explicitly requested via --with-demo-accounts in non-production
    if (process.argv.includes('--with-demo-accounts')) {
      if (process.env.NODE_ENV === 'production') {
        console.error('[SECURITY] Refusing to seed demo accounts in NODE_ENV=production.');
        process.exit(1);
      }
      const ownerExists = await User.findOne({ role: 'owner' });
      if (!ownerExists) {
        await User.create({
          name: 'Annu Rajawat (Owner)',
          email: process.env.DEMO_OWNER_EMAIL || 'owner@khushikirana.local',
          phone: '9329341756',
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
            recipientName: 'Ramesh Kumar',
            phone: '9999988888',
            village: 'Heerapura',
            mohalla: 'Main Chowk',
            street: 'Near Hanuman Mandir',
            landmark: 'Ajmer Road',
            postOffice: 'Heerapura',
            tehsil: 'Jaipur',
            city: 'Jaipur',
            district: 'Jaipur',
            state: 'Rajasthan',
            zipCode: '302021',
            locationSource: 'manual',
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
