import React, { useState } from 'react';
import { ALLOWED_CATEGORIES, ALLOWED_SUBCATEGORIES } from '@khushi/shared';
import AdminAPI from '../api.js';
import { Plus, Sparkles, AlertTriangle, Camera, Mic, Upload, Lock, Unlock, Eye, EyeOff } from 'lucide-react';

export default function ProductsInventoryPanel({ products, inventoryAnalytics, onRefresh }) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [stockQty, setStockQty] = useState('50');
  const [stockUnit, setStockUnit] = useState('kg');
  const [purchaseCost, setPurchaseCost] = useState('75');
  const [sellingPrice, setSellingPrice] = useState('88');
  const [mrp, setMrp] = useState('100');
  const [barcode, setBarcode] = useState('');
  const [image, setImage] = useState('');
  const [uploadStats, setUploadStats] = useState(null);
  const [cropSquare, setCropSquare] = useState(true);
  const [catPreview, setCatPreview] = useState(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [movementData, setMovementData] = useState(null);
  const [msg, setMsg] = useState('');

  const loadMovements = async () => {
    try {
      const { data } = await AdminAPI.get('/admin/inventory/movements');
      setMovementData(data);
    } catch (err) {
      setMsg(err.response?.data?.message || 'Unable to load stock movements');
    }
  };

  const handleAutoCategorize = async () => {
    if (!name.trim()) return;
    setMsg('');
    try {
      const { data } = await AdminAPI.post('/admin/products/categorize-preview', { name, brand });
      setCatPreview(data);
      setCategory(data.category);
      setSubcategory(data.subcategory);
    } catch (err) {
      setCatPreview(err.response?.data || { prohibited: true, reason: 'Prohibited item' });
    }
  };

  const handleVoiceProductFill = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMsg('Voice input is not supported in this browser.');
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'hi-IN';
    rec.onresult = (ev) => {
      const spoken = ev.results[0]?.[0]?.transcript || '';
      const qtyMatch = spoken.match(/(\d+(?:\.\d+)?)\s*(kg|kilo|g|gm|l|ltr|litre|ml|pcs?|किलो|लीटर)/i);
      const rateMatch = spoken.match(/(?:₹|rs\.?|rupaye|price|rate|में)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:₹|rs\.?|rupaye)/i);
      if (qtyMatch) setStockQty(qtyMatch[1]);
      if (rateMatch) setPurchaseCost(rateMatch[1] || rateMatch[2]);
      setName(spoken.replace(/(\d+(?:\.\d+)?)\s*(kg|kilo|g|gm|l|ltr|litre|ml|pcs?|किलो|लीटर)/gi, '').trim() || spoken);
      setMsg(`Voice filled: "${spoken}"`);
    };
    rec.start();
  };

  const handleImageFileUpload = async (file, targetProductId = null) => {
    if (!file) return;
    setMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('cropSquare', String(cropSquare));
      if (targetProductId) {
        formData.append('productId', targetProductId);
        formData.append('setPrimary', 'true');
      }
      const { data } = await AdminAPI.post('/admin/products/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (!targetProductId) {
        setImage(data.url);
        setUploadStats(data);
        setMsg(`Image compressed to ${data.format.toUpperCase()} (${(data.sizeBytes / 1024).toFixed(1)} KB, saved ${data.savingsPercent}%)`);
      } else {
        setMsg('Product photograph updated and compressed to WebP.');
        onRefresh();
      }
    } catch (err) {
      setMsg(err.response?.data?.message || 'Image upload failed');
    }
  };

  const handleBulkSpreadsheetUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await AdminAPI.post('/admin/products/bulk-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setMsg(`Bulk import: ${data.createdCount} added, ${data.rejectedCount} prohibited/skipped.`);
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Bulk import failed');
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await AdminAPI.post('/admin/products', {
        name,
        brand: brand || undefined,
        isUnbranded: !brand,
        category: category || undefined,
        subcategory: subcategory || undefined,
        stockQty: Number(stockQty),
        stockUnit,
        purchaseCost: Number(purchaseCost),
        price: Number(sellingPrice),
        mrp: Number(mrp),
        barcode: barcode || undefined,
        image: image || undefined,
        images: image ? [image] : []
      });
      setMsg(`Product "${name}" published successfully!`);
      setName('');
      setBrand('');
      setBarcode('');
      setImage('');
      setUploadStats(null);
      setCatPreview(null);
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Failed to add product');
    }
  };

  const toggleProductField = async (p, patch) => {
    await AdminAPI.put(`/admin/products/${p._id}`, patch);
    onRefresh();
  };

  const filteredProducts = products.filter((p) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return p.name?.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q) || p.barcode?.includes(q) || p.subcategory?.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* No-Code Product Entry */}
      <form onSubmit={handleCreateProduct} className="bg-white rounded-2xl border-2 border-emerald-100 p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-black flex items-center gap-2"><Plus className="w-5 h-5 text-emerald-600" /> नया सामान जोड़ें (No-Code Product Entry)</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleVoiceProductFill} className="min-h-[40px] px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1.5">
              <Mic className="w-4 h-4" /> Voice Fill
            </button>
            <button type="button" onClick={handleAutoCategorize} className="min-h-[40px] px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Auto-Categorize
            </button>
            <label className="min-h-[40px] px-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" /> Bulk Excel/CSV
              <input type="file" accept=".xlsx,.csv" onChange={handleBulkSpreadsheetUpload} className="hidden" />
            </label>
          </div>
        </div>

        {catPreview?.prohibited && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Blocked: {catPreview.reason}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="text" required placeholder="Product Name (e.g. Kali Much Rice)" value={name} onChange={(e) => setName(e.target.value)} className="min-h-[44px] px-3 rounded-xl border font-bold" />
          <input type="text" placeholder="Brand (leave blank if loose/unbranded)" value={brand} onChange={(e) => setBrand(e.target.value)} className="min-h-[44px] px-3 rounded-xl border" />
          <input type="text" placeholder="Barcode (Optional)" value={barcode} onChange={(e) => setBarcode(e.target.value)} className="min-h-[44px] px-3 rounded-xl border" />

          <select value={category} onChange={(e) => { setCategory(e.target.value); setSubcategory(''); }} className="min-h-[44px] px-3 rounded-xl border font-bold">
            <option value="">Auto-Detect Category</option>
            {ALLOWED_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <select value={subcategory} onChange={(e) => setSubcategory(e.target.value)} className="min-h-[44px] px-3 rounded-xl border font-bold">
            <option value="">Auto-Detect Subcategory</option>
            {(ALLOWED_SUBCATEGORIES[category] || []).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>

          <div className="flex items-center gap-2">
            <label className="flex-1 min-h-[44px] px-3 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer text-emerald-900">
              <Camera className="w-4 h-4" /> Capture / Upload Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handleImageFileUpload(e.target.files?.[0])}
                className="hidden"
              />
            </label>
            <label className="text-[11px] font-bold flex items-center gap-1 text-slate-600">
              <input type="checkbox" checked={cropSquare} onChange={(e) => setCropSquare(e.target.checked)} /> Crop 1:1
            </label>
          </div>

          <div className="flex gap-2">
            <input type="number" required placeholder="Stock Qty" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="flex-1 min-h-[44px] px-3 rounded-xl border font-bold" />
            <select value={stockUnit} onChange={(e) => setStockUnit(e.target.value)} className="min-h-[44px] px-3 rounded-xl border font-bold">
              <option value="kg">kg</option>
              <option value="g">g</option>
              <option value="l">L</option>
              <option value="ml">ml</option>
              <option value="unit">pcs</option>
            </select>
          </div>

          <input type="number" required placeholder="Purchase Cost (₹)" value={purchaseCost} onChange={(e) => setPurchaseCost(e.target.value)} className="min-h-[44px] px-3 rounded-xl border" />
          <div className="flex gap-2">
            <input type="number" required placeholder="Selling Price (₹)" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="flex-1 min-h-[44px] px-3 rounded-xl border font-bold" />
            <input type="number" required placeholder="MRP (₹)" value={mrp} onChange={(e) => setMrp(e.target.value)} className="w-24 min-h-[44px] px-3 rounded-xl border" />
          </div>
        </div>

        {image && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <img src={image} alt="Uploaded preview" className="w-16 h-16 rounded-lg object-cover border" />
            <div className="text-xs font-bold text-emerald-900">
              <div>Compressed WebP Ready ({uploadStats ? `${uploadStats.width}×${uploadStats.height}` : ''})</div>
              <button type="button" onClick={() => { setImage(''); setUploadStats(null); }} className="text-red-600 underline mt-1">Remove Photo</button>
            </div>
          </div>
        )}

        <button type="submit" className="min-h-[48px] px-6 rounded-xl bg-emerald-600 text-white font-black">
          Save & Publish Kirana Item
        </button>
        {msg && <p className="text-sm font-bold text-emerald-800">{msg}</p>}
      </form>

      {/* Inventory Valuation & Low Stock */}
      {inventoryAnalytics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-emerald-100">
            <div className="text-xs font-bold text-slate-500">Inventory Valuation</div>
            <div className="text-2xl font-black text-emerald-700">₹{((inventoryAnalytics.totalValuationPaise || 0) / 100).toFixed(0)}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-amber-200">
            <div className="text-xs font-bold text-slate-500">Low Stock Items</div>
            <div className="text-2xl font-black text-amber-600">{inventoryAnalytics.lowStockCount}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-red-200">
            <div className="text-xs font-bold text-slate-500">Out of Stock</div>
            <div className="text-2xl font-black text-red-600">{inventoryAnalytics.outOfStockCount}</div>
          </div>
        </div>
      )}

      {/* Search & Catalog Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-3 border-b bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <span className="font-black text-sm">Catalog ({filteredProducts.length})</span>
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter by product, brand, or barcode..."
            className="min-h-[40px] px-3 rounded-xl border bg-white text-sm w-full sm:w-72"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Product</th>
                <th className="p-3">Category</th>
                <th className="p-3">Shared Stock</th>
                <th className="p-3">Purchase Cost</th>
                <th className="p-3">Selling Price</th>
                <th className="p-3">Photo / Controls</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.slice(0, 40).map((p) => (
                <tr key={p._id} className="border-t">
                  <td className="p-3 font-bold flex items-center gap-2">
                    <img src={p.image || '/images/kirana-default.svg'} alt="" className="w-9 h-9 rounded-lg object-cover bg-slate-100 shrink-0" />
                    <div>
                      <div>{p.name}</div>
                      {p.isVerifiedRealInventory ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">Verified Real</span>
                      ) : p.catalogSource === 'seed' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await AdminAPI.post(`/admin/products/${p._id}/verify-real`, { verified: true });
                            onRefresh();
                          }}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold hover:bg-emerald-100"
                        >
                          Sample (Click to Verify Real)
                        </button>
                      ) : null}
                    </div>
                  </td>
                  <td className="p-3 text-xs">{p.category} • {p.subcategory}</td>
                  <td className="p-3 font-bold">{p.baseInventoryQty} {p.baseUnit}</td>
                  <td className="p-3 text-slate-600">₹{((p.purchaseCostPaise || 0) / 100).toFixed(2)}</td>
                  <td className="p-3 font-black text-emerald-700">₹{((p.sellingPricePaise || 0) / 100).toFixed(2)}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-1.5">
                      <label className="p-2 rounded-lg bg-emerald-50 text-emerald-800 cursor-pointer" title="Upload Photo">
                        <Camera className="w-4 h-4" />
                        <input type="file" accept="image/*" onChange={(e) => handleImageFileUpload(e.target.files?.[0], p._id)} className="hidden" />
                      </label>
                      <button
                        type="button"
                        onClick={() => toggleProductField(p, { priceLocked: !p.priceLocked })}
                        title="Toggle Price Lock"
                        className={`p-2 rounded-lg ${p.priceLocked ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}
                      >
                        {p.priceLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleProductField(p, { isPublished: !p.isPublished })}
                        title="Toggle Visibility"
                        className={`p-2 rounded-lg ${p.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}
                      >
                        {p.isPublished ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch Expiry & Stock Movement Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-black text-sm">Stock Movement Audit &amp; Batch Expiry Tracker</h3>
            <p className="text-xs text-slate-500">Review purchases, POS/online deductions, returns, reconciliations, and FEFO expiring batches.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  const { data } = await AdminAPI.get('/admin/accounting/export/inventory.csv', { responseType: 'blob' });
                  const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'khushi-kirana-inventory.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                } catch (err) {
                  setMsg(err.response?.data?.message || 'Unable to download Inventory CSV');
                }
              }}
              className="min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center bg-slate-50 hover:bg-slate-100"
            >
              Export Inventory CSV
            </button>
            <button type="button" onClick={loadMovements} className="min-h-[38px] px-4 rounded-xl bg-slate-900 text-white font-bold text-xs">
              {movementData ? 'Refresh Ledger' : 'View Batches & Movements'}
            </button>
          </div>
        </div>
        {movementData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              <div className="font-black text-amber-800">Expiring Within 45 Days ({movementData.expiringBatches?.length || 0})</div>
              {(movementData.expiringBatches || []).map((b) => (
                <div key={b._id} className="p-2 rounded-lg bg-amber-50 border border-amber-200 flex justify-between">
                  <span className="font-bold">{b.product?.name} (Batch {b.batchNumber})</span>
                  <span>{b.remainingBaseQty} {b.product?.baseUnit} • Exp {b.expiryDate ? new Date(b.expiryDate).toLocaleDateString() : '-'}</span>
                </div>
              ))}
              {!movementData.expiringBatches?.length && <div className="text-slate-500">No batches expiring within 45 days.</div>}
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              <div className="font-black text-slate-700">Recent Stock Movements ({movementData.movements?.length || 0})</div>
              {(movementData.movements || []).slice(0, 20).map((m) => (
                <div key={m._id} className="p-2 rounded-lg bg-slate-50 border flex justify-between">
                  <span className="font-bold">{m.product?.name || 'Item'} ({m.movementType})</span>
                  <span className={m.quantityBaseDelta < 0 ? 'text-red-700 font-bold' : 'text-emerald-700 font-bold'}>
                    {m.quantityBaseDelta > 0 ? `+${m.quantityBaseDelta}` : m.quantityBaseDelta} {m.product?.baseUnit || ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
