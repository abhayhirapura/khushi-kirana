import React, { useState } from 'react';
import AdminAPI from '../api.js';
import { BookOpen, Users, BarChart3, Bot, Shield, Download, RotateCcw, Check } from 'lucide-react';

export function KhataPanel({ accounts, onRefresh }) {
  const [repayAmt, setRepayAmt] = useState({});
  const [msg, setMsg] = useState('');

  const handleRepay = async (customerId) => {
    const rupees = Number(repayAmt[customerId] || 0);
    if (rupees <= 0) return;
    await AdminAPI.post(`/admin/khata/${customerId}/repay`, {
      amountPaise: Math.round(rupees * 100),
      method: 'repayment_cash'
    });
    setMsg('Repayment recorded on append-only ledger!');
    setRepayAmt({ ...repayAmt, [customerId]: '' });
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black flex items-center gap-2"><BookOpen className="w-5 h-5 text-emerald-600" /> Digital Khata (ग्राहकों का हिसाब)</h2>
      {msg && <p className="p-3 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-sm">{msg}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {accounts.map((c) => (
          <div key={c._id} className="bg-white p-4 rounded-2xl border-2 border-emerald-100 space-y-3">
            <div className="flex justify-between">
              <div>
                <div className="font-black">{c.name}</div>
                <div className="text-xs text-slate-500">{c.phone} • {c.customerCode}</div>
              </div>
              <div className="text-right">
                <div className="text-lg font-black text-red-600">₹{((c.khataBalancePaise || 0) / 100).toFixed(2)}</div>
                <div className="text-xs text-slate-500">Limit: ₹{((c.khataCreditLimitPaise || 0) / 100).toFixed(0)}</div>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Repayment ₹"
                value={repayAmt[c._id] || ''}
                onChange={(e) => setRepayAmt({ ...repayAmt, [c._id]: e.target.value })}
                className="flex-1 min-h-[40px] px-3 rounded-xl border text-sm"
              />
              <button type="button" onClick={() => handleRepay(c._id)} className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm">
                Receive Cash
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CrmPanel({ customers, onRefresh }) {
  const handleApproveKhata = async (c) => {
    const limit = window.prompt('Set Credit Limit in ₹:', String((c.khataCreditLimitPaise || 500000) / 100));
    if (limit === null) return;
    await AdminAPI.put(`/admin/customers/${c._id}`, {
      khataApproved: true,
      khataCreditLimitPaise: Math.round(Number(limit) * 100)
    });
    onRefresh();
  };

  const handleToggleBlock = async (c) => {
    const nextBlocked = !c.isBlocked;
    const reason = nextBlocked
      ? (window.prompt(`Reason to block ${c.name}:`, 'Fake orders / abuse') ?? null)
      : 'Unblocked by shopkeeper';
    if (reason === null) return;
    await AdminAPI.post(`/admin/customers/${c._id}/block`, { blocked: nextBlocked, reason });
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-black flex items-center gap-2"><Users className="w-5 h-5 text-emerald-600" /> Customer CRM</h2>
      <div className="bg-white rounded-2xl border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Customer</th>
              <th className="p-3">Verification</th>
              <th className="p-3">Orders</th>
              <th className="p-3">Total Spend</th>
              <th className="p-3">Khata Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c._id} className={`border-t ${c.isBlocked ? 'bg-red-50/50' : ''}`}>
                <td className="p-3"><div className="font-bold">{c.name} {c.isBlocked && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-600 text-white">BLOCKED</span>}</div><div className="text-xs text-slate-500">{c.phone || c.email} • {c.customerCode}</div></td>
                <td className="p-3 text-xs font-bold">
                  {c.isEmailVerified ? 'Email ✓ ' : 'Email ✗ '}• {c.isPhoneVerified ? 'Mobile ✓' : 'Mobile ✗'}
                </td>
                <td className="p-3">{c.totalOrders}</td>
                <td className="p-3 font-bold">₹{((c.totalSpendPaise || 0) / 100).toFixed(0)}</td>
                <td className="p-3">{c.khataApproved ? `Approved (₹${((c.khataCreditLimitPaise || 0) / 100).toFixed(0)})` : 'Not Approved'}</td>
                <td className="p-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleApproveKhata(c)} className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-xs border border-emerald-200">
                    Manage Khata
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleBlock(c)}
                    className={`px-3 py-1.5 rounded-lg font-bold text-xs border ${c.isBlocked ? 'bg-slate-100 text-slate-800 border-slate-300' : 'bg-red-50 text-red-700 border-red-200'}`}
                  >
                    {c.isBlocked ? 'Unblock' : 'Block'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AccountingAndPricingPanel({ report, priceHistory, adminUser, onRefresh }) {
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState('Electricity');
  const [expAmt, setExpAmt] = useState('');
  const [closingData, setClosingData] = useState(null);
  const [reconciliationData, setReconciliationData] = useState(null);
  const [actualCash, setActualCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [closingMsg, setClosingMsg] = useState('');

  const loadDailyClosing = async () => {
    try {
      const [closingRes, recRes] = await Promise.all([
        AdminAPI.get('/admin/accounting/daily-closing'),
        AdminAPI.get('/admin/payments/reconciliation').catch(() => ({ data: null }))
      ]);
      const data = closingRes.data;
      setClosingData(data);
      if (recRes?.data) {
        setReconciliationData(recRes.data);
      }
      if (actualCash === '' && data?.breakdown?.expectedDrawerCashPaise !== undefined) {
        setActualCash((data.breakdown.expectedDrawerCashPaise / 100).toFixed(0));
      }
    } catch (err) {
      setClosingMsg(err.response?.data?.message || 'Unable to load daily closing');
    }
  };

  const loadPaymentReconciliation = async () => {
    try {
      const { data } = await AdminAPI.get('/admin/payments/reconciliation');
      setReconciliationData(data);
    } catch (err) {
      setClosingMsg(err.response?.data?.message || 'Unable to load payment reconciliation');
    }
  };

  const handleRecordDailyClose = async (e) => {
    e.preventDefault();
    setClosingMsg('');
    try {
      const { data } = await AdminAPI.post('/admin/accounting/daily-close', {
        expectedDrawerCashPaise: closingData?.breakdown?.expectedDrawerCashPaise || 0,
        actualDrawerCashPaise: Math.round((Number(actualCash) || 0) * 100),
        notes: closingNotes
      });
      setClosingMsg(`Daily closing saved. Cash variance: ₹${(data.variancePaise / 100).toFixed(2)}`);
      onRefresh();
    } catch (err) {
      setClosingMsg(err.response?.data?.message || 'Failed to record daily closing');
    }
  };

  const handleRunDiskBackup = async () => {
    setClosingMsg('');
    try {
      const { data } = await AdminAPI.post('/admin/backup/run', { label: 'owner-ui' });
      setClosingMsg(`Backup snapshot saved on server: ${data.filename}`);
    } catch (err) {
      setClosingMsg(err.response?.data?.message || 'Backup snapshot failed (Owner role required)');
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    await AdminAPI.post('/admin/expenses', {
      title: expTitle,
      category: expCat,
      amountPaise: Math.round(Number(expAmt) * 100)
    });
    setExpTitle('');
    setExpAmt('');
    onRefresh();
  };

  const handleDownloadBackup = async () => {
    const { data } = await AdminAPI.get('/admin/backup/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khushi-kirana-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = async (endpoint, filename) => {
    try {
      const { data } = await AdminAPI.get(endpoint, { responseType: 'blob' });
      const blob = new Blob([data], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setClosingMsg(err.response?.data?.message || `Failed to export ${filename}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2 className="text-lg font-black flex items-center gap-2"><BarChart3 className="w-5 h-5 text-emerald-600" /> Accounting, P&amp;L &amp; Pricing Engine</h2>
        <div className="flex flex-wrap gap-2">
          {[
            ['/admin/accounting/export/orders.csv', 'khushi-kirana-orders.csv', 'Orders CSV'],
            ['/admin/accounting/export/inventory.csv', 'khushi-kirana-inventory.csv', 'Inventory CSV'],
            ['/admin/accounting/export/khata.csv', 'khushi-kirana-khata.csv', 'Khata CSV'],
            ['/admin/accounting/export/purchases.csv', 'khushi-kirana-purchases.csv', 'Purchases CSV']
          ].map(([ep, fn, label]) => (
            <button
              key={ep}
              type="button"
              onClick={() => handleDownloadCsv(ep, fn)}
              className="min-h-[40px] px-3 rounded-xl border font-bold text-xs flex items-center gap-1.5 bg-white hover:bg-slate-50"
            >
              <Download className="w-4 h-4" /> {label}
            </button>
          ))}
          {adminUser?.role === 'owner' && (
            <>
              <button type="button" onClick={handleDownloadBackup} className="min-h-[40px] px-3 rounded-xl bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5">
                <Download className="w-4 h-4" /> Full Backup JSON
              </button>
              <button type="button" onClick={handleRunDiskBackup} className="min-h-[40px] px-3 rounded-xl bg-emerald-700 text-white font-bold text-xs">
                Save Server Snapshot
              </button>
            </>
          )}
        </div>
      </div>

      {/* Daily Closing Reconciliation (Cash Drawer + UPI + Khata) */}
      <div className="bg-white p-5 rounded-2xl border-2 border-emerald-100 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-black text-base text-slate-900">Daily Closing &amp; Cash Drawer Reconciliation (आज का हिसाब मिलान)</h3>
            <p className="text-xs text-slate-500">Compare expected counter cash vs actual drawer count at closing time.</p>
          </div>
          <button type="button" onClick={loadDailyClosing} className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white font-black text-xs">
            {closingData ? 'Refresh Today Summary' : "Load Today's Closing Summary"}
          </button>
        </div>

        {closingMsg && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">{closingMsg}</div>}

        {closingData && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border"><div className="text-slate-500 font-bold">Cash Sales</div><div className="text-base font-black">₹{((closingData.breakdown?.cashPaise || 0) / 100).toFixed(0)}</div></div>
              <div className="p-3 rounded-xl bg-slate-50 border"><div className="text-slate-500 font-bold">UPI Confirmed</div><div className="text-base font-black text-emerald-700">₹{((((closingData.breakdown?.directUpiPaidPaise || 0) + (closingData.breakdown?.counterUpiPaise || 0))) / 100).toFixed(0)}</div></div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200"><div className="text-amber-800 font-bold">Pending UPI Verification</div><div className="text-base font-black text-amber-800">₹{((closingData.breakdown?.directUpiPendingPaise || 0) / 100).toFixed(0)}</div></div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><div className="text-emerald-800 font-bold">Expected Drawer Cash</div><div className="text-base font-black text-emerald-900">₹{((closingData.breakdown?.expectedDrawerCashPaise || 0) / 100).toFixed(0)}</div></div>
            </div>
            <form onSubmit={handleRecordDailyClose} className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                required
                placeholder="Actual Drawer Cash ₹"
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
                className="w-44 min-h-[40px] px-3 rounded-xl border text-sm font-bold"
              />
              <input
                type="text"
                placeholder="Closing notes (optional)"
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                className="flex-1 min-h-[40px] px-3 rounded-xl border text-sm"
              />
              <button type="submit" className="min-h-[40px] px-4 rounded-xl bg-slate-900 text-white font-black text-xs">
                Close &amp; Audit Day
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="bg-white p-5 rounded-3xl border space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-black text-base">Payment History &amp; UPI Reconciliation</h3>
            <p className="text-xs text-slate-500">Auditable ledger of Direct Merchant UPI confirmations (with bank UTR) and cash settlements.</p>
          </div>
          <button type="button" onClick={loadPaymentReconciliation} className="min-h-[40px] px-4 rounded-xl bg-slate-900 text-white font-black text-xs">
            {reconciliationData ? 'Refresh Payment Ledger' : 'Load Payment History'}
          </button>
        </div>

        {reconciliationData && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><div className="text-emerald-800 font-bold">Total Captured</div><div className="text-base font-black text-emerald-900">₹{((reconciliationData.summary?.totalCapturedPaise || 0) / 100).toFixed(2)}</div></div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200"><div className="text-rose-800 font-bold">Refunded</div><div className="text-base font-black text-rose-900">₹{((reconciliationData.summary?.totalRefundedPaise || 0) / 100).toFixed(2)}</div></div>
              <div className="p-3 rounded-xl bg-slate-50 border"><div className="text-slate-600 font-bold">Net Settled</div><div className="text-base font-black text-slate-900">₹{((reconciliationData.summary?.netSettledOrPendingPaise || 0) / 100).toFixed(2)}</div></div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200"><div className="text-amber-800 font-bold">Failed</div><div className="text-base font-black text-amber-900">{reconciliationData.summary?.failedCount || 0}</div></div>
            </div>
            <div className="overflow-x-auto max-h-64 overflow-y-auto border rounded-2xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold sticky top-0">
                  <tr>
                    <th className="p-2.5">Order #</th>
                    <th className="p-2.5">Method</th>
                    <th className="p-2.5">UTR / Payment Ref</th>
                    <th className="p-2.5">Amount</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(reconciliationData.transactions || []).length === 0 ? (
                    <tr><td colSpan={6} className="p-3 text-center text-slate-500">No payment transactions recorded yet.</td></tr>
                  ) : (
                    reconciliationData.transactions.map((t) => (
                      <tr key={t._id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold">{t.order?.orderNumber || '-'}</td>
                        <td className="p-2.5 uppercase font-mono">{t.gateway}</td>
                        <td className="p-2.5 font-mono">{t.gatewayPaymentId || '-'}</td>
                        <td className="p-2.5 font-black">₹{((t.amountPaise || 0) / 100).toFixed(2)}</td>
                        <td className="p-2.5 font-bold text-emerald-700">{t.status}</td>
                        <td className="p-2.5 text-slate-500">{new Date(t.createdAt).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {report && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border"><div className="text-xs text-slate-500 font-bold">Net Revenue</div><div className="text-xl font-black text-emerald-700">₹{(report.revenue.netRevenuePaise / 100).toFixed(0)}</div></div>
          <div className="bg-white p-4 rounded-2xl border"><div className="text-xs text-slate-500 font-bold">COGS</div><div className="text-xl font-black">₹{(report.profitability.cogsPaise / 100).toFixed(0)}</div></div>
          <div className="bg-white p-4 rounded-2xl border"><div className="text-xs text-slate-500 font-bold">Gross Profit</div><div className="text-xl font-black text-emerald-700">₹{(report.profitability.grossProfitPaise / 100).toFixed(0)}</div></div>
          <div className="bg-white p-4 rounded-2xl border"><div className="text-xs text-slate-500 font-bold">Net Profit Estimate</div><div className="text-xl font-black text-blue-700">₹{(report.profitability.netProfitEstimatePaise / 100).toFixed(0)}</div></div>
        </div>
      )}

      <form onSubmit={handleAddExpense} className="bg-white p-4 rounded-2xl border flex flex-wrap gap-3 items-center">
        <span className="font-bold text-sm">Record Business Expense:</span>
        <select value={expCat} onChange={(e) => setExpCat(e.target.value)} className="min-h-[40px] px-3 rounded-xl border text-sm font-bold">
          {['Rent', 'Electricity', 'Salary', 'Transport', 'Packaging', 'Maintenance', 'Other'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="text" required placeholder="Expense Description" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} className="flex-1 min-h-[40px] px-3 rounded-xl border text-sm" />
        <input type="number" required placeholder="Amount ₹" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} className="w-32 min-h-[40px] px-3 rounded-xl border text-sm" />
        <button type="submit" className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm">Add Expense</button>
      </form>

      {/* Price History & Exception Queue */}
      <div className="bg-white p-5 rounded-2xl border space-y-3">
        <h3 className="font-black">Automated Price Changes & Exception Review</h3>
        {priceHistory.slice(0, 15).map((ph) => (
          <div key={ph._id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 text-xs">
            <div>
              <strong>{ph.product?.name || 'Product'}</strong>: ₹{(ph.previousSellingPricePaise / 100).toFixed(0)} → ₹{(ph.newSellingPricePaise / 100).toFixed(0)} ({ph.changePercent}%)
              <span className="ml-2 px-2 py-0.5 rounded bg-slate-200 font-bold uppercase">{ph.status}</span>
            </div>
            <div className="flex gap-2">
              {ph.status === 'pending_approval' && (
                <button type="button" onClick={async () => { await AdminAPI.post(`/admin/pricing/history/${ph._id}/approve`); onRefresh(); }} className="px-3 py-1 rounded bg-emerald-600 text-white font-bold flex items-center gap-1">
                  <Check className="w-3 h-3" /> Approve
                </button>
              )}
              {ph.status === 'published' && (
                <button type="button" onClick={async () => { await AdminAPI.post(`/admin/pricing/history/${ph._id}/rollback`); onRefresh(); }} className="px-3 py-1 rounded border border-red-300 text-red-600 font-bold flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" /> Rollback
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AiBusinessAssistantPanel({ settings, onRefresh }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [twoFaSetup, setTwoFaSetup] = useState(null);
  const [twoFaCode, setTwoFaCode] = useState('');

  const handleAsk = async (e) => {
    e.preventDefault();
    const { data } = await AdminAPI.post('/admin/ai-assistant', { question });
    setAnswer(data);
  };

  const toggleAutoPilot = async (key) => {
    await AdminAPI.put('/admin/settings', {
      autoPilotConfig: { ...settings.autoPilotConfig, [key]: !settings.autoPilotConfig?.[key] }
    });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border-2 border-emerald-100 space-y-3">
        <h2 className="text-lg font-black flex items-center gap-2"><Bot className="w-5 h-5 text-emerald-600" /> AI Shopkeeper Business Assistant (बोलकर काम करें)</h2>
        <div className="flex flex-wrap gap-2">
          {['Aaj kitni sale hui?', 'Kaunsa saman khatam hone wala hai?', 'Kis customer ka udhaar pending hai?', 'Kitne orders packing mein hain?'].map((q) => (
            <button key={q} type="button" onClick={() => setQuestion(q)} className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
              {q}
            </button>
          ))}
        </div>
        <form onSubmit={handleAsk} className="flex gap-2">
          <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask any business question..." className="flex-1 min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-medium" />
          <button type="submit" className="min-h-[48px] px-6 rounded-xl bg-emerald-600 text-white font-black">Ask</button>
        </form>
        {answer && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-950">
            {answer.answer}
          </div>
        )}
      </div>

      {/* Auto-Pilot & Security Controls */}
      {settings?.autoPilotConfig && (
        <div className="bg-white p-5 rounded-2xl border space-y-3">
          <h3 className="font-black">AI Auto-Pilot Automation Settings</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {Object.entries(settings.autoPilotConfig)
              .filter(([, val]) => typeof val === 'boolean')
              .map(([key, val]) => (
                <label key={key} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm font-bold cursor-pointer">
                  <span>{key}</span>
                  <input type="checkbox" checked={val} onChange={() => toggleAutoPilot(key)} className="w-5 h-5 accent-emerald-600" />
                </label>
              ))}
          </div>
        </div>
      )}

      {/* Admin 2FA Setup */}
      <div className="bg-white p-5 rounded-2xl border space-y-3">
        <h3 className="font-black flex items-center gap-2"><Shield className="w-5 h-5 text-emerald-600" /> Two-Factor Authentication (2FA)</h3>
        {!twoFaSetup ? (
          <button type="button" onClick={async () => { const { data } = await AdminAPI.post('/admin/auth/2fa/setup'); setTwoFaSetup(data); }} className="min-h-[44px] px-4 rounded-xl bg-slate-900 text-white font-bold text-sm">
            Setup Authenticator 2FA
          </button>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="font-mono bg-slate-100 p-2 rounded">Secret: {twoFaSetup.secret}</p>
            <div className="flex gap-2">
              <input type="text" placeholder="6-digit code" value={twoFaCode} onChange={(e) => setTwoFaCode(e.target.value)} className="min-h-[44px] px-3 rounded-xl border font-bold" />
              <button type="button" onClick={async () => { await AdminAPI.post('/admin/auth/2fa/enable', { code: twoFaCode }); alert('2FA Enabled!'); setTwoFaSetup(null); }} className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold">
                Verify & Enable
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
