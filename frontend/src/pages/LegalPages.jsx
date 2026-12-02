import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, ArrowLeft } from 'lucide-react';
import { BUSINESS_CONTACT } from '@khushi/shared';
import { useStore } from '../context/StoreContext.jsx';

export function PrivacyPolicyPage() {
  const { storeConfig } = useStore();
  const storeName = storeConfig?.storeName || 'Khushi Kirana';
  const supportPhone = storeConfig?.customerSupportPhone || storeConfig?.phone || BUSINESS_CONTACT.phone;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-5">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to {storeName}
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">Privacy Policy</h1>
            <p className="text-xs font-bold text-slate-500">Effective Date: December 2, 2026 • {storeName}</p>
          </div>
        </div>

        <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h2 className="text-base font-black text-slate-900 dark:text-white">1. Information We Collect</h2>
          <p>
            When you create an account, sign in with Google, or place a grocery pickup/delivery order with {storeName},
            we collect only basic profile and fulfillment details: your name, email address, optional mobile number,
            delivery addresses, and order history. If you sign in with Google, we request only basic non-sensitive OpenID
            profile scopes (<code>openid</code>, <code>email</code>, <code>profile</code>) to verify your identity.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h2 className="text-base font-black text-slate-900 dark:text-white">2. How We Use Your Information</h2>
          <p>
            Your information is used strictly to verify customer accounts, prevent fraudulent or duplicate orders, pack and
            hand over your kirana items, issue pickup OTPs and digital receipts, and manage customer-approved Khata records.
            We never sell, rent, or share customer data with third-party advertisers.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h2 className="text-base font-black text-slate-900 dark:text-white">3. Data Security &amp; Your Controls</h2>
          <p>
            All API traffic runs over HTTPS. Authentication codes and passwords are cryptographically hashed, and abusive
            or bot traffic is filtered with Cloudflare Turnstile and server-side rate limits. Signed-in customers can export
            or deactivate their account data from the Profile section or contact store support at{' '}
            <span className="font-bold">{supportPhone}</span> or{' '}
            <a href="mailto:chhotuhirapura@gmail.com" className="text-emerald-700 underline font-bold">
              chhotuhirapura@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsOfServicePage() {
  const { storeConfig } = useStore();
  const storeName = storeConfig?.storeName || 'Khushi Kirana';
  const supportPhone = storeConfig?.customerSupportPhone || storeConfig?.phone || BUSINESS_CONTACT.phone;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-5">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to {storeName}
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">Terms of Service</h1>
            <p className="text-xs font-bold text-slate-500">Effective Date: December 2, 2026 • {storeName}</p>
          </div>
        </div>

        <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h2 className="text-base font-black text-slate-900 dark:text-white">1. Verified Customer Accounts &amp; Orders</h2>
          <p>
            To protect store inventory and genuine neighbourhood shoppers, placing orders requires a verified customer
            account (verified Email or Google Sign-In). Guest checkout is disabled, and first-time or unverified-mobile
            orders may require shopkeeper confirmation prior to packing.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h2 className="text-base font-black text-slate-900 dark:text-white">2. Pricing, Availability &amp; Handover</h2>
          <p>
            Prices and pack sizes are displayed transparently at checkout. If an item runs out of stock before packing,
            the shopkeeper may propose a partial-fulfilment adjustment for your approval. Unpaid pickup orders that expire
            or remain unconfirmed are automatically cancelled so inventory returns to stock.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h2 className="text-base font-black text-slate-900 dark:text-white">3. Store Contact</h2>
          <p>
            Operated by {storeConfig?.ownerName || 'Anil Singh (Annu Heerapura)'} • Bhikampura Road, Opposite SBI Bank,
            Lahar, District Bhind, Madhya Pradesh – 477445. Support phone: <span className="font-bold">{supportPhone}</span>{' '}
            • Email:{' '}
            <a href="mailto:chhotuhirapura@gmail.com" className="text-emerald-700 underline font-bold">
              chhotuhirapura@gmail.com
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}
