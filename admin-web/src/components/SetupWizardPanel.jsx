import React, { useEffect, useState } from 'react';
import { BUSINESS_CONTACT } from '@khushi/shared';
import AdminAPI from '../api.js';
import {
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Save,
  Sparkles,
  Store,
  Truck,
  Receipt,
  PackageCheck,
  Users
} from 'lucide-react';

const WIZARD_STEPS = [
  { id: 'store_contact', title: '1. Store & Contact', icon: Store },
  { id: 'address_timings', title: '2. Address & Timings', icon: Store },
  { id: 'delivery_setup', title: '3. Pickup & Delivery', icon: Truck },
  { id: 'gst_payments', title: '4. GST, Payments & Invoices', icon: Receipt },
  { id: 'pricing_inventory', title: '5. Pricing, Staff & Live Catalog', icon: PackageCheck }
];

export default function SetupWizardPanel({ settings, adminUser, onRefresh }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [readiness, setReadiness] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [upiForm, setUpiForm] = useState({
    directUpiEnabled: false,
    merchantUpiId: '',
    merchantPayeeName: 'Khushi Kirana',
    razorpayEnabled: false
  });

  const [form, setForm] = useState({
    storeName: 'Khushi Kirana',
    ownerName: '',
    phone: BUSINESS_CONTACT.phone,
    whatsappNumber: BUSINESS_CONTACT.whatsappNumber,
    customerSupportPhone: BUSINESS_CONTACT.customerSupportPhone,
    street: '',
    villageOrTown: '',
    district: '',
    state: '',
    pincode: '',
    landmark: '',
    googleMapsUrl: '',
    openTime: '07:00',
    closeTime: '21:30',
    weeklyHoliday: '',
    expressMinutes: '20',
    pickupInstructions: '',
    deliveryEnabled: false,
    deliveryFeeRupees: '30',
    freeAboveRupees: '500',
    minOrderRupees: '100',
    radiusKm: '5',
    serviceablePincodes: '',
    gstin: '',
    invoiceHeaderNote: '',
    receiptFooterNote: 'Thank you for shopping at Khushi Kirana!',
    acceptCashAtStore: true,
    acceptUpiAtStore: true,
    acceptOnlineRazorpay: true,
    acceptKhata: true,
    defaultMarkupPercent: '12',
    createRuleNow: false,
    staffName: '',
    staffPhone: '',
    staffRole: 'staff',
    staffPassword: ''
  });

  const loadReadiness = async () => {
    try {
      const { data } = await AdminAPI.get('/admin/business-readiness');
      setReadiness(data);
    } catch {}
  };

  useEffect(() => {
    loadReadiness();
    if (adminUser?.role === 'owner') {
      AdminAPI.get('/admin/payment-settings')
        .then(({ data }) => {
          if (data?.paymentSettings) {
            setUpiForm({
              directUpiEnabled: Boolean(data.paymentSettings.directUpiEnabled),
              merchantUpiId: data.paymentSettings.merchantUpiId || '',
              merchantPayeeName: data.paymentSettings.merchantPayeeName || 'Khushi Kirana',
              razorpayEnabled: Boolean(data.paymentSettings.razorpayEnabled)
            });
          }
        })
        .catch(() => {});
    }
  }, [adminUser?.role]);

  useEffect(() => {
    if (!settings) return;
    setForm((prev) => ({
      ...prev,
      storeName: settings.storeName || prev.storeName,
      ownerName: settings.ownerName || '',
      phone: settings.phone || BUSINESS_CONTACT.phone,
      whatsappNumber: settings.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
      customerSupportPhone: settings.customerSupportPhone || settings.phone || BUSINESS_CONTACT.customerSupportPhone,
      street: settings.address?.street || '',
      villageOrTown: settings.address?.villageOrTown || '',
      district: settings.address?.district || '',
      state: settings.address?.state || '',
      pincode: settings.address?.pincode || '',
      landmark: settings.address?.landmark || '',
      googleMapsUrl: settings.address?.googleMapsUrl || '',
      openTime: settings.openingHours?.openTime || '07:00',
      closeTime: settings.openingHours?.closeTime || '21:30',
      weeklyHoliday: settings.openingHours?.weeklyHoliday || '',
      expressMinutes: String(settings.pickupConfig?.expressMinutes || 20),
      pickupInstructions: settings.pickupConfig?.instructions || '',
      deliveryEnabled: Boolean(settings.deliveryConfig?.enabled),
      deliveryFeeRupees: String(Math.round((settings.deliveryConfig?.feePaise || 3000) / 100)),
      freeAboveRupees: String(Math.round((settings.deliveryConfig?.freeAbovePaise || 50000) / 100)),
      minOrderRupees: String(Math.round((settings.deliveryConfig?.minOrderPaise || 10000) / 100)),
      radiusKm: String(settings.deliveryConfig?.radiusKm || 5),
      serviceablePincodes: (settings.deliveryConfig?.serviceablePincodes || []).join(', '),
      gstin: settings.gstin || '',
      invoiceHeaderNote: settings.setupWizard?.invoiceHeaderNote || '',
      receiptFooterNote: settings.setupWizard?.receiptFooterNote || 'Thank you for shopping at Khushi Kirana!',
      acceptCashAtStore: settings.setupWizard?.acceptCashAtStore !== false,
      acceptUpiAtStore: settings.setupWizard?.acceptUpiAtStore !== false,
      acceptOnlineRazorpay: settings.setupWizard?.acceptOnlineRazorpay !== false,
      acceptKhata: settings.setupWizard?.acceptKhata !== false
    }));
  }, [settings]);

  const saveWizardProgress = async (markCompleted = false) => {
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const completedSet = new Set(settings?.setupWizard?.completedSteps || []);
      completedSet.add(WIZARD_STEPS[stepIdx].id);

      await AdminAPI.put('/admin/settings', {
        storeName: form.storeName,
        ownerName: form.ownerName,
        phone: form.phone,
        whatsappNumber: form.whatsappNumber,
        customerSupportPhone: form.customerSupportPhone,
        gstin: form.gstin,
        address: {
          street: form.street,
          villageOrTown: form.villageOrTown,
          city: form.villageOrTown || form.district,
          district: form.district,
          state: form.state,
          pincode: form.pincode,
          landmark: form.landmark,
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
        },
        deliveryConfig: {
          ...(settings?.deliveryConfig || {}),
          enabled: Boolean(form.deliveryEnabled),
          feePaise: Math.max(0, Math.round(Number(form.deliveryFeeRupees || 0) * 100)),
          freeAbovePaise: Math.max(0, Math.round(Number(form.freeAboveRupees || 0) * 100)),
          minOrderPaise: Math.max(0, Math.round(Number(form.minOrderRupees || 0) * 100)),
          radiusKm: Math.max(1, Number(form.radiusKm) || 5),
          serviceablePincodes: form.serviceablePincodes
            .split(/[,\s]+/)
            .map((p) => p.trim())
            .filter((p) => /^\d{6}$/.test(p))
        },
        setupWizard: {
          completedSteps: Array.from(completedSet),
          isCompleted: markCompleted || Boolean(settings?.setupWizard?.isCompleted),
          lastSavedAt: new Date().toISOString(),
          invoiceHeaderNote: form.invoiceHeaderNote,
          receiptFooterNote: form.receiptFooterNote,
          acceptCashAtStore: form.acceptCashAtStore,
          acceptUpiAtStore: form.acceptUpiAtStore,
          acceptOnlineRazorpay: form.acceptOnlineRazorpay,
          acceptKhata: form.acceptKhata
        }
      });

      if (adminUser?.role === 'owner' && WIZARD_STEPS[stepIdx].id === 'gst_payments') {
        await AdminAPI.put('/admin/payment-settings', {
          directUpiEnabled: upiForm.directUpiEnabled,
          merchantUpiId: upiForm.merchantUpiId,
          merchantPayeeName: upiForm.merchantPayeeName,
          razorpayEnabled: Boolean(form.acceptOnlineRazorpay && upiForm.razorpayEnabled)
        });
      }

      if (form.createRuleNow && Number(form.defaultMarkupPercent) > 0) {
        await AdminAPI.post('/admin/pricing/rules', {
          name: `Default Global ${form.defaultMarkupPercent}% Markup`,
          scope: 'global',
          mode: 'markup_percent',
          value: Number(form.defaultMarkupPercent),
          roundingRule: 'nearest_rupee'
        });
      }

      if (form.staffName.trim() && form.staffPhone.trim().length >= 10 && form.staffPassword.trim().length >= 6) {
        await AdminAPI.post('/admin/staff', {
          name: form.staffName.trim(),
          phone: form.staffPhone.trim(),
          password: form.staffPassword.trim(),
          role: form.staffRole
        });
        setForm((prev) => ({ ...prev, staffName: '', staffPhone: '', staffPassword: '' }));
      }

      setMsg(markCompleted ? 'Business setup saved and marked complete!' : 'Setup progress saved — you can resume anytime.');
      await onRefresh?.();
      await loadReadiness();
    } catch (error) {
      setErr(error.response?.data?.message || 'Could not save setup step');
    } finally {
      setSaving(false);
    }
  };

  const handleTransitionCatalog = async (inventoryMode, archiveUnverifiedDemo = false) => {
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const { data } = await AdminAPI.post('/admin/catalog/transition-live', {
        inventoryMode,
        archiveUnverifiedDemo
      });
      setMsg(
        inventoryMode === 'verified_live'
          ? `Storefront switched to Verified Real Inventory Only (${data.archivedDemoCount || 0} unverified sample items archived).`
          : 'Storefront switched to Sample Preview Catalog.'
      );
      await onRefresh?.();
      await loadReadiness();
    } catch (error) {
      setErr(error.response?.data?.message || 'Catalog mode switch failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Business Readiness Checklist */}
      {readiness && (
        <div className="bg-white p-5 rounded-3xl border-2 border-emerald-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                Business Setup & Readiness Checklist ({readiness.readinessScore}%)
              </h2>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                {readiness.completedCount}/{readiness.totalCount} areas configured • Storefront Inventory Mode:{' '}
                <strong className="text-emerald-700">{readiness.inventoryMode}</strong>
              </p>
            </div>
            <div className="w-40 h-3 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-600 transition-all" style={{ width: `${readiness.readinessScore}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(readiness.checklist || []).map((item) => (
              <div
                key={item.key}
                className={`p-3 rounded-2xl border flex items-start gap-2.5 text-xs ${
                  item.configured ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/80 border-amber-200'
                }`}
              >
                {item.configured ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-black text-slate-900">{item.label}</div>
                  {item.note && <div className="text-slate-600 font-semibold mt-0.5">{item.note}</div>}
                  {item.missing?.length > 0 && (
                    <div className="text-amber-900 font-bold mt-0.5">Missing: {item.missing.join(', ')}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guided Step-by-Step Setup Wizard */}
      <div className="bg-white p-6 rounded-3xl border-2 border-emerald-100 space-y-5">
        <div className="flex flex-wrap gap-2">
          {WIZARD_STEPS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black border-2 transition ${
                stepIdx === idx
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-300'
              }`}
            >
              {st.title}
            </button>
          ))}
        </div>

        {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold">{msg}</div>}
        {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold">{err}</div>}

        {stepIdx === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-bold mb-1">Shop Name *</label>
              <input type="text" value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Owner Full Name *</label>
              <input type="text" placeholder="Enter real owner name" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Business Mobile Number *</label>
              <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border font-bold" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">WhatsApp Business Number *</label>
              <input type="tel" value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border font-bold" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Customer Support Number</label>
              <input type="tel" value={form.customerSupportPhone} onChange={(e) => setForm({ ...form, customerSupportPhone: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
          </div>
        )}

        {stepIdx === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-bold mb-1">Complete Shop Address (Never invented; enter actual shop location)</label>
              <input type="text" placeholder="Shop No., Bazaar / Road" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Village or Town</label>
              <input type="text" value={form.villageOrTown} onChange={(e) => setForm({ ...form, villageOrTown: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">District</label>
              <input type="text" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">State</label>
              <input type="text" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">PIN Code</label>
              <input type="text" maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nearby Landmark</label>
              <input type="text" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Google Maps Location URL</label>
              <input type="url" placeholder="https://maps.google.com/?q=..." value={form.googleMapsUrl} onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Opening Time</label>
              <input type="text" value={form.openTime} onChange={(e) => setForm({ ...form, openTime: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Closing Time</label>
              <input type="text" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Weekly Holiday</label>
              <input type="text" placeholder="e.g. None / Tuesday Afternoon" value={form.weeklyHoliday} onChange={(e) => setForm({ ...form, weeklyHoliday: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
            </div>
          </div>
        )}

        {stepIdx === 2 && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Pickup Preparation Time (Minutes)</label>
                <input type="number" min={5} value={form.expressMinutes} onChange={(e) => setForm({ ...form, expressMinutes: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Pickup Counter Instructions</label>
                <input type="text" value={form.pickupInstructions} onChange={(e) => setForm({ ...form, pickupInstructions: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
              </div>
            </div>

            <label className="flex items-center gap-2 font-black text-slate-900 p-3 rounded-xl bg-slate-50 border cursor-pointer">
              <input type="checkbox" checked={form.deliveryEnabled} onChange={(e) => setForm({ ...form, deliveryEnabled: e.target.checked })} className="w-4 h-4 accent-emerald-600" />
              Enable Optional Home Delivery (keep OFF for Store Pickup Only)
            </label>

            {form.deliveryEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Delivery Fee (₹)</label>
                  <input type="number" value={form.deliveryFeeRupees} onChange={(e) => setForm({ ...form, deliveryFeeRupees: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Free Delivery Above (₹)</label>
                  <input type="number" value={form.freeAboveRupees} onChange={(e) => setForm({ ...form, freeAboveRupees: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Minimum Order (₹)</label>
                  <input type="number" value={form.minOrderRupees} onChange={(e) => setForm({ ...form, minOrderRupees: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Delivery Radius (km)</label>
                  <input type="number" value={form.radiusKm} onChange={(e) => setForm({ ...form, radiusKm: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-bold mb-1">Serviceable 6-Digit PIN Codes (comma-separated, leave blank to allow any)</label>
                  <input type="text" placeholder="e.g. 463106, 463107" value={form.serviceablePincodes} onChange={(e) => setForm({ ...form, serviceablePincodes: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
                </div>
              </div>
            )}
          </div>
        )}

        {stepIdx === 3 && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">GSTIN (Optional — only if GST registered)</label>
                <input type="text" placeholder="15-digit GSTIN (optional)" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} className="w-full min-h-[44px] px-3 rounded-xl border uppercase" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Invoice Header Note</label>
                <input type="text" placeholder="e.g. Shuddh Kirana & Grains" value={form.invoiceHeaderNote} onChange={(e) => setForm({ ...form, invoiceHeaderNote: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Receipt Footer Message</label>
                <input type="text" value={form.receiptFooterNote} onChange={(e) => setForm({ ...form, receiptFooterNote: e.target.value })} className="w-full min-h-[44px] px-3 rounded-xl border" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { key: 'acceptCashAtStore', label: 'Accept Cash at Shop Pickup Counter (Preferred)' },
                { key: 'acceptUpiAtStore', label: 'Accept Direct Counter UPI Scan at Shop (Zero Fee)' },
                { key: 'acceptOnlineRazorpay', label: 'Enable Optional Razorpay Gateway (~2% fee, requires KYC)' },
                { key: 'acceptKhata', label: 'Enable Digital Khata for Approved Regulars' }
              ].map((opt) => (
                <label key={opt.key} className="flex items-center gap-2 p-3 rounded-xl border bg-slate-50 font-bold text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form[opt.key])}
                    onChange={(e) => setForm({ ...form, [opt.key]: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  {opt.label}
                </label>
              ))}
            </div>

            {adminUser?.role === 'owner' ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
                <div className="font-black text-amber-950 text-xs uppercase">Owner-Only Direct Merchant UPI Setup (0% Fee)</div>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={upiForm.directUpiEnabled}
                    onChange={(e) => setUpiForm({ ...upiForm, directUpiEnabled: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  Enable Customer Checkout via Direct Merchant UPI App Link (Pending Bank Check)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Merchant UPI ID (VPA) — Enter Owner Bank UPI</label>
                    <input
                      type="text"
                      placeholder="e.g. yourmerchant@ybl"
                      value={upiForm.merchantUpiId}
                      onChange={(e) => setUpiForm({ ...upiForm, merchantUpiId: e.target.value })}
                      className="w-full min-h-[40px] px-3 rounded-xl border bg-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Bank Verified Payee Name</label>
                    <input
                      type="text"
                      placeholder="Khushi Kirana"
                      value={upiForm.merchantPayeeName}
                      onChange={(e) => setUpiForm({ ...upiForm, merchantPayeeName: e.target.value })}
                      className="w-full min-h-[40px] px-3 rounded-xl border bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-100 text-xs font-bold text-slate-600">
                Merchant UPI settings in Setup Wizard can only be modified by the Owner account.
              </div>
            )}
          </div>
        )}

        {stepIdx === 4 && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-slate-50 border space-y-2.5">
              <div className="font-black text-slate-800">Default Automated Pricing Rule</div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-bold">
                  <input type="checkbox" checked={form.createRuleNow} onChange={(e) => setForm({ ...form, createRuleNow: e.target.checked })} />
                  Create Global Markup Rule:
                </label>
                <input type="number" min={1} max={50} value={form.defaultMarkupPercent} onChange={(e) => setForm({ ...form, defaultMarkupPercent: e.target.value })} className="w-20 min-h-[38px] px-2.5 rounded-lg border font-bold" />
                <span className="text-xs font-bold text-slate-600">% above purchase cost (capped by MRP)</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border space-y-2.5">
              <div className="font-black text-slate-800 flex items-center gap-1.5"><Users className="w-4 h-4 text-emerald-600" /> Add Optional Shop Staff / Packer / Cashier</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input type="text" placeholder="Staff Name" value={form.staffName} onChange={(e) => setForm({ ...form, staffName: e.target.value })} className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <input type="tel" placeholder="10-Digit Mobile" value={form.staffPhone} onChange={(e) => setForm({ ...form, staffPhone: e.target.value })} className="min-h-[40px] px-3 rounded-xl border bg-white" />
                <select value={form.staffRole} onChange={(e) => setForm({ ...form, staffRole: e.target.value })} className="min-h-[40px] px-3 rounded-xl border bg-white font-bold">
                  <option value="staff">Packer / Helper</option>
                  <option value="cashier">POS Cashier</option>
                  <option value="manager">Store Manager</option>
                </select>
                <input type="password" placeholder="Staff Password (6+)" value={form.staffPassword} onChange={(e) => setForm({ ...form, staffPassword: e.target.value })} className="min-h-[40px] px-3 rounded-xl border bg-white" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 space-y-2.5">
              <div className="font-black text-emerald-950">Sample Demo Catalog vs Verified Real Shop Inventory</div>
              <p className="text-xs font-semibold text-emerald-900">
                Current Mode: <strong>{readiness?.inventoryMode || settings?.inventoryMode || 'demo_preview'}</strong> • Never publish demo sample inventory as live shop stock once ready to open.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleTransitionCatalog('verified_live', true)}
                  className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white font-black text-xs"
                >
                  Publish Only Verified Real Items (Archive Unverified Demo)
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleTransitionCatalog('demo_preview', false)}
                  className="min-h-[42px] px-4 rounded-xl border border-emerald-700 text-emerald-800 bg-white font-bold text-xs"
                >
                  Keep Demo Preview Active
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
              className="min-h-[44px] px-4 rounded-xl border font-bold text-xs flex items-center gap-1 disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              type="button"
              onClick={() => saveWizardProgress(false)}
              disabled={saving}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> Save & Resume Later
            </button>
          </div>

          {stepIdx < WIZARD_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={async () => {
                await saveWizardProgress(false);
                setStepIdx((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
              }}
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center gap-1.5"
            >
              Save & Next <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => saveWizardProgress(true)}
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" /> Complete Setup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
