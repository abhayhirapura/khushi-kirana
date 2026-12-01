import React, { useState, useEffect } from 'react';
import AdminAPI from './api.js';
import OrdersPanel from './components/OrdersPanel.jsx';
import PosPanel from './components/PosPanel.jsx';
import InvoiceScannerPanel from './components/InvoiceScannerPanel.jsx';
import ProductsInventoryPanel from './components/ProductsInventoryPanel.jsx';
import { KhataPanel, CrmPanel, AccountingAndPricingPanel, AiBusinessAssistantPanel } from './components/BusinessPanels.jsx';
import AdvancedOpsPanel from './components/AdvancedOpsPanel.jsx';
import {
  ShoppingBag, Plus, FileScan, Package, Receipt, IndianRupee,
  BookOpen, Bot, Truck, LogOut, ShieldCheck, Sliders
} from 'lucide-react';

export default function App() {
  const [adminUser, setAdminUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('kk_admin_session') || 'null'); } catch { return null; }
  });
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [advancedMode, setAdvancedMode] = useState(false);
  const [activeTab, setActiveTab] = useState('orders');

  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [khataAccounts, setKhataAccounts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [inventoryAnalytics, setInventoryAnalytics] = useState(null);
  const [accountingReport, setAccountingReport] = useState(null);
  const [priceHistory, setPriceHistory] = useState([]);

  const refreshAll = async () => {
    if (!adminUser) return;
    try {
      const [sRes, oRes, pRes, iRes, kRes, cRes, invRes, accRes, phRes] = await Promise.all([
        AdminAPI.get('/admin/stats'),
        AdminAPI.get('/admin/orders'),
        AdminAPI.get('/admin/products'),
        AdminAPI.get('/admin/invoices'),
        AdminAPI.get('/admin/khata/accounts'),
        AdminAPI.get('/admin/customers'),
        AdminAPI.get('/admin/inventory/analytics'),
        AdminAPI.get('/admin/accounting/report'),
        AdminAPI.get('/admin/pricing/history')
      ]);
      setStats(sRes.data);
      setOrders(oRes.data);
      setProducts(pRes.data);
      setInvoices(iRes.data);
      setKhataAccounts(kRes.data);
      setCustomers(cRes.data);
      setInventoryAnalytics(invRes.data);
      setAccountingReport(accRes.data);
      setPriceHistory(phRes.data);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
      }
    }
  };

  useEffect(() => {
    refreshAll();
  }, [adminUser]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const payload = loginId.includes('@') ? { email: loginId, password, totpCode } : { phone: loginId, password, totpCode };
      const { data } = await AdminAPI.post('/admin/auth/login', payload);
      if (data.requires2FA) {
        setNeeds2FA(true);
        return;
      }
      localStorage.setItem('kk_admin_session', JSON.stringify(data));
      setAdminUser(data);
    } catch (err) {
      setLoginError(err.response?.data?.message || 'Login failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('kk_admin_session');
    setAdminUser(null);
  };

  const handleToggleDelivery = async () => {
    const next = !stats?.deliveryEnabled;
    await AdminAPI.put('/admin/delivery-toggle', { enabled: next });
    refreshAll();
  };

  if (!adminUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-950 p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl space-y-5">
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto mb-3">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-black text-slate-900">Khushi Kirana Private Portal</h1>
            <p className="text-xs font-bold text-slate-500 mt-1">Authorized Shopkeeper & Staff Access Only</p>
          </div>

          {loginError && <div className="p-3 rounded-xl bg-red-50 text-red-700 font-bold text-sm">{loginError}</div>}

          <form onSubmit={handleLogin} className="space-y-4">
            <input type="text" required placeholder="Staff Email or Mobile" value={loginId} onChange={(e) => setLoginId(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-slate-200 font-medium" />
            <input type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-slate-200 font-medium" />
            {needs2FA && (
              <input type="text" required placeholder="6-digit 2FA Code" value={totpCode} onChange={(e) => setTotpCode(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-500 font-black text-center tracking-widest" />
            )}
            <button type="submit" className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">
              Sign In to Shopkeeper Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  const simpleTiles = [
    { id: 'orders', label: 'नए ऑर्डर (Orders)', count: stats?.cards?.pendingPickupCount, icon: ShoppingBag },
    { id: 'products', label: 'नया सामान / स्टॉक', count: stats?.cards?.lowStockCount ? `${stats.cards.lowStockCount} Low` : null, icon: Plus },
    { id: 'scanner', label: 'पर्ची स्कैन करें', count: stats?.cards?.pendingInvoicesCount, icon: FileScan },
    { id: 'pos', label: 'बिल बनाएं (POS)', icon: Receipt },
    { id: 'accounting', label: 'आज की बिक्री', count: `₹${((stats?.cards?.todaySalesPaise || 0) / 100).toFixed(0)}`, icon: IndianRupee },
    { id: 'khata', label: 'ग्राहकों का हिसाब', count: `₹${((stats?.cards?.totalKhataOutstandingPaise || 0) / 100).toFixed(0)}`, icon: BookOpen },
    { id: 'assistant', label: 'बोलकर काम करें (AI)', icon: Bot }
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-emerald-900 text-white px-4 sm:px-6 py-4 shadow">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black">Khushi Kirana — दुकानदार पोर्टल</h1>
            <p className="text-xs text-emerald-200">{adminUser.name} ({adminUser.role})</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Instant Home Delivery Toggle */}
            <button
              type="button"
              onClick={handleToggleDelivery}
              className={`min-h-[44px] px-4 rounded-xl font-black text-xs flex items-center gap-2 ${
                stats?.deliveryEnabled ? 'bg-amber-400 text-slate-900' : 'bg-emerald-800 text-emerald-100 border border-emerald-600'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>होम डिलीवरी: {stats?.deliveryEnabled ? 'ON' : 'OFF (Pickup Only)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAdvancedMode(!advancedMode)}
              className="min-h-[44px] px-4 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-xs flex items-center gap-1.5"
            >
              <Sliders className="w-4 h-4" />
              <span>{advancedMode ? 'Simple Mode' : 'Advanced Mode'}</span>
            </button>

            <button type="button" onClick={handleLogout} className="min-h-[44px] px-3 rounded-xl bg-red-600/80 hover:bg-red-600 font-bold text-xs flex items-center gap-1">
              <LogOut className="w-4 h-4" /> Exit
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Big Simple Mode Navigation Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {simpleTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => setActiveTab(tile.id)}
              className={`p-4 rounded-2xl border-2 text-left transition min-h-[96px] flex flex-col justify-between ${
                activeTab === tile.id ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg' : 'bg-white text-slate-800 border-emerald-100 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <tile.icon className="w-6 h-6" />
                {tile.count !== undefined && tile.count !== null && (
                  <span className={`text-xs font-black px-2 py-0.5 rounded-full ${activeTab === tile.id ? 'bg-white/20' : 'bg-emerald-100 text-emerald-800'}`}>
                    {tile.count}
                  </span>
                )}
              </div>
              <span className="font-black text-sm leading-tight mt-2">{tile.label}</span>
            </button>
          ))}
        </div>

        {advancedMode && (
          <div className="flex flex-wrap gap-2 bg-white p-3 rounded-2xl border">
            <button type="button" onClick={() => setActiveTab('crm')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'crm' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>Customer CRM</button>
            <button type="button" onClick={() => setActiveTab('accounting')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'accounting' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>P&L + Pricing History</button>
            <button type="button" onClick={() => setActiveTab('ops')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'ops' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>Suppliers, Rules, Staff, Audits</button>
            <button type="button" onClick={() => setActiveTab('assistant')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'assistant' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>Auto-Pilot & 2FA</button>
          </div>
        )}

        {activeTab === 'orders' && <OrdersPanel orders={orders} onRefresh={refreshAll} />}
        {activeTab === 'products' && <ProductsInventoryPanel products={products} inventoryAnalytics={inventoryAnalytics} onRefresh={refreshAll} />}
        {activeTab === 'scanner' && <InvoiceScannerPanel invoices={invoices} onRefresh={refreshAll} />}
        {activeTab === 'pos' && <PosPanel products={products} onSaleCompleted={refreshAll} />}
        {activeTab === 'khata' && <KhataPanel accounts={khataAccounts} onRefresh={refreshAll} />}
        {activeTab === 'crm' && <CrmPanel customers={customers} onRefresh={refreshAll} />}
        {activeTab === 'accounting' && <AccountingAndPricingPanel report={accountingReport} priceHistory={priceHistory} onRefresh={refreshAll} />}
        {activeTab === 'ops' && <AdvancedOpsPanel settings={stats?.storeSettings} products={products} onRefresh={refreshAll} />}
        {activeTab === 'assistant' && <AiBusinessAssistantPanel settings={stats?.storeSettings} onRefresh={refreshAll} />}
      </main>
    </div>
  );
}
