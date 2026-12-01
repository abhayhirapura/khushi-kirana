import React from 'react';
import { Phone, MapPin, ShieldCheck, MessageCircle, Smartphone } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';

const Footer = () => {
  const { storeConfig, strings } = useStore();
  const apkUrl = storeConfig?.apkDownloadUrl;

  return (
    <footer className="bg-emerald-950 text-emerald-100 border-t-4 border-emerald-600 mt-16">
      <div className="max-w-7xl mx-auto px-4 py-10 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h3 className="text-2xl font-black text-white">{strings.brandName}</h3>
          <p className="mt-2 text-sm font-bold text-emerald-300">{strings.tagline}</p>
          <p className="mt-2 text-xs text-emerald-200/80">
            100% pure kirana grains, pulses, cooking oils, spices, packaged snacks, pooja and household essentials.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 text-xs font-bold bg-emerald-900/70 px-3 py-2 rounded-xl">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Transparent Prices • Zero Waiting at Shop</span>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-black uppercase tracking-wider text-white mb-3">Store Pickup & Support</h4>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
              <span>{storeConfig?.address?.street || 'Heerapura Main Market'}, {storeConfig?.address?.city || 'Jaipur'} ({storeConfig?.address?.pincode || '302021'})</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400" />
              <a href={`tel:${(storeConfig?.phone || '+919876543210').replace(/\s+/g, '')}`} className="font-bold hover:underline">
                {storeConfig?.phone || '+91 98765 43210'}
              </a>
            </li>
            <li>
              <a
                href={`https://wa.me/${(storeConfig?.whatsappNumber || '919876543210').replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp Shopkeeper
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-black uppercase tracking-wider text-white mb-3">Mobile App</h4>
          {apkUrl ? (
            <a
              href={apkUrl}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white text-emerald-900 font-black text-sm min-h-[48px]"
            >
              <Smartphone className="w-5 h-5" /> Download Android App
            </a>
          ) : (
            <p className="text-xs text-emerald-200/80 leading-relaxed">
              Android & iOS Expo mobile apps are built in this repository (`mobile-customer/`). Configure `APK_DOWNLOAD_URL` once your signed APK build is hosted.
            </p>
          )}
          <p className="mt-4 text-xs text-emerald-300/80">
            Owned & Operated by {storeConfig?.ownerName || 'Annu Rajawat Heerapura'}
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
