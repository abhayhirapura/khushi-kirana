# Khushi Kirana — Project Requirements

**Tagline (Hindi):** घर से ऑर्डर करें, दुकान से तुरंत सामान लें।  
**Tagline (English):** Order Online. Pick Up. No Waiting.  
**Store Location (Default Configurable):** Heerapura, Jaipur, Rajasthan (302021)  

## 1. Non-Negotiable Product Restrictions
The platform is exclusively for kirana products and permitted household essentials.
**Strictly Prohibited** (enforced at UI, API, DB schema, bulk import, AI categorization, and invoice scanner):
- Fresh vegetables & fresh fruits
- Dairy products (milk, curd, paneer, butter, ghee, cheese, buttermilk, lassi, khoya)
- Bakery products (bread, cakes, pastries, fresh buns)
- Freshly cooked / restaurant / ready-to-eat fresh meals
- Meat, fish, eggs

**Allowed Categories & Subcategories:**
1. **Grocery & Staples**: Rice & Grains (Basmati, Kali Much, Sona Masoori, Kolam, Brown, Parboiled), Wheat & Atta, Multigrain Flour, Besan, Maida, Suji/Rava, Poha, Millets (Jowar, Bajra, Ragi), Dal & Pulses (Chana, Rajma, Moong, Masoor, Urad, Toor/Arhar, Kabuli Chana, Moth, Lobia).
2. **Cooking Essentials**: Mustard Oil, Sunflower Oil, Soybean Oil, Groundnut Oil, Sesame/Rice Bran/Coconut/Olive Oils, Sugar, Salt, Jaggery, Sabudana, Whole Spices, Powdered Spices, Blended Masalas (veg-compliant kirana masalas).
3. **Packaged Grocery**: Namkeen, Chips, Permitted Packaged Snacks & Biscuits (non-bakery sealed packets where permitted, excluding bread/cake/bakery), Noodles, Pasta, Vermicelli, Tea, Coffee, Pickles, Sauces, Dry Fruits, Nuts, Seeds, Non-dairy Packaged Confectionery.
4. **Household Essentials**: Bath Soap, Shampoo, Toothpaste, Toothbrush, Personal Hygiene, Laundry Detergent, Dishwashing, Floor & Toilet Cleaners, Cleaning Supplies, Tissue Paper, Garbage Bags, Pooja Essentials (Agarbatti, Kapoor, Cotton Wicks, Diya Oil), Kitchen & Store Essentials.

## 2. Architecture & Separation
- **Customer Web (`frontend`)**: Public storefront & customer portal. Zero admin/shopkeeper/delivery-internal routes, purchase costs, margins, or price history.
- **Private Shopkeeper Web (`admin-web`)**: Completely separate build/deployment (`admin.khushikirana.com` configurable), RBAC + 2FA, Simple Mode & Advanced Mode, POS Billing, Digital Khata, AI Invoice Scanner, Pricing Engine, Accounting.
- **Centralized Backend (`backend`)**: Express + MongoDB + Socket.IO + OpenAPI, integer minor units (`paise`), base-unit inventory (`g`, `ml`, `unit`), strict role isolation, Razorpay test/live mode, webhooks.
- **Mobile Apps (`mobile-customer`, `mobile-shopkeeper`)**: Genuine React Native + Expo + TypeScript applications.
- **Shared Core (`packages/shared`)**: Prohibited policy, taxonomy, i18n (`hi`, `en`, `hi-Latn`, `gu`), search transliteration, unit & currency math, order state machine, Zod schemas.

## 3. Core Business Capabilities
- **Pickup-First Click & Collect**: Default pickup workflow, express & scheduled slots, packing checklist, bag number, Pickup QR & OTP, payment at store or online, family pickup, rescheduling.
- **Optional Shopkeeper-Controlled Home Delivery**: Instant ON/OFF toggle, delivery fee, free threshold, min order, serviceable pincodes, radius, capacity, delivery staff assignment & OTP; existing accepted orders stay manageable if disabled.
- **Extreme User Friendliness**: Designed for rural/elderly/first-time smartphone users; green/white accessible UI, ≥44–48px touch targets, mobile bottom navigation bar, large text toggle, voice search & spoken status audio, 4 languages (`हिंदी`, `English`, `Hinglish`, `ગુજરાતી`), 1-tap Call/WhatsApp, data-saver mode, and offline cart persistence with pre-checkout live revalidation.
- **Product Photography & Media Pipeline**: Sharp magic-byte verified WebP compression (`800×800` & `320×320` thumbnails) for camera/gallery uploads in `admin-web` & `mobile-shopkeeper`, paired with safe category SVG fallbacks and strict separation between seed catalog samples (`isSampleInventory`) and live shopkeeper inventory.
- **AI & Automation**: Universal invoice/kachha bill scanner, voice purchase entry, auto product categorization, automated pricing engine (markup/margin/MRP limits/price lock/exception queue/rollback), customer AI shopping assistant, private shopkeeper AI business assistant, configurable Auto-Pilot mode.
- **POS, Khata & Accounting**: Physical shop POS billing synced with online stock, offline POS queue, append-only Digital Khata ledger for approved customers, supplier management, P&L, expenses, CSV/PDF exports.
