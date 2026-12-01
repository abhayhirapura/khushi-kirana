import React, { useEffect, useState } from 'react';
import {
  BUSINESS_CONTACT,
  buildStoreMapsUrl,
  formatStoreAddress,
  isStoreAddressConfigured
} from '@khushi/shared';
import AdminAPI from '../api.js';
import { Store, AlertTriangle, CheckCircle2, MapPin, Navigation, Phone, Clock } from 'lucide-react';

export default function StoreSettingsPanel({ settings, aiStatus, adminUser, onRefresh }) {
  const [form, setForm] = useState({
    storeName: 'Khushi Kirana',
    storeNameHi: 'खुशी किराना',
    ownerName: '',
    ownerNameHi: '',
    phone: BUSINESS_CONTACT.phone,
    whatsappNumber: BUSINESS_CONTACT.whatsappNumber,
    customerSupportPhone: BUSINESS_CONTACT.customerSupportPhone,
    street: '',
    villageOrTown: '',
    district: '',
    state: '',
    pincode: '',
    country: 'India',
    landmark: '',
    addressHi: '',
    googleMapsUrl: '',
    openTime: '07:00',
    closeTime: '21:30',
    weeklyHoliday: '',
    expressMinutes: '20',
    pickupInstructions: ''
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [payForm, setPayForm] = useState({
    directUpiEnabled: false,
    merchantUpiId: '',
    merchantPayeeName: 'Khushi Kirana',
    merchantQrImageUrl: '',
    razorpayEnabled: false
  });
  const [payMsg, setPayMsg] = useState('');
  const [paySaving, setPaySaving] = useState(false);

  useEffect(() => {
    if (adminUser?.role === 'owner') {
      AdminAPI.get('/admin/payment-settings')
        .then(({ data }) => {
          if (data?.paymentSettings) {
            setPayForm({
              directUpiEnabled: Boolean(data.paymentSettings.directUpiEnabled),
              merchantUpiId: data.paymentSettings.merchantUpiId || '',
              merchantPayeeName: data.paymentSettings.merchantPayeeName || 'Khushi Kirana',
              merchantQrImageUrl: data.paymentSettings.merchantQrImageUrl || '',
              razorpayEnabled: Boolean(data.paymentSettings.razorpayEnabled)
            });
          }
        })
        .catch(() => {});
    }
  }, [adminUser?.role, settings]);

  const handleSavePaymentSettings = async (e) => {
    e.preventDefault();
    setPaySaving(true);
    setPayMsg('');
    try {
      await AdminAPI.put('/admin/payment-settings', payForm);
      setPayMsg('Owner Payment Settings updated & synced to checkout.');
      onRefresh?.();
    } catch (payErr) {
      setPayMsg(payErr.response?.data?.message || 'Failed to update payment settings');
    } finally {
      setPaySaving(false);
    }
  };

  useEffect(() => {
    if (!settings) return;
    setForm({
      storeName: settings.storeName || 'Khushi Kirana',
      storeNameHi: settings.storeNameHi || 'खुशी किराना',
      ownerName: settings.ownerName || '',
      ownerNameHi: settings.ownerNameHi || '',
      phone: settings.phone || BUSINESS_CONTACT.phone,
      whatsappNumber: settings.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
      customerSupportPhone: settings.customerSupportPhone || settings.phone || BUSINESS_CONTACT.customerSupportPhone,
      street: settings.address?.street || '',
      villageOrTown: settings.address?.villageOrTown || settings.address?.city || '',
      district: settings.address?.district || '',
      state: settings.address?.state || '',
      pincode: settings.address?.pincode || '',
      country: settings.address?.country || 'India',
      landmark: settings.address?.landmark || '',
      addressHi: settings.address?.addressHi || '',
      googleMapsUrl: settings.address?.googleMapsUrl || '',
      openTime: settings.openingHours?.openTime || '07:00',
      closeTime: settings.openingHours?.closeTime || '21:30',
      weeklyHoliday: settings.openingHours?.weeklyHoliday || '',
      expressMinutes: String(settings.pickupConfig?.expressMinutes || 20),
      pickupInstructions: settings.pickupConfig?.instructions || ''
    });
  }, [settings]);

  const currentAddressObj = {
    storeName: form.storeName,
    street: form.street,
    villageOrTown: form.villageOrTown,
    district: form.district,
    state: form.state,
    pincode: form.pincode,
    country: form.country,
    landmark: form.landmark,
    googleMapsUrl: form.googleMapsUrl
  };
  const addressConfigured = isStoreAddressConfigured(currentAddressObj);
  const missingFields = [
    !form.ownerName.trim() && 'Owner Name',
    !form.street.trim() && !form.villageOrTown.trim() && 'Shop Street / Village or Town',
    !form.district.trim() && 'District',
    !form.state.trim() && 'State',
    !form.pincode.trim() && 'PIN Code',
    !form.landmark.trim() && 'Nearby Landmark'
  ].filter(Boolean);

  const mapsPreviewUrl = buildStoreMapsUrl(currentAddressObj);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      await AdminAPI.put('/admin/settings', {
        storeName: form.storeName,
        storeNameHi: form.storeNameHi,
        ownerName: form.ownerName,
        ownerNameHi: form.ownerNameHi,
        phone: form.phone,
        whatsappNumber: form.whatsappNumber,
        customerSupportPhone: form.customerSupportPhone,
        address: {
          street: form.street,
          villageOrTown: form.villageOrTown,
          city: form.villageOrTown || form.district,
          district: form.district,
          state: form.state,
          pincode: form.pincode,
          country: form.country || 'India',
          landmark: form.landmark,
          addressHi: form.addressHi,
          googleMapsUrl: form.googleMapsUrl
        },
        openingHours: {
          openTime: form.openTime,
          closeTime: form.closeTime,
          weeklyHoliday: form.weeklyHoliday
        },
        pickupConfig: {
          ...(settings?.pickupConfig || {}),
          expressMinutes: Math.max(5, Number(form.expressMinutes) || 20),
          instructions: form.pickupInstructions
        }
      });
      setMsg('Store settings saved and synced live to customer website and Android app!');
      await onRefresh?.();
    } catch (error) {
      setErr(error.response?.data?.message || 'Failed to save store settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl border-2 border-emerald-100 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black flex items-center gap-2 text-slate-900">
            <Store className="w-6 h-6 text-emerald-600" /> Store Settings & Contact Details
          </h2>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Any changes saved here automatically sync to the Customer Website and Customer Android App without rebuilding.
          </p>
        </div>
        {settings && (
          <button
            type="button"
            onClick={async () => {
              await AdminAPI.put('/admin/settings', { isTemporarilyPaused: !settings.isTemporarilyPaused });
              onRefresh?.();
            }}
            className={`min-h-[44px] px-4 rounded-xl font-bold text-xs ${
              settings.isTemporarilyPaused ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
            }`}
          >
            {settings.isTemporarilyPaused ? 'Resume Store Orders' : 'Temporarily Pause Store Orders'}
          </button>
        )}
      </div>

      {missingFields.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 space-y-1">
            <div className="font-black text-sm">Action Required: Complete Missing Store Details</div>
            <p className="font-semibold">
              Please configure your real shop details so customers get accurate pickup directions. Missing:{' '}
              <strong>{missingFields.join(', ')}</strong>.
            </p>
          </div>
        </div>
      )}

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold">
          {err}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* Identity & Contact */}
        <div className="p-4 rounded-2xl bg-slate-50 border space-y-3">
          <h3 className="font-black text-sm text-slate-700 flex items-center gap-1.5">
            <Phone className="w-4 h-4 text-emerald-600" /> Store & Contact Information
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <div>
              <label className="block text-xs font-bold mb-1">Shop Name *</label>
              <input
                type="text"
                required
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Owner Name</label>
              <input
                type="text"
                placeholder="Shopkeeper / Owner Name"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">दुकान का नाम (Hindi)</label>
              <input
                type="text"
                placeholder="खुशी किराना"
                value={form.storeNameHi}
                onChange={(e) => setForm({ ...form, storeNameHi: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">मालिक का नाम (Hindi)</label>
              <input
                type="text"
                placeholder="अनिल सिंह (अन्नू हीरापुरा)"
                value={form.ownerNameHi}
                onChange={(e) => setForm({ ...form, ownerNameHi: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Contact Number *</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">WhatsApp Number *</label>
              <input
                type="tel"
                required
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Customer Support Number</label>
              <input
                type="tel"
                value={form.customerSupportPhone}
                onChange={(e) => setForm({ ...form, customerSupportPhone: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white font-bold"
              />
            </div>
          </div>
        </div>

        {/* Shop Address */}
        <div className="p-4 rounded-2xl bg-slate-50 border space-y-3">
          <h3 className="font-black text-sm text-slate-700 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-emerald-600" /> Complete Shop Address & Google Maps
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-bold mb-1">Complete Shop Address (Shop No., Market, Road)</label>
              <input
                type="text"
                placeholder="Enter real shop address"
                value={form.street}
                onChange={(e) => setForm({ ...form, street: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Village or Town</label>
              <input
                type="text"
                placeholder="Village / Town"
                value={form.villageOrTown}
                onChange={(e) => setForm({ ...form, villageOrTown: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">District</label>
              <input
                type="text"
                placeholder="District"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">State</label>
              <input
                type="text"
                placeholder="State"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">PIN Code</label>
              <input
                type="text"
                maxLength={6}
                placeholder="6-digit PIN"
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nearby Landmark</label>
              <input
                type="text"
                placeholder="Near Temple / Stand / Chowk"
                value={form.landmark}
                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Country</label>
              <input
                type="text"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-bold mb-1">पूरा पता (Hindi Address)</label>
              <input
                type="text"
                placeholder="भीकमपुरा रोड, भारतीय स्टेट बैंक के सामने, लहार..."
                value={form.addressHi}
                onChange={(e) => setForm({ ...form, addressHi: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-bold mb-1">Google Maps Location URL</label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  placeholder="https://maps.google.com/?q=..."
                  value={form.googleMapsUrl}
                  onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
                  className="flex-1 min-w-[240px] min-h-[44px] px-3 rounded-xl border bg-white"
                />
                {mapsPreviewUrl && (
                  <a
                    href={mapsPreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <Navigation className="w-4 h-4" /> Test Maps Link
                  </a>
                )}
              </div>
            </div>
          </div>
          {addressConfigured && (
            <div className="text-xs text-emerald-800 font-semibold">
              Preview shown to customers: {formatStoreAddress(currentAddressObj)}
            </div>
          )}
        </div>

        {/* Hours & Pickup Instructions */}
        <div className="p-4 rounded-2xl bg-slate-50 border space-y-3">
          <h3 className="font-black text-sm text-slate-700 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-600" /> Store Timings, Holidays & Pickup Instructions
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <label className="block text-xs font-bold mb-1">Opening Time</label>
              <input
                type="text"
                placeholder="07:00"
                value={form.openTime}
                onChange={(e) => setForm({ ...form, openTime: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Closing Time</label>
              <input
                type="text"
                placeholder="21:30"
                value={form.closeTime}
                onChange={(e) => setForm({ ...form, closeTime: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Weekly Holiday</label>
              <input
                type="text"
                placeholder="e.g. None or Amavasya / Sunday afternoon"
                value={form.weeklyHoliday}
                onChange={(e) => setForm({ ...form, weeklyHoliday: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold mb-1">Store Pickup Instructions</label>
              <textarea
                rows={2}
                placeholder="e.g. Show Pickup OTP / QR at Counter #1 when ready."
                value={form.pickupInstructions}
                onChange={(e) => setForm({ ...form, pickupInstructions: e.target.value })}
                className="w-full p-3 rounded-xl border bg-white"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {aiStatus && (
            <div className="text-xs font-bold text-slate-500">
              Active AI / OCR Engine: <span className="text-emerald-700">{aiStatus.activeEngine}</span> (External AI: {String(aiStatus.externalAiActive)})
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="ml-auto min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow"
          >
            {saving ? 'Saving & Syncing...' : 'Save Store Settings'}
          </button>
        </div>
      </form>

      {/* Owner-Only Direct Merchant UPI & Payment Gateway Settings */}
      <div className="bg-white rounded-3xl border-2 border-amber-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-black text-slate-900">Owner Payment &amp; Direct Merchant UPI Settings</h3>
            <p className="text-xs text-slate-600">
              Only the <strong>Owner</strong> account can configure Merchant UPI ID, QR code, or payment gateway modes.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-black uppercase">
            {adminUser?.role === 'owner' ? 'Owner Authorized' : 'Read-Only (Owner Required)'}
          </span>
        </div>

        {payMsg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">{payMsg}</div>}

        {adminUser?.role === 'owner' ? (
          <form onSubmit={handleSavePaymentSettings} className="space-y-4 text-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={payForm.directUpiEnabled}
                  onChange={(e) => setPayForm({ ...payForm, directUpiEnabled: e.target.checked })}
                  className="w-5 h-5 accent-emerald-600"
                />
                Enable Direct Merchant UPI Checkout (Zero Fee)
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={payForm.razorpayEnabled}
                  onChange={(e) => setPayForm({ ...payForm, razorpayEnabled: e.target.checked })}
                  className="w-5 h-5 accent-emerald-600"
                />
                Enable Razorpay Gateway (Online Cards / Auto-UPI)
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Merchant UPI ID (VPA)</label>
                <input
                  type="text"
                  placeholder="e.g. 9329341756@ybl (Enter actual UPI)"
                  value={payForm.merchantUpiId}
                  onChange={(e) => setPayForm({ ...payForm, merchantUpiId: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Payee Name (Bank Verified)</label>
                <input
                  type="text"
                  placeholder="Khushi Kirana"
                  value={payForm.merchantPayeeName}
                  onChange={(e) => setPayForm({ ...payForm, merchantPayeeName: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Merchant QR Image URL (Optional)</label>
                <input
                  type="text"
                  placeholder="/uploads/... or https://..."
                  value={payForm.merchantQrImageUrl}
                  onChange={(e) => setPayForm({ ...payForm, merchantQrImageUrl: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border"
                />
              </div>
            </div>
            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border">
              <strong>Settlement &amp; Fee Policy:</strong> Direct Merchant UPI sends funds straight to your linked bank at 0% fee, and stays Pending until you confirm UTR in your bank/PhonePe/GPay app. Razorpay charges standard ~2% gateway fees and settles T+2 business days.
            </div>
            <button type="submit" disabled={paySaving} className="min-h-[44px] px-5 rounded-xl bg-slate-900 text-white font-black text-xs">
              {paySaving ? 'Saving...' : 'Save Payment Settings (Owner Only)'}
            </button>
          </form>
        ) : (
          <div className="p-3 rounded-xl bg-slate-50 text-xs font-bold text-slate-600">
            Signed in as <strong>{adminUser?.role}</strong>. Payment ID &amp; Gateway settings are locked to the shop Owner.
          </div>
        )}
      </div>
    </div>
  );
}
