import React, { useState } from 'react';
import { LocateFixed, MapPin, Check } from 'lucide-react';
import { isValidIndianPhone } from '@khushi/shared';

export const EMPTY_ADDRESS_DRAFT = {
  label: 'Home',
  recipientName: '',
  phone: '',
  alternatePhone: '',
  houseNumber: '',
  village: '',
  mohalla: '',
  street: '',
  landmark: '',
  postOffice: '',
  tehsil: '',
  city: '',
  district: '',
  state: '',
  zipCode: '',
  latitude: null,
  longitude: null,
  locationSource: 'manual',
  deliveryInstructions: '',
  isDefault: false
};

const ADDRESS_LABELS = ['Home', 'Work', 'Shop', 'Other'];

const AddressForm = ({
  value,
  onChange,
  onSubmit,
  onCancel,
  submitLabel = 'Save Address',
  strings,
  showFormTag = true,
  submitting = false
}) => {
  const [gpsStatus, setGpsStatus] = useState('');
  const [localError, setLocalError] = useState('');

  const updateField = (key, val) => {
    setLocalError('');
    onChange({ ...value, [key]: val });
  };

  const handleUseGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS is not supported on this device. Please enter location manually.');
      return;
    }
    setGpsStatus('Fetching GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange({
          ...value,
          latitude: lat,
          longitude: lng,
          locationSource: 'gps'
        });
        setGpsStatus(`GPS captured (${lat}, ${lng})`);
      },
      (err) => {
        setGpsStatus(`Location permission denied or unavailable (${err.message}). Manual details work fine.`);
        onChange({ ...value, locationSource: 'manual' });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validateAndSubmit = (e) => {
    e?.preventDefault?.();
    setLocalError('');
    if (!String(value.recipientName || '').trim()) {
      setLocalError('Please enter full name.');
      return;
    }
    if (!isValidIndianPhone(value.phone)) {
      setLocalError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!String(value.village || value.mohalla || value.street || '').trim()) {
      setLocalError('Please enter your Village/Town, Mohalla, or Street.');
      return;
    }
    if (!String(value.district || '').trim() || !String(value.state || '').trim()) {
      setLocalError('Please enter District and State.');
      return;
    }
    if (!/^\d{6}$/.test(String(value.zipCode || '').trim())) {
      setLocalError('Please enter a valid 6-digit PIN code.');
      return;
    }
    onSubmit?.(e);
  };

  const fields = (
    <div className="space-y-3">
      {localError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
          {localError}
        </div>
      )}

      <div>
        <span className="block text-xs font-black uppercase text-slate-500 mb-1.5">Address Type</span>
        <div className="flex flex-wrap gap-2">
          {ADDRESS_LABELS.map((lbl) => (
            <button
              key={lbl}
              type="button"
              onClick={() => updateField('label', lbl)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-black border-2 transition ${
                (value.label || 'Home') === lbl
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 border-emerald-100 text-slate-700'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold mb-1">Full Name *</label>
          <input
            type="text"
            placeholder="पूरा नाम / Full Name"
            value={value.recipientName || ''}
            onChange={(e) => updateField('recipientName', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Mobile Number *</label>
          <input
            type="tel"
            placeholder="10-digit mobile number"
            value={value.phone || ''}
            onChange={(e) => updateField('phone', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Alternate Mobile (Optional)</label>
          <input
            type="tel"
            placeholder="Optional 2nd number"
            value={value.alternatePhone || ''}
            onChange={(e) => updateField('alternatePhone', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">House / Makan No. (Optional for village)</label>
          <input
            type="text"
            placeholder="Optional house number"
            value={value.houseNumber || ''}
            onChange={(e) => updateField('houseNumber', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Village / Town *</label>
          <input
            type="text"
            placeholder="गांव / कस्बा (Village or Town)"
            value={value.village || ''}
            onChange={(e) => updateField('village', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Mohalla / Colony / Ward</label>
          <input
            type="text"
            placeholder="मोहल्ला / कॉलोनी / वार्ड"
            value={value.mohalla || ''}
            onChange={(e) => updateField('mohalla', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Street / Lane (Optional)</label>
          <input
            type="text"
            placeholder="गली / मार्ग (optional for villages)"
            value={value.street || ''}
            onChange={(e) => updateField('street', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Nearby Landmark</label>
          <input
            type="text"
            placeholder="पास की पहचान (मंदिर, स्कूल, चौराहा)"
            value={value.landmark || ''}
            onChange={(e) => updateField('landmark', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Post Office (डाकघर)</label>
          <input
            type="text"
            placeholder="Post Office"
            value={value.postOffice || ''}
            onChange={(e) => updateField('postOffice', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Tehsil / Block (तहसील)</label>
          <input
            type="text"
            placeholder="Tehsil / Taluka"
            value={value.tehsil || ''}
            onChange={(e) => updateField('tehsil', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">District (जिला) *</label>
          <input
            type="text"
            placeholder="District"
            value={value.district || ''}
            onChange={(e) => updateField('district', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">State (राज्य) *</label>
          <input
            type="text"
            placeholder="State"
            value={value.state || ''}
            onChange={(e) => updateField('state', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">6-Digit PIN Code *</label>
          <input
            type="text"
            maxLength={6}
            placeholder="e.g. 462001"
            value={value.zipCode || ''}
            onChange={(e) => updateField('zipCode', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm font-bold"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Delivery Instructions (Optional)</label>
          <input
            type="text"
            placeholder="Call before arrival / leave at gate"
            value={value.deliveryInstructions || ''}
            onChange={(e) => updateField('deliveryInstructions', e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-950 text-sm"
          />
        </div>
      </div>

      {/* Location Capture */}
      <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-slate-800 border border-emerald-200 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
            <MapPin className="w-4 h-4 text-emerald-600" />
            <span>
              {value.latitude != null && value.longitude != null
                ? `Location (${value.locationSource === 'gps' ? 'GPS' : 'Manual'}): ${value.latitude}, ${value.longitude}`
                : 'Location Mode: Manual address (or capture GPS with permission)'}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleUseGps}
              className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <LocateFixed className="w-3.5 h-3.5" /> {strings?.useCurrentLocation || 'Use Current GPS Location'}
            </button>
            {value.latitude != null && (
              <button
                type="button"
                onClick={() => onChange({ ...value, latitude: null, longitude: null, locationSource: 'manual' })}
                className="min-h-[38px] px-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs"
              >
                Manual Only
              </button>
            )}
          </div>
        </div>
        {gpsStatus && <p className="text-[11px] font-semibold text-emerald-800">{gpsStatus}</p>}
      </div>

      {showFormTag && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(value.isDefault)}
              onChange={(e) => updateField('isDefault', e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            Set as Default Delivery Address
          </label>
          <div className="flex gap-2 ml-auto">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" /> {submitting ? 'Saving...' : submitLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (!showFormTag) return fields;
  return <form onSubmit={validateAndSubmit}>{fields}</form>;
};

export default AddressForm;
