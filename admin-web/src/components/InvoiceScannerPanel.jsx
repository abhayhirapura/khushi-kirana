import React, { useState } from 'react';
import AdminAPI from '../api.js';
import { FileScan, Upload, Mic, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react';

export default function InvoiceScannerPanel({ invoices, onRefresh }) {
  const [documentType, setDocumentType] = useState('kachha_bill');
  const [supplierName, setSupplierName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [rawText, setRawText] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const handleScan = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      const form = new FormData();
      form.append('documentType', documentType);
      if (supplierName) form.append('supplierName', supplierName);
      if (invoiceNumber) form.append('invoiceNumber', invoiceNumber);
      if (rawText) form.append('rawText', rawText);
      if (file) form.append('file', file);

      const { data } = await AdminAPI.post('/admin/invoices/scan', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setMsg(`Extracted ${data.items?.length || 0} line(s) — Status: ${data.status}`);
      setRawText('');
      setFile(null);
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Scan failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVoicePurchase = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setRawText('50 kilo Kali Much chawal aaya hai, 75 rupaye kilo ke hisaab se.');
      setDocumentType('voice_voucher');
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'hi-IN';
    rec.onresult = (ev) => {
      setDocumentType('voice_voucher');
      setRawText(ev.results[0]?.[0]?.transcript || '');
    };
    rec.start();
  };

  const handleApply = async (id) => {
    setMsg('');
    try {
      await AdminAPI.post(`/admin/invoices/${id}/apply`, { createMissingProducts: true, applyPricing: true });
      setMsg('Invoice applied to inventory & pricing updated!');
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Could not apply invoice');
    }
  };

  const handleRollback = async (id) => {
    if (!window.confirm('Rollback stock and prices from this invoice?')) return;
    await AdminAPI.post(`/admin/invoices/${id}/rollback`);
    setMsg('Invoice rolled back!');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleScan} className="bg-white rounded-2xl border-2 border-emerald-100 p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-black flex items-center gap-2">
            <FileScan className="w-5 h-5 text-emerald-600" /> Universal AI Invoice, Kachha Bill & Voice Entry
          </h2>
          <button
            type="button"
            onClick={handleVoicePurchase}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-sm flex items-center gap-1.5"
          >
            <Mic className="w-4 h-4" /> Voice Purchase Entry
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={documentType} onChange={(e) => setDocumentType(e.target.value)} className="min-h-[44px] px-3 rounded-xl border font-bold">
            <option value="kachha_bill">Kachha Bill / Local Slip</option>
            <option value="gst_invoice">Printed GST Invoice</option>
            <option value="handwritten">Handwritten Notebook Bill</option>
            <option value="csv_excel">Excel / CSV Sheet</option>
            <option value="voice_voucher">Voice Purchase Voucher</option>
          </select>
          <input type="text" placeholder="Supplier Name" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} className="min-h-[44px] px-3 rounded-xl border" />
          <input type="text" placeholder="Bill / Invoice #" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className="min-h-[44px] px-3 rounded-xl border" />
        </div>

        <textarea
          rows={4}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={'Paste bill lines or Hindi/Gujarati/English text, e.g.:\nKali Much Rice | 50 | kg | 75 | 3750\nToor Dal | 25 | kg | 132 | 3300'}
          className="w-full p-3 rounded-xl border-2 border-emerald-100 font-mono text-sm"
        />

        <div className="flex flex-wrap items-center gap-3">
          <label className="min-h-[44px] px-4 rounded-xl border-2 border-dashed border-emerald-300 flex items-center gap-2 text-sm font-bold cursor-pointer">
            <Upload className="w-4 h-4 text-emerald-600" />
            <span>{file ? file.name : 'Upload Bill Image / CSV / Excel'}</span>
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
          </label>
          <button type="submit" disabled={loading} className="min-h-[48px] px-6 rounded-xl bg-emerald-600 text-white font-black">
            {loading ? 'Scanning...' : 'Scan & Validate Bill'}
          </button>
        </div>

        {msg && <p className="text-sm font-bold text-emerald-800 bg-emerald-50 p-3 rounded-xl">{msg}</p>}
      </form>

      {/* Review Queue & History */}
      <div className="space-y-3">
        {invoices.map((inv) => (
          <div key={inv._id} className="bg-white rounded-2xl border-2 border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap justify-between gap-2 border-b pb-2">
              <div>
                <span className="font-black">{inv.supplierNameRaw}</span> • <span className="text-xs font-mono">{inv.invoiceNumber}</span>
                <div className="text-xs text-slate-500">
                  Type: {inv.documentType} • GST ITC Valid: {inv.isTaxInvoiceValidForITC ? 'Yes' : 'No (Internal Record)'}
                </div>
              </div>
              <div className="text-right">
                <span className="px-2.5 py-1 rounded-full text-xs font-black bg-slate-100 uppercase">{inv.status}</span>
                <div className="font-black text-emerald-700 mt-1">₹{((inv.computedTotalPaise || 0) / 100).toFixed(2)}</div>
              </div>
            </div>

            {inv.duplicateOf && (
              <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Duplicate invoice detected — blocked from double-stocking!
              </div>
            )}

            <div className="space-y-1 text-xs">
              {(inv.items || []).map((line) => (
                <div key={line._id} className={`p-2 rounded-lg flex justify-between ${line.isProhibited ? 'bg-red-50 text-red-700' : line.needsReview ? 'bg-amber-50' : 'bg-slate-50'}`}>
                  <span>
                    <strong>{line.extractedName}</strong> — {line.quantity} {line.unit} @ ₹{(line.purchaseRatePaise / 100).toFixed(2)}
                    {line.reviewReason && <em className="ml-2 text-amber-700">({line.reviewReason})</em>}
                  </span>
                  <span>Conf: {Math.round((line.confidence || 0) * 100)}%</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {inv.status === 'pending_review' && !inv.duplicateOf && (
                <button type="button" onClick={() => handleApply(inv._id)} className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Approve & Update Stock + Prices
                </button>
              )}
              {inv.status === 'approved_applied' && (
                <button type="button" onClick={() => handleRollback(inv._id)} className="min-h-[44px] px-4 rounded-xl border-2 border-red-200 text-red-600 font-bold text-sm flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" /> Rollback Stock & Prices
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
