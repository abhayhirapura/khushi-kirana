import React, { useState } from 'react';
import { ALLOWED_CATEGORIES, ALLOWED_SUBCATEGORIES } from '@khushi/shared';
import AdminAPI from '../api.js';
import { Plus, Sparkles, AlertTriangle, Package } from 'lucide-react';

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
  const [catPreview, setCatPreview] = useState(null);
  const [msg, setMsg] = useState('');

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
        image: image || undefined
      });
      setMsg(`Product "${name}" published successfully!`);
      setName('');
      setBrand('');
      setBarcode('');
      setCatPreview(null);
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Failed to add product');
    }
  };

  return (
    <div className="space-y-6">
      {/* No-Code Product Entry */}
      <form onSubmit={handleCreateProduct} className="bg-white rounded-2xl border-2 border-emerald-100 p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-black flex items-center gap-2"><Plus className="w-5 h-5 text-emerald-600" /> नया सामान जोड़ें (No-Code Product Entry)</h2>
          <button type="button" onClick={handleAutoCategorize} className="min-h-[40px] px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" /> Auto-Categorize
          </button>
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

          <input type="url" placeholder="Photo URL (Optional)" value={image} onChange={(e) => setImage(e.target.value)} className="min-h-[44px] px-3 rounded-xl border" />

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

      {/* Catalog List (with Private Cost & Margin visible ONLY to Shopkeeper) */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">Category</th>
              <th className="p-3">Shared Stock</th>
              <th className="p-3">Purchase Cost</th>
              <th className="p-3">Selling Price</th>
            </tr>
          </thead>
          <tbody>
            {products.slice(0, 40).map((p) => (
              <tr key={p._id} className="border-t">
                <td className="p-3 font-bold flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{p.name}</span>
                </td>
                <td className="p-3 text-xs">{p.category} • {p.subcategory}</td>
                <td className="p-3 font-bold">{p.baseInventoryQty} {p.baseUnit}</td>
                <td className="p-3 text-slate-600">₹{((p.purchaseCostPaise || 0) / 100).toFixed(2)}</td>
                <td className="p-3 font-black text-emerald-700">₹{((p.sellingPricePaise || 0) / 100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
