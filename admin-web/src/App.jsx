import React, { useState, useEffect } from 'react';
import { SUPPORTED_LANGUAGES } from '@khushi/shared';
import AdminAPI from './api.js';
import OrdersPanel from './components/OrdersPanel.jsx';
import PosPanel from './components/PosPanel.jsx';
import InvoiceScannerPanel from './components/InvoiceScannerPanel.jsx';
import ProductsInventoryPanel from './components/ProductsInventoryPanel.jsx';
import { KhataPanel, CrmPanel, AccountingAndPricingPanel, AiBusinessAssistantPanel } from './components/BusinessPanels.jsx';
import AdvancedOpsPanel from './components/AdvancedOpsPanel.jsx';
import StoreSettingsPanel from './components/StoreSettingsPanel.jsx';
import SetupWizardPanel from './components/SetupWizardPanel.jsx';
import { isStoreAddressConfigured } from '@khushi/shared';
import {
  ShoppingBag, Plus, FileScan, Receipt, IndianRupee,
  BookOpen, Bot, Truck, LogOut, ShieldCheck, Sliders, Globe, Store, Sparkles
} from 'lucide-react';

const ADMIN_LABELS = {
  hi: {
    portalTitle: 'Khushi Kirana — दुकानदार पोर्टल',
    orders: 'नए ऑर्डर (Orders)',
    products: 'नया सामान / स्टॉक',
    scanner: 'पर्ची स्कैन करें',
    pos: 'बिल बनाएं (POS)',
    accounting: 'आज की बिक्री',
    khata: 'ग्राहकों का हिसाब',
    assistant: 'बोलकर काम करें (AI)',
    storeSettings: 'दुकान सेटिंग्स',
    delivery: 'होम डिलीवरी'
  },
  en: {
    portalTitle: 'Khushi Kirana — Shopkeeper Portal',
    orders: 'New Orders',
    products: 'Add Item / Stock',
    scanner: 'Scan Kachha Bill',
    pos: 'POS Billing',
    accounting: "Today's Sales",
    khata: 'Digital Khata',
    assistant: 'AI Assistant',
    storeSettings: 'Store Settings',
    delivery: 'Home Delivery'
  },
  'hi-Latn': {
    portalTitle: 'Khushi Kirana — Dukandar Portal',
    orders: 'Naye Orders',
    products: 'Naya Samaan / Stock',
    scanner: 'Parchi Scan Karein',
    pos: 'Bill Banayein (POS)',
    accounting: 'Aaj Ki Bikri',
    khata: 'Grahak Khata',
    assistant: 'Bolkar Kaam (AI)',
    storeSettings: 'Dukaan Settings',
    delivery: 'Home Delivery'
  },
  gu: {
    portalTitle: 'Khushi Kirana — દુકાનદાર પોર્ટલ',
    orders: 'નવા ઓર્ડર',
    products: 'નવો સામાન / સ્ટોક',
    scanner: 'પાવતી સ્કેન કરો',
    pos: 'બિલ બનાવો (POS)',
    accounting: 'આજનું વેચાણ',
    khata: 'ગ્રાહક ખાતું',
    assistant: 'બોલીને કામ કરો (AI)',
    storeSettings: 'દુકાન સેટિંગ્સ',
    delivery: 'હોમ ડિલિવરી'
  }
};

export default function App() {
  const [adminUser, setAdminUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('kk_admin_session') || 'null'); } catch { return null; }
  });
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [bootstrapMode, setBootstrapMode] = useState(false);
  const [bootSecret, setBootSecret] = useState('');
  const [bootName, setBootName] = useState('Anil Singh (Annu Heerapura)');
  const [bootPhone, setBootPhone] = useState('9329341756');
  const [bootEmail, setBootEmail] = useState('');
  const [bootPassword, setBootPassword] = useState('');
  const [recOtp, setRecOtp] = useState('');
  const [recNewPass, setRecNewPass] = useState('');
  const [recMsg, setRecMsg] = useState('');

  const [advancedMode, setAdvancedMode] = useState(false);
  const [activeTab, setActiveTab] = useState('orders');
  const [lang, setLang] = useState(() => localStorage.getItem('kk_admin_lang') || 'hi');
  const t = ADMIN_LABELS[lang] || ADMIN_LABELS.hi;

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
    localStorage.setItem('kk_admin_lang', lang);
  }, [lang]);

  useEffect(() => {
    refreshAll();
    if (!adminUser) return;
    const apiBase = import.meta.env.VITE_API_URL || '/api';
    let es;
    try {
      es = new EventSource(`${apiBase}/events/stream?role=shopkeeper`);
      es.addEventListener('order:new', () => refreshAll());
      es.addEventListener('order:updated', () => refreshAll());
      es.addEventListener('product:updated', () => refreshAll());
      es.addEventListener('price:updated', () => refreshAll());
    } catch {
      // ignore SSE failures
    }
    return () => {
      if (es) es.close();
    };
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
          {recMsg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-xs">{recMsg}</div>}

          {bootstrapMode ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setLoginError('');
                setRecMsg('');
                try {
                  const { data } = await AdminAPI.post(
                    '/admin/auth/bootstrap-owner',
                    {
                      name: bootName.trim(),
                      phone: bootPhone.replace(/\D/g, '').slice(-10) || undefined,
                      email: bootEmail.trim() || undefined,
                      password: bootPassword
                    },
                    { headers: { 'x-admin-bootstrap-secret': bootSecret.trim() } }
                  );
                  localStorage.setItem('kk_admin_session', JSON.stringify(data));
                  setAdminUser(data);
                } catch (err) {
                  setLoginError(err.response?.data?.message || 'Owner setup failed');
                }
              }}
              className="space-y-3"
            >
              <p className="text-xs font-bold text-slate-600">First-Time Owner Setup (only works before first owner exists)</p>
              <input type="password" required placeholder="Host Bootstrap Secret (ADMIN_BOOTSTRAP_SECRET)" value={bootSecret} onChange={(e) => setBootSecret(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 text-sm" />
              <input type="text" required placeholder="Owner Name" value={bootName} onChange={(e) => setBootName(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 text-sm" />
              <input type="tel" required placeholder="10-Digit Mobile Number" value={bootPhone} onChange={(e) => setBootPhone(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 text-sm" />
              <input type="email" placeholder="Owner Email (recommended)" value={bootEmail} onChange={(e) => setBootEmail(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 text-sm" />
              <input type="password" required minLength={8} placeholder="New Owner Password (min 8 chars)" value={bootPassword} onChange={(e) => setBootPassword(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 text-sm" />
              <button type="submit" className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm">
                Initialize Owner Account &amp; Sign In
              </button>
              <button type="button" onClick={() => { setBootstrapMode(false); setLoginError(''); }} className="w-full text-xs font-bold text-slate-500 underline">
                Back to Login
              </button>
            </form>
          ) : !recoveryMode ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <input type="text" required placeholder="Staff Email or Mobile" value={loginId} onChange={(e) => setLoginId(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-slate-200 font-medium" />
              <input type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-slate-200 font-medium" />
              {needs2FA && (
                <input type="text" required placeholder="6-digit 2FA Code" value={totpCode} onChange={(e) => setTotpCode(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-500 font-black text-center tracking-widest" />
              )}
              <button type="submit" className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">
                Sign In to Shopkeeper Dashboard
              </button>
              <div className="flex flex-col gap-2 pt-1">
                <button type="button" onClick={() => { setRecoveryMode(true); setRecMsg(''); setLoginError(''); }} className="w-full text-xs font-bold text-emerald-700 underline">
                  Forgot Owner Password? Reset via 2FA / Host Secret
                </button>
                <button type="button" onClick={() => { setBootstrapMode(true); setRecMsg(''); setLoginError(''); }} className="w-full text-xs font-bold text-slate-500 underline">
                  First-Time Store Setup? Initialize Owner Account
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <input type="text" placeholder="Owner Registered Email or Phone" value={loginId} onChange={(e) => setLoginId(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 font-medium text-sm" />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const payload = loginId.includes('@') ? { email: loginId } : { phone: loginId };
                    const { data } = await AdminAPI.post('/admin/auth/recovery/request', payload);
                    setRecMsg(data.devOtp ? `${data.message} (Dev OTP: ${data.devOtp})` : data.message);
                  } catch (err) {
                    setLoginError(err.response?.data?.message || 'Unable to request recovery');
                  }
                }}
                className="w-full min-h-[42px] rounded-xl bg-slate-900 text-white font-bold text-xs"
              >
                Check Recovery / Send OTP
              </button>
              <input type="text" placeholder="OTP, 6-digit 2FA Code, or Host Recovery Secret" value={recOtp} onChange={(e) => setRecOtp(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 text-sm" />
              <input type="password" placeholder="New Strong Password (min 8 chars)" value={recNewPass} onChange={(e) => setRecNewPass(e.target.value)} className="w-full min-h-[44px] px-4 rounded-xl border-2 border-slate-200 text-sm" />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const code = recOtp.trim();
                    const payload = {
                      ...(loginId.includes('@') ? { email: loginId } : { phone: loginId }),
                      ...(/^\d{6}$/.test(code) ? { otp: code, totpCode: code } : { recoverySecret: code }),
                      newPassword: recNewPass
                    };
                    const { data } = await AdminAPI.post('/admin/auth/recovery/confirm', payload);
                    setRecMsg(data.message);
                    setRecoveryMode(false);
                  } catch (err) {
                    setLoginError(err.response?.data?.message || 'Password reset failed');
                  }
                }}
                className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-black text-sm"
              >
                Reset Password &amp; Sign In
              </button>
              <button type="button" onClick={() => setRecoveryMode(false)} className="w-full text-xs font-bold text-slate-500 underline">
                Back to Login
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const primaryTiles = [
    { id: 'orders', label: t.orders, count: stats?.cards?.pendingPickupCount, icon: ShoppingBag },
    { id: 'pos', label: t.pos, icon: Receipt },
    { id: 'products', label: t.products, count: stats?.cards?.lowStockCount ? `${stats.cards.lowStockCount} Low` : null, icon: Plus },
    { id: 'scanner', label: t.scanner, count: stats?.cards?.pendingInvoicesCount, icon: FileScan },
    { id: 'khata', label: t.khata, count: `₹${((stats?.cards?.totalKhataOutstandingPaise || 0) / 100).toFixed(0)}`, icon: BookOpen },
    { id: 'accounting', label: `${t.accounting} & Closing`, count: `₹${((stats?.cards?.todaySalesPaise || 0) / 100).toFixed(0)}`, icon: IndianRupee }
  ];

  const ownerSecondaryTiles = [
    { id: 'store-settings', label: `${t.storeSettings} & UPI`, count: stats?.storeSettings && !isStoreAddressConfigured(stats.storeSettings.address) ? 'Setup' : null, icon: Store },
    { id: 'setup-wizard', label: 'Setup Wizard', count: stats?.storeSettings?.setupWizard?.isCompleted ? 'Ready' : 'Start', icon: Sparkles },
    { id: 'assistant', label: t.assistant, icon: Bot }
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-emerald-900 text-white px-4 sm:px-6 py-4 shadow">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black">{t.portalTitle}</h1>
            <p className="text-xs text-emerald-200">{adminUser.name} ({adminUser.role})</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-emerald-800 rounded-xl px-2.5 min-h-[44px]">
              <Globe className="w-4 h-4 text-emerald-200" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="bg-transparent text-white text-xs font-bold focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">{l.label}</option>
                ))}
              </select>
            </div>

            {/* Instant Home Delivery Toggle */}
            <button
              type="button"
              onClick={handleToggleDelivery}
              className={`min-h-[44px] px-4 rounded-xl font-black text-xs flex items-center gap-2 ${
                stats?.deliveryEnabled ? 'bg-amber-400 text-slate-900' : 'bg-emerald-800 text-emerald-100 border border-emerald-600'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>{t.delivery}: {stats?.deliveryEnabled ? 'ON' : 'OFF (Pickup Only)'}</span>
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
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Store overview">
          <div className="rounded-2xl bg-white border border-emerald-100 p-4 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wide text-slate-500">Today&apos;s sales</p>
            <p className="mt-1 text-2xl font-black text-emerald-800">₹{((stats?.cards?.todaySalesPaise || 0) / 100).toFixed(0)}</p>
            <p className="text-xs font-bold text-slate-500">Cash, UPI and credit</p>
          </div>
          <div className="rounded-2xl bg-white border border-amber-100 p-4 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wide text-slate-500">Orders to prepare</p>
            <p className="mt-1 text-2xl font-black text-amber-700">{stats?.cards?.pendingPickupCount || 0}</p>
            <p className="text-xs font-bold text-slate-500">Pickup and delivery queue</p>
          </div>
          <div className="rounded-2xl bg-white border border-rose-100 p-4 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wide text-slate-500">Low stock</p>
            <p className="mt-1 text-2xl font-black text-rose-700">{stats?.cards?.lowStockCount || 0}</p>
            <p className="text-xs font-bold text-slate-500">Items needing attention</p>
          </div>
          <div className="rounded-2xl bg-white border border-sky-100 p-4 shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wide text-slate-500">Store status</p>
            <p className="mt-1 text-lg font-black text-sky-800">{stats?.deliveryEnabled ? 'Delivery live' : 'Pickup ready'}</p>
            <p className="text-xs font-bold text-slate-500">{stats?.storeSettings && isStoreAddressConfigured(stats.storeSettings.address) ? 'Address configured' : 'Finish store setup'}</p>
          </div>
        </section>

        {/* Daily Operations Tiles */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {primaryTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => setActiveTab(tile.id)}
                className={`p-4 rounded-2xl border-2 text-left transition min-h-[92px] flex flex-col justify-between ${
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

          <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-2.5 rounded-2xl border border-slate-200">
            <span className="text-[11px] font-black uppercase text-slate-500 mr-1">Owner &amp; Business Tools:</span>
            {ownerSecondaryTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => setActiveTab(tile.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                  activeTab === tile.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                <tile.icon className="w-4 h-4" />
                <span>{tile.label}</span>
                {tile.count && <span className="px-1.5 py-0.5 rounded bg-emerald-200 text-emerald-900 text-[10px] font-black">{tile.count}</span>}
              </button>
            ))}
          </div>
        </div>

        {advancedMode && (
          <div className="flex flex-wrap gap-2 bg-white p-3 rounded-2xl border">
            <button type="button" onClick={() => setActiveTab('crm')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'crm' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>Customer CRM</button>
            <button type="button" onClick={() => setActiveTab('accounting')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'accounting' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>P&amp;L + Closing + Pricing History</button>
            <button type="button" onClick={() => setActiveTab('ops')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'ops' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>Suppliers, Rules, Staff, Audits</button>
            <button type="button" onClick={() => setActiveTab('assistant')} className={`px-4 py-2 rounded-xl text-xs font-bold ${activeTab === 'assistant' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>Auto-Pilot &amp; 2FA</button>
          </div>
        )}

        {activeTab === 'orders' && <OrdersPanel orders={orders} onRefresh={refreshAll} />}
        {activeTab === 'products' && <ProductsInventoryPanel products={products} inventoryAnalytics={inventoryAnalytics} onRefresh={refreshAll} />}
        {activeTab === 'scanner' && <InvoiceScannerPanel invoices={invoices} onRefresh={refreshAll} />}
        {activeTab === 'pos' && <PosPanel products={products} settings={stats?.storeSettings} adminUser={adminUser} onSaleCompleted={refreshAll} />}
        {activeTab === 'khata' && <KhataPanel accounts={khataAccounts} onRefresh={refreshAll} />}
        {activeTab === 'crm' && <CrmPanel customers={customers} onRefresh={refreshAll} />}
        {activeTab === 'accounting' && <AccountingAndPricingPanel report={accountingReport} priceHistory={priceHistory} adminUser={adminUser} onRefresh={refreshAll} />}
        {activeTab === 'ops' && <AdvancedOpsPanel settings={stats?.storeSettings} products={products} onRefresh={refreshAll} />}
        {activeTab === 'store-settings' && <StoreSettingsPanel settings={stats?.storeSettings} adminUser={adminUser} onRefresh={refreshAll} />}
        {activeTab === 'setup-wizard' && <SetupWizardPanel settings={stats?.storeSettings} adminUser={adminUser} onRefresh={refreshAll} />}
        {activeTab === 'assistant' && <AiBusinessAssistantPanel settings={stats?.storeSettings} onRefresh={refreshAll} />}
      </main>
    </div>
  );
}
