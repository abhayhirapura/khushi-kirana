import React, { useState, useEffect } from 'react';
import AdminAPI from '../api.js';
import { Receipt, WifiOff, RefreshCw, Printer, Trash2 } from 'lucide-react';
import { formatStoreAddress } from '@khushi/shared';

const OFFLINE_POS_KEY = 'kk_offline_pos_queue';

export default function PosPanel({ products, settings, adminUser, onSaleCompleted }) {
  const [search, setSearch] = useState('');
  const [billItems, setBillItems] = useState([]);
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [splitKhata, setSplitKhata] = useState('');
  const [discountRupees, setDiscountRupees] = useState(0);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [offlineQueue, setOfflineQueue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(OFFLINE_POS_KEY) || '[]'); } catch { return []; }
  });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    localStorage.setItem(OFFLINE_POS_KEY, JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  const filteredProducts = products
    .filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode === search)
    .slice(0, 12);

  const addItemToBill = (prod, variant = null, customBaseQty = null) => {
    const chosen = variant || prod.variants?.[0];
    const unitPaise = customBaseQty
      ? Math.round((prod.sellingPricePaise / Math.max(1, prod.costReferenceBaseQty || 1000)) * customBaseQty)
      : (chosen ? chosen.sellingPricePaise : prod.sellingPricePaise);

    setBillItems((prev) => [
      ...prev,
      {
        productId: prod._id,
        name: prod.name,
        variantId: chosen?._id,
        variantLabel: customBaseQty ? `${customBaseQty} ${prod.baseUnit}` : (chosen?.label || 'Standard'),
        customBaseQty,
        unitPricePaise: unitPaise,
        quantity: 1
      }
    ]);
  };

  const subtotalPaise = billItems.reduce((s, it) => s + it.unitPricePaise * it.quantity, 0);
  const totalPaise = Math.max(0, subtotalPaise - Math.round((Number(discountRupees) || 0) * 100));

  const handleCheckoutPos = async () => {
    if (!billItems.length) return;
    setMsg('');
    const splitPayments = paymentMethod === 'split'
      ? [
          { method: 'cash', amountPaise: Math.round((Number(splitCash) || 0) * 100) },
          { method: 'upi', amountPaise: Math.round((Number(splitUpi) || 0) * 100) },
          { method: 'khata', amountPaise: Math.round((Number(splitKhata) || 0) * 100) }
        ].filter((s) => s.amountPaise > 0)
      : [];

    if (paymentMethod === 'split') {
      const splitSum = splitPayments.reduce((s, p) => s + p.amountPaise, 0);
      if (splitSum !== totalPaise) {
        setMsg(`Split total ₹${(splitSum / 100).toFixed(2)} must equal ₹${(totalPaise / 100).toFixed(2)}.`);
        return;
      }
    }

    const payload = {
      items: billItems.map((it) => ({
        productId: it.productId,
        variantId: it.variantId,
        customBaseQty: it.customBaseQty,
        quantity: it.quantity,
        overrideUnitPricePaise: it.overrideUnitPricePaise,
        overrideReason: it.overrideReason
      })),
      customerPhone: customerPhone || undefined,
      paymentMethod,
      splitPayments,
      discountPaise: Math.round((Number(discountRupees) || 0) * 100),
      idempotencyKey: `pos_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    };

    if (!navigator.onLine) {
      setOfflineQueue((q) => [...q, payload]);
      setBillItems([]);
      setMsg('Offline: Bill queued locally and will sync when internet returns.');
      return;
    }

    try {
      const { data } = await AdminAPI.post('/pos/sales', payload);
      setLastReceipt(data);
      setBillItems([]);
      setDiscountRupees(0);
      setMsg(`POS Bill ${data.orderNumber} completed!`);
      onSaleCompleted?.();
    } catch (err) {
      setMsg(err.response?.data?.message || 'POS billing error');
    }
  };

  const handleSyncOffline = async () => {
    if (!offlineQueue.length) return;
    const { data } = await AdminAPI.post('/pos/sales/sync-offline', { sales: offlineQueue });
    setOfflineQueue([]);
    setMsg(`Synced ${data.synced} offline POS bill(s)!`);
    onSaleCompleted?.();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Product Picker */}
      <div className="lg:col-span-2 bg-white rounded-2xl border-2 border-emerald-100 p-5 space-y-4">
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Scan Barcode or Search Product..."
            className="flex-1 min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-bold"
          />
          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={handleSyncOffline}
              className="min-h-[48px] px-4 rounded-xl bg-amber-500 text-white font-bold flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" /> Sync {offlineQueue.length} Offline Bills
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredProducts.map((p) => (
            <div key={p._id} className="p-3 rounded-xl border border-emerald-100 bg-emerald-50/30 space-y-2">
              <div className="flex justify-between items-start gap-2">
                <div className="font-bold text-sm">{p.name}</div>
                <span className="font-black text-emerald-700 text-sm">₹{(p.sellingPricePaise / 100).toFixed(0)}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(p.variants || []).slice(0, 3).map((v) => (
                  <button
                    key={v._id || v.label}
                    type="button"
                    onClick={() => addItemToBill(p, v)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs font-bold hover:bg-emerald-600 hover:text-white"
                  >
                    + {v.label} (₹{(v.sellingPricePaise / 100).toFixed(0)})
                  </button>
                ))}
                {p.isLoose && (
                  <button
                    type="button"
                    onClick={() => {
                      const val = window.prompt(`Enter custom ${p.baseUnit} (e.g. 250):`, '250');
                      if (val && Number(val) > 0) addItemToBill(p, null, Number(val));
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold"
                  >
                    + Custom {p.baseUnit}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Counter Bill & Thermal Receipt */}
      <div className="bg-white rounded-2xl border-2 border-emerald-200 p-5 space-y-4 h-fit">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black flex items-center gap-2"><Receipt className="w-5 h-5 text-emerald-600" /> Counter POS Bill</h2>
          {!navigator.onLine && <WifiOff className="w-5 h-5 text-amber-600" />}
        </div>

        {msg && <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-900 font-bold text-xs">{msg}</div>}

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {billItems.map((it, idx) => (
            <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 text-sm">
              <div>
                <div className="font-bold">{it.name}</div>
                <div className="text-xs text-slate-500">{it.variantLabel} × {it.quantity}</div>
              </div>
              <div className="flex items-center gap-2">
                {['owner', 'admin'].includes(adminUser?.role) && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextRupees = window.prompt(`Override rate for ${it.name} (₹):`, (it.unitPricePaise / 100).toFixed(2));
                      if (nextRupees !== null && Number(nextRupees) >= 0) {
                        const overridePaise = Math.round(Number(nextRupees) * 100);
                        setBillItems((prev) => prev.map((row, rIdx) => (
                          rIdx === idx ? { ...row, unitPricePaise: overridePaise, overrideUnitPricePaise: overridePaise, overrideReason: 'Owner POS override' } : row
                        )));
                      }
                    }}
                    className="text-[11px] font-bold text-amber-700 underline"
                  >
                    Rate
                  </button>
                )}
                <span className="font-black">₹{((it.unitPricePaise * it.quantity) / 100).toFixed(0)}</span>
                <button type="button" onClick={() => setBillItems(billItems.filter((_, i) => i !== idx))} className="text-red-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <input
          type="tel"
          placeholder="Customer Mobile (Optional / Required for Khata)"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
          className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
        />

        <div className="grid grid-cols-4 gap-2">
          {['cash', 'upi', 'khata', 'split'].map((pm) => (
            <button
              key={pm}
              type="button"
              onClick={() => setPaymentMethod(pm)}
              className={`min-h-[44px] rounded-xl font-bold text-xs uppercase border-2 ${
                paymentMethod === pm ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200'
              }`}
            >
              {pm}
            </button>
          ))}
        </div>

        {paymentMethod === 'split' && (
          <div className="p-3 rounded-xl bg-slate-50 border grid grid-cols-3 gap-2 text-xs">
            <label className="font-bold">Cash ₹
              <input type="number" min={0} value={splitCash} onChange={(e) => setSplitCash(e.target.value)} className="w-full mt-1 p-1.5 rounded border bg-white" />
            </label>
            <label className="font-bold">UPI ₹
              <input type="number" min={0} value={splitUpi} onChange={(e) => setSplitUpi(e.target.value)} className="w-full mt-1 p-1.5 rounded border bg-white" />
            </label>
            <label className="font-bold">Khata ₹
              <input type="number" min={0} value={splitKhata} onChange={(e) => setSplitKhata(e.target.value)} className="w-full mt-1 p-1.5 rounded border bg-white" />
            </label>
          </div>
        )}

        <label className="block text-xs font-bold">
          Discount (₹)
          <input
            type="number"
            min={0}
            value={discountRupees}
            onChange={(e) => setDiscountRupees(e.target.value)}
            className="w-full mt-1 min-h-[40px] px-3 rounded-xl border"
          />
        </label>

        <div className="border-t pt-3 flex justify-between text-xl font-black">
          <span>Payable</span>
          <span>₹{(totalPaise / 100).toFixed(2)}</span>
        </div>

        <button
          type="button"
          onClick={handleCheckoutPos}
          disabled={!billItems.length}
          className="w-full min-h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-black"
        >
          Complete & Print Bill
        </button>

        {lastReceipt && (
          <div className="p-3 rounded-xl border border-dashed border-slate-400 font-mono text-xs space-y-1">
            <div className="font-bold text-center">{(settings?.storeName || 'KHUSHI KIRANA').toUpperCase()} RECEIPT</div>
            <div className="text-center text-[10px] font-bold">
              {settings?.gstin ? `TAX INVOICE • GSTIN: ${settings.gstin}` : 'RETAIL ESTIMATE / CASH MEMO (NON-GST)'}
            </div>
            {formatStoreAddress(settings?.address) && (
              <div className="text-center text-[10px]">{formatStoreAddress(settings?.address)}</div>
            )}
            {settings?.phone && <div className="text-center text-[10px]">Ph: {settings.phone}</div>}
            <div>Bill: {lastReceipt.orderNumber}</div>
            <div>Total: ₹{((lastReceipt.pricing?.totalPayablePaise || 0) / 100).toFixed(2)} ({lastReceipt.paymentMethod})</div>
            {settings?.setupWizard?.receiptFooterNote && (
              <div className="text-center text-[10px] pt-1">{settings.setupWizard.receiptFooterNote}</div>
            )}
            <button type="button" onClick={() => window.print()} className="mt-2 w-full py-1.5 rounded bg-slate-900 text-white font-sans font-bold flex items-center justify-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print Thermal Receipt
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
