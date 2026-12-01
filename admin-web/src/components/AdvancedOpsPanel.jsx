import React, { useState, useEffect } from 'react';
import { ALLOWED_CATEGORIES } from '@khushi/shared';
import AdminAPI from '../api.js';
import { Building2, Sliders, Users, ShieldAlert, CreditCard, PackageSearch, Settings } from 'lucide-react';

export default function AdvancedOpsPanel({ settings, products, onRefresh }) {
  const [subTab, setSubTab] = useState('suppliers');
  const [suppliers, setSuppliers] = useState([]);
  const [rules, setRules] = useState([]);
  const [staff, setStaff] = useState([]);
  const [audits, setAudits] = useState([]);
  const [reconciliation, setReconciliation] = useState(null);
  const [requests, setRequests] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [msg, setMsg] = useState('');

  // Forms
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [ruleCat, setRuleCat] = useState(ALLOWED_CATEGORIES[0]);
  const [ruleMode, setRuleMode] = useState('markup_percent');
  const [ruleVal, setRuleVal] = useState('12');
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPass, setStaffPass] = useState('');
  const [staffRole, setStaffRole] = useState('cashier');
  const [adjProdId, setAdjProdId] = useState('');
  const [adjType, setAdjType] = useState('damage');
  const [adjQty, setAdjQty] = useState('500');

  const loadAdvanced = async () => {
    try {
      const [sRes, rRes, stRes, aRes, pRes, reqRes, aiRes] = await Promise.all([
        AdminAPI.get('/admin/suppliers'),
        AdminAPI.get('/admin/pricing/rules'),
        AdminAPI.get('/admin/staff'),
        AdminAPI.get('/admin/audit-logs'),
        AdminAPI.get('/admin/payments/reconciliation'),
        AdminAPI.get('/admin/product-requests'),
        AdminAPI.get('/admin/ai-status')
      ]);
      setSuppliers(sRes.data || []);
      setRules(rRes.data || []);
      setStaff(stRes.data || []);
      setAudits(aRes.data || []);
      setReconciliation(pRes.data);
      setRequests(reqRes.data || []);
      setAiStatus(aiRes.data);
    } catch {
      // non-owner staff may not access /admin/staff
    }
  };

  useEffect(() => { loadAdvanced(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'suppliers', label: 'Suppliers', icon: Building2 },
          { id: 'pricing', label: 'Pricing Rules', icon: Sliders },
          { id: 'stock_adj', label: 'Stock Adjustments', icon: PackageSearch },
          { id: 'staff', label: 'Staff & RBAC', icon: Users },
          { id: 'payments', label: 'Payment Recon', icon: CreditCard },
          { id: 'settings', label: 'Store & AI Config', icon: Settings },
          { id: 'audits', label: 'Audit Logs', icon: ShieldAlert }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              subTab === t.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-sm">{msg}</div>}

      {subTab === 'suppliers' && (
        <div className="bg-white p-5 rounded-2xl border space-y-4">
          <h3 className="font-black">Suppliers Management ({suppliers.length})</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await AdminAPI.post('/admin/suppliers', { name: supName, phone: supPhone });
              setSupName(''); setSupPhone('');
              setMsg('Supplier added!');
              loadAdvanced();
            }}
            className="flex flex-wrap gap-2"
          >
            <input type="text" required placeholder="Supplier Name" value={supName} onChange={(e) => setSupName(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm" />
            <input type="tel" required placeholder="Phone" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm" />
            <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm">Add Supplier</button>
          </form>
          <div className="space-y-2">
            {suppliers.map((s) => (
              <div key={s._id} className="p-3 rounded-xl bg-slate-50 flex justify-between text-sm">
                <div><strong>{s.name}</strong> • {s.phone}</div>
                <div className="font-bold">Payable: ₹{((s.outstandingBalancePaise || 0) / 100).toFixed(0)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'pricing' && (
        <div className="bg-white p-5 rounded-2xl border space-y-4">
          <h3 className="font-black">Automated Pricing Rules ({rules.length})</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await AdminAPI.post('/admin/pricing/rules', {
                name: ruleName,
                scope: 'category',
                category: ruleCat,
                mode: ruleMode,
                value: Number(ruleVal)
              });
              setRuleName('');
              setMsg('Pricing rule created!');
              loadAdvanced();
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2"
          >
            <input type="text" required placeholder="Rule Name" value={ruleName} onChange={(e) => setRuleName(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm" />
            <select value={ruleCat} onChange={(e) => setRuleCat(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm">
              {ALLOWED_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={ruleMode} onChange={(e) => setRuleMode(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm">
              <option value="markup_percent">Markup %</option>
              <option value="gross_margin_percent">Gross Margin %</option>
              <option value="fixed_profit">Fixed Profit (paise)</option>
            </select>
            <input type="number" required value={ruleVal} onChange={(e) => setRuleVal(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm" />
            <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm">Save Rule</button>
          </form>
          {rules.map((r) => (
            <div key={r._id} className="p-3 rounded-xl bg-slate-50 text-xs flex justify-between">
              <span><strong>{r.name}</strong> ({r.scope}: {r.category || 'global'})</span>
              <span className="font-bold">{r.mode} = {r.value}</span>
            </div>
          ))}
        </div>
      )}

      {subTab === 'stock_adj' && (
        <div className="bg-white p-5 rounded-2xl border space-y-4">
          <h3 className="font-black">Inventory Adjustment / Wastage / Reconciliation</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await AdminAPI.post('/admin/inventory/adjust', {
                productId: adjProdId || products[0]?._id,
                type: adjType,
                baseQty: Number(adjQty)
              });
              setMsg('Inventory adjusted!');
              onRefresh();
            }}
            className="flex flex-wrap gap-2"
          >
            <select value={adjProdId || products[0]?._id || ''} onChange={(e) => setAdjProdId(e.target.value)} className="flex-1 min-h-[44px] px-3 rounded-xl border text-sm">
              {products.slice(0, 50).map((p) => <option key={p._id} value={p._id}>{p.name} ({p.baseInventoryQty} {p.baseUnit})</option>)}
            </select>
            <select value={adjType} onChange={(e) => setAdjType(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm">
              <option value="damage">Damage (-)</option>
              <option value="wastage">Wastage (-)</option>
              <option value="adjustment">Add Stock (+)</option>
              <option value="reconciliation">Exact Physical Count (=)</option>
            </select>
            <input type="number" required value={adjQty} onChange={(e) => setAdjQty(e.target.value)} className="w-28 min-h-[44px] px-3 rounded-xl border text-sm" />
            <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm">Apply</button>
          </form>
          <h4 className="font-bold text-sm pt-2">Customer Requested Items ({requests.length})</h4>
          {requests.slice(0, 10).map((req) => (
            <div key={req._id} className="p-2.5 rounded-xl bg-slate-50 text-xs flex justify-between">
              <span>{req.requestedItemName}</span>
              <span className="uppercase font-bold">{req.status}</span>
            </div>
          ))}
        </div>
      )}

      {subTab === 'staff' && (
        <div className="bg-white p-5 rounded-2xl border space-y-4">
          <h3 className="font-black">Staff & Role-Based Access ({staff.length})</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await AdminAPI.post('/admin/staff', { name: staffName, phone: staffPhone, password: staffPass, role: staffRole });
              setStaffName(''); setStaffPhone(''); setStaffPass('');
              setMsg('Staff member added!');
              loadAdvanced();
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2"
          >
            <input type="text" required placeholder="Name" value={staffName} onChange={(e) => setStaffName(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm" />
            <input type="tel" required placeholder="Mobile" value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm" />
            <input type="password" required placeholder="Password" value={staffPass} onChange={(e) => setStaffPass(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm" />
            <select value={staffRole} onChange={(e) => setStaffRole(e.target.value)} className="min-h-[44px] px-3 rounded-xl border text-sm font-bold">
              <option value="cashier">Cashier</option>
              <option value="inventory_manager">Inventory Manager</option>
              <option value="staff">General Staff</option>
              <option value="delivery">Delivery Partner</option>
            </select>
            <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm">Add Staff</button>
          </form>
          {staff.map((st) => (
            <div key={st._id} className="p-3 rounded-xl bg-slate-50 text-xs flex justify-between">
              <span><strong>{st.name}</strong> ({st.phone || st.email})</span>
              <span className="uppercase font-black text-emerald-700">{st.role}</span>
            </div>
          ))}
        </div>
      )}

      {subTab === 'payments' && reconciliation && (
        <div className="bg-white p-5 rounded-2xl border space-y-3">
          <h3 className="font-black">Payment Gateway Reconciliation</h3>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-emerald-50 font-bold">Captured: ₹{(reconciliation.summary.totalCapturedPaise / 100).toFixed(2)}</div>
            <div className="p-3 rounded-xl bg-amber-50 font-bold">Refunded: ₹{(reconciliation.summary.totalRefundedPaise / 100).toFixed(2)}</div>
            <div className="p-3 rounded-xl bg-red-50 font-bold">Failed Tx: {reconciliation.summary.failedCount}</div>
          </div>
        </div>
      )}

      {subTab === 'settings' && (
        <div className="bg-white p-5 rounded-2xl border space-y-3 text-sm">
          <h3 className="font-black">Store & AI Configuration</h3>
          {aiStatus && (
            <div className="p-3 rounded-xl bg-slate-50 font-bold">
              Active AI / OCR Engine: <span className="text-emerald-700">{aiStatus.activeEngine}</span> (External AI Active: {String(aiStatus.externalAiActive)})
            </div>
          )}
          {settings && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={async () => {
                  await AdminAPI.put('/admin/settings', { isTemporarilyPaused: !settings.isTemporarilyPaused });
                  onRefresh();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-white font-bold"
              >
                {settings.isTemporarilyPaused ? 'Resume Store Orders' : 'Temporarily Pause Store Orders'}
              </button>
            </div>
          )}
        </div>
      )}

      {subTab === 'audits' && (
        <div className="bg-white p-5 rounded-2xl border space-y-2 max-h-96 overflow-y-auto">
          <h3 className="font-black">Security & Operations Audit Logs</h3>
          {audits.slice(0, 30).map((a) => (
            <div key={a._id} className="p-2.5 rounded-lg bg-slate-50 text-xs flex justify-between">
              <span><strong>{a.action}</strong> ({a.entityType}) by {a.actor?.name || a.actorRole}</span>
              <span className="text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
