import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, MapPin, ShieldCheck, MessageCircle, Smartphone, Navigation, Clock } from 'lucide-react';
import {
  BUSINESS_CONTACT,
  buildTelUrl,
  buildWhatsAppUrl,
  buildStoreMapsUrl,
  formatStoreAddress,
  isStoreAddressConfigured
} from '@khushi/shared';
import { useStore } from '../context/StoreContext.jsx';

const Footer = () => {
  const { storeConfig, strings, lang } = useStore();
  const apkUrl = storeConfig?.apkDownloadUrl;
  const displayPhone = storeConfig?.phone || BUSINESS_CONTACT.phone;
  const supportPhone = storeConfig?.customerSupportPhone || displayPhone;
  const addressConfigured = Boolean(storeConfig?.addressConfigured ?? isStoreAddressConfigured(storeConfig?.address));
  const formattedAddress = addressConfigured
    ? (lang === 'hi' && storeConfig?.address?.addressHi ? storeConfig.address.addressHi : formatStoreAddress(storeConfig?.address))
    : strings.addressNotConfiguredNotice;
  const displayStoreName = lang === 'hi' && storeConfig?.storeNameHi ? storeConfig.storeNameHi : (storeConfig?.storeName || strings.brandName);
  const displayOwnerName = lang === 'hi' && storeConfig?.ownerNameHi ? storeConfig.ownerNameHi : storeConfig?.ownerName;
  const mapsUrl = storeConfig?.mapsUrl || buildStoreMapsUrl({ ...(storeConfig?.address || {}), storeName: storeConfig?.storeName });
  const whatsappUrl = buildWhatsAppUrl(
    storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
    `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, mujhe kirana order aur store ki jaankari chahiye.`
  );

  return (
    <footer className="bg-emerald-950 text-emerald-100 border-t-4 border-emerald-600 mt-16">
      <div className="max-w-7xl mx-auto px-4 py-10 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h3 className="text-2xl font-black text-white">{displayStoreName}</h3>
          <p className="mt-2 text-sm font-bold text-emerald-300">{strings.tagline}</p>
          {displayOwnerName && (
            <p className="mt-1 text-xs font-bold text-emerald-200">{lang === 'hi' ? 'मालिक' : 'Owner'}: {displayOwnerName}</p>
          )}
          <p className="mt-2 text-xs text-emerald-200/80">
            100% pure kirana grains, pulses, cooking oils, spices, packaged snacks, pooja and household essentials.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 text-xs font-bold bg-emerald-900/70 px-3 py-2 rounded-xl">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Transparent Prices • Zero Waiting at Shop</span>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-black uppercase tracking-wider text-white mb-3">{strings.shopAddress} & Support</h4>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
              <span>{formattedAddress}</span>
            </li>
            <li className="flex items-center gap-2 text-xs text-emerald-200">
              <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {storeConfig?.openingHours?.openTime || '07:00'} – {storeConfig?.openingHours?.closeTime || '21:30'}
                {storeConfig?.openingHours?.weeklyHoliday ? ` • Weekly Off: ${storeConfig.openingHours.weeklyHoliday}` : ''}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400" />
              <a href={buildTelUrl(supportPhone)} className="font-bold hover:underline">
                {displayPhone}
              </a>
            </li>
            <li className="flex flex-wrap gap-2 pt-1">
              <a
                href={buildTelUrl(supportPhone)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-xs min-h-[44px]"
              >
                <Phone className="w-4 h-4" /> {strings.callShopkeeper}
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" /> {strings.chatOnWhatsapp}
              </a>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs min-h-[44px]"
                >
                  <Navigation className="w-4 h-4" /> {strings.getDirections}
                </a>
              )}
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-black uppercase tracking-wider text-white mb-3">Mobile App</h4>
          {apkUrl ? (
            <div className="space-y-2">
              <a
                href={apkUrl}
                download="khushi-kirana-customer.apk"
                type="application/vnd.android.package-archive"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white text-emerald-900 font-black text-sm min-h-[48px] hover:bg-emerald-50"
              >
                <Smartphone className="w-5 h-5" /> Download Android App (.apk)
              </a>
            </div>
          ) : (
            <p className="text-xs text-emerald-200/80 leading-relaxed">
              Android & iOS Expo mobile apps are built in this repository (`mobile-customer/`). Configure `APK_DOWNLOAD_URL` once your signed APK build is hosted.
            </p>
          )}
          <p className="mt-4 text-xs text-emerald-300/80">
            {displayOwnerName ? `Owned & Operated by ${displayOwnerName}` : displayStoreName}
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold text-emerald-200">
            <Link to="/privacy" className="hover:underline">Privacy Policy</Link>
            <span>•</span>
            <Link to="/terms" className="hover:underline">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
