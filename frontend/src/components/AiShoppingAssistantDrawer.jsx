import React, { useState } from 'react';
import { X, Sparkles, Mic, ShoppingBag, CheckCircle2 } from 'lucide-react';
import API from '../services/api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';

const AiShoppingAssistantDrawer = ({ open, onClose }) => {
  const { addToCart } = useCart();
  const { strings, lang } = useStore();
  const [query, setQuery] = useState('');
  const [budget, setBudget] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [addedDone, setAddedDone] = useState(false);

  if (!open) return null;

  const handleAsk = async (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setAddedDone(false);
    try {
      const { data } = await API.post('/products/ai-assistant', {
        query,
        budgetRupees: budget ? Number(budget) : null
      });
      setResult(data);
    } catch {
      setResult({ reply: 'Unable to reach assistant right now. Please browse categories directly.', matchedItems: [] });
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const rec = new SpeechRecognition();
    rec.lang = lang === 'gu' ? 'gu-IN' : lang === 'en' ? 'en-IN' : 'hi-IN';
    rec.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript || '';
      setQuery(text);
    };
    rec.start();
  };

  const handleConfirmAddAll = async () => {
    if (!result?.matchedItems?.length) return;
    for (const item of result.matchedItems) {
      const { data: prod } = await API.get(`/products/${item.productId}`);
      const variant = prod.variants?.find((v) => v._id === item.variantId) || prod.variants?.[0];
      await addToCart(prod, item.quantity, variant);
    }
    setAddedDone(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full flex flex-col shadow-2xl">
        <div className="p-4 bg-emerald-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-black text-lg">
            <Sparkles className="w-5 h-5" />
            <span>{strings.aiAssistant}</span>
          </div>
          <button type="button" onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-4">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-slate-800 text-sm text-emerald-900 dark:text-emerald-200 font-medium">
            उदाहरण लिखें या बोलें: <strong>"5 kilo chawal, 2 kilo arhar dal aur 1 litre sarso ka tel chahiye"</strong>
          </div>

          <form onSubmit={handleAsk} className="space-y-3">
            <textarea
              rows={3}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="अपनी किराना लिस्ट यहाँ लिखें..."
              className="w-full p-3 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium"
            />
            <div className="flex gap-2">
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="बजट (₹ Optional)"
                className="w-40 p-3 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium"
              />
              <button
                type="button"
                onClick={handleVoiceInput}
                className="min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-bold flex items-center gap-1.5"
              >
                <Mic className="w-4 h-4 text-emerald-600" /> बोलें
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {loading ? 'खोज रहे हैं...' : 'सामान खोजें'}
              </button>
            </div>
          </form>

          {result && (
            <div className="space-y-3 border-t pt-4">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{result.reply}</p>
              {result.matchedItems?.map((it, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-emerald-100 bg-emerald-50/40 dark:bg-slate-800">
                  <div>
                    <div className="font-bold text-sm">{it.name}</div>
                    <div className="text-xs text-slate-500">{it.variantLabel} × {it.quantity}</div>
                  </div>
                  <div className="font-black text-emerald-700">₹{(it.lineTotalPaise / 100).toFixed(0)}</div>
                </div>
              ))}
              {result.unmatchedClauses?.length > 0 && (
                <p className="text-xs text-amber-700 font-semibold">
                  Not found in catalog: {result.unmatchedClauses.join(', ')}
                </p>
              )}
              {result.matchedItems?.length > 0 && !addedDone && (
                <button
                  type="button"
                  onClick={handleConfirmAddAll}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-5 h-5" />
                  Confirm & Add All to Basket (₹{(result.estimatedTotalPaise / 100).toFixed(0)})
                </button>
              )}
              {addedDone && (
                <div className="p-3 rounded-xl bg-emerald-100 text-emerald-900 font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" /> Added to your basket!
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AiShoppingAssistantDrawer;
