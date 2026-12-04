import React, { useEffect, useState } from 'react';
import { ALLOWED_SUBCATEGORIES } from '@khushi/shared';
import API from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import CategoryList from '../components/CategoryList.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import {
  Store,
  Clock,
  Sparkles,
  CheckCircle2,
  Send,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Scale,
  X
} from 'lucide-react';

const Home = ({ searchQuery, onOpenAssistant }) => {
  const { strings, storeConfig, compareIds, clearCompare, recentlyViewed } = useStore();
  const { addToCart } = useCart();

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [slowLoading, setSlowLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [sort, setSort] = useState('');
  const [qualityGrade, setQualityGrade] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  // Missing item request
  const [requestName, setRequestName] = useState('');
  const [requestMsg, setRequestMsg] = useState('');

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const onSync = () => setRefreshTick((t) => t + 1);
    window.addEventListener('kk:catalog-sync', onSync);
    return () => window.removeEventListener('kk:catalog-sync', onSync);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [category, subcategory, searchQuery, sort, qualityGrade, inStockOnly]);

  useEffect(() => {
    let slowTimer;
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setSlowLoading(false);
        slowTimer = setTimeout(() => setSlowLoading(true), 5000);
        const params = { page, limit: 16 };
        if (category) params.category = category;
        if (subcategory) params.subcategory = subcategory;
        if (searchQuery) params.search = searchQuery;
        if (sort) params.sort = sort;
        if (qualityGrade) params.qualityGrade = qualityGrade;
        if (inStockOnly) params.inStockOnly = 'true';

        setLoadError('');
        const { data } = await API.get('/products', { params });
        setProducts(data.items || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        setLoadError(err?.response?.data?.message || strings.networkErrorTitle || 'Unable to load products');
        setProducts([]);
      } finally {
        clearTimeout(slowTimer);
        setLoading(false);
      }
    };

    const timer = setTimeout(fetchProducts, 150);
    return () => clearTimeout(timer);
  }, [page, category, subcategory, searchQuery, sort, qualityGrade, inStockOnly, refreshTick]);

  const handleCategoryChange = (cat) => {
    setCategory(cat);
    setSubcategory('');
  };

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!requestName.trim()) return;
    setRequestMsg('');
    try {
      await API.post('/products/requests', { requestedItemName: requestName });
      setRequestMsg('धन्यवाद! आपकी मांग दुकानदार तक पहुंचा दी गई है।');
      setRequestName('');
    } catch (err) {
      setRequestMsg(err.response?.data?.message || 'Unable to submit request');
    }
  };

  const comparedProducts = products.filter((p) => compareIds.includes(p._id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {/* Pickup-First Hero */}
      {!category && !searchQuery && (
        <section className="rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-emerald-800 text-white p-6 sm:p-10 shadow-lg">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="md:col-span-2 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 text-xs font-black tracking-wide">
                <Store className="w-4 h-4 text-emerald-200" />
                <span>{strings.pickupBadge}</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black leading-tight">{strings.tagline}</h1>
              <p className="text-sm sm:text-base text-emerald-100 font-semibold max-w-xl">
                {strings.subTagline}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href="#kirana-catalog"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-white text-emerald-800 font-black text-sm flex items-center shadow hover:bg-emerald-50"
                >
                  {strings.shopByCategory}
                </a>
                <button
                  type="button"
                  onClick={onOpenAssistant}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-900/60 border border-white/25 text-white font-bold text-sm flex items-center gap-2 hover:bg-emerald-900"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{strings.aiAssistant}</span>
                </button>
                {storeConfig?.apkDownloadUrl && (
                  <a
                    href={storeConfig.apkDownloadUrl}
                    download="khushi-kirana-customer.apk"
                    type="application/vnd.android.package-archive"
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-300 text-emerald-950 font-black text-sm flex items-center gap-2 hover:bg-amber-200"
                  >
                    Download Android App (.apk)
                  </a>
                )}
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur rounded-2xl p-5 border border-white/20 space-y-2.5 text-sm">
              <div className="flex items-center gap-2 font-black text-emerald-100">
                <Clock className="w-5 h-5" />
                <span>{strings.expressPickupLabel}</span>
              </div>
              <p className="text-xs text-emerald-50 font-medium">
                {strings.pickupStepsHint}
              </p>
              <div className="pt-2 border-t border-white/15 text-xs font-bold text-amber-200">
                {strings.couponBannerHint}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Category & Subcategory Selection */}
      <section id="kirana-catalog" className="space-y-4">
        {storeConfig?.inventoryMode === 'demo_preview' && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-xs sm:text-sm font-bold flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{strings.sampleCatalogBadge || 'Demo Catalogue'}:</strong>{' '}
              Sample prices &amp; stock are displayed for catalogue preview only. Real orders are prevented until live shopkeeper inventory is verified.
            </span>
          </div>
        )}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">{strings.shopByCategory}</h2>
          <span className="text-xs font-bold text-slate-600" aria-live="polite">
            {loading ? (strings.loading || 'Loading…') : `${pagination.total} ${strings.itemsAvailable}`}
          </span>
        </div>
        <CategoryList selectedCategory={category} onSelectCategory={handleCategoryChange} />

        {category && ALLOWED_SUBCATEGORIES[category] && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSubcategory('')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                subcategory === '' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              All {category}
            </button>
            {ALLOWED_SUBCATEGORIES[category].map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSubcategory(sub)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                  subcategory === sub ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Simple Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-emerald-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-emerald-600 mr-1" />
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-emerald-50/40 dark:bg-slate-800 text-sm font-bold max-w-full"
          >
            <option value="">{strings.popularFirst}</option>
            <option value="price_low">{strings.priceLowHigh}</option>
            <option value="price_high">{strings.priceHighLow}</option>
            <option value="discount">{strings.highestDiscount}</option>
            <option value="rating">{strings.topRated}</option>
          </select>

          <select
            aria-label="Quality grade"
            value={qualityGrade}
            onChange={(e) => setQualityGrade(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-emerald-50/40 dark:bg-slate-800 text-sm font-bold max-w-full"
          >
            <option value="">{strings.allGrades}</option>
            <option value="Standard">Standard</option>
            <option value="Premium">Premium</option>
            <option value="Economy">Economy</option>
          </select>

          <label className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-sm font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            <span>{strings.inStockOnly}</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => {
            if (products.length >= 2) {
              products.slice(0, 3).forEach((p) => addToCart(p, 1, p.variants?.[0]));
            }
          }}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs flex items-center gap-1.5 hover:bg-emerald-100"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{strings.rationBaskets}: Quick Fill Essentials</span>
        </button>
      </section>

      {/* Product Comparison Strip */}
      {comparedProducts.length >= 2 && (
        <section className="bg-white dark:bg-slate-900 border-2 border-emerald-500 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 font-black text-emerald-700">
              <Scale className="w-5 h-5" />
              <span>Product Comparison ({comparedProducts.length})</span>
            </div>
            <button type="button" onClick={clearCompare} className="text-xs font-bold text-red-600 flex items-center gap-1">
              <X className="w-4 h-4" /> Clear
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            {comparedProducts.map((cp) => (
              <div key={cp._id} className="p-3 rounded-xl bg-emerald-50/50 dark:bg-slate-800">
                <div className="font-bold line-clamp-1">{cp.name}</div>
                <div className="text-xs text-slate-500">{cp.brand} • {cp.qualityGrade}</div>
                <div className="font-black text-emerald-700 mt-1">₹{cp.price}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Product Grid */}
      {loading && products.length === 0 ? (
        <div
          className="space-y-4"
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label="Loading product catalog"
        >
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-bold text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
            {slowLoading
              ? 'The shop is waking up. Your catalog is still loading…'
              : 'Loading real products, prices, and stock…'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[...Array(8)].map((_, idx) => (
              <div key={idx} className="catalog-skeleton" aria-hidden="true">
                <div className="catalog-skeleton-image" />
                <div className="catalog-skeleton-line catalog-skeleton-line-wide" />
                <div className="catalog-skeleton-line" />
                <div className="catalog-skeleton-pills"><span /><span /><span /></div>
                <div className="catalog-skeleton-footer"><span /><span /></div>
              </div>
            ))}
          </div>
          {slowLoading && (
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="min-h-[44px] px-5 rounded-xl border-2 border-emerald-300 text-emerald-800 dark:text-emerald-200 font-black"
            >
              {strings.retry || 'Try again'}
            </button>
          )}
        </div>
      ) : loadError ? (
        <div className="bg-red-50 dark:bg-slate-900 rounded-2xl p-8 text-center border-2 border-red-200 space-y-3">
          <p className="text-lg font-bold text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="min-h-[44px] px-6 rounded-xl bg-red-600 text-white font-bold"
          >
            {strings.retry || 'Retry'}
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-10 text-center border-2 border-dashed border-emerald-200">
          <p className="text-lg font-bold text-slate-700 dark:text-slate-200">{strings.noItemsFound}</p>
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setSubcategory('');
              setQualityGrade('');
              setInStockOnly(false);
            }}
            className="mt-4 min-h-[44px] px-6 rounded-xl bg-emerald-600 text-white font-bold"
          >
            {strings.viewAllItems}
          </button>
        </div>
      ) : (
        <div className="relative">
          {loading && (
            <div className="absolute inset-x-0 -top-3 z-10 flex justify-center pointer-events-none">
              <span className="rounded-full bg-white/95 px-4 py-1.5 text-xs font-black text-emerald-800 shadow-md dark:bg-slate-900/95 dark:text-emerald-200">
                Updating catalog…
              </span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="min-h-[44px] px-4 rounded-xl border-2 border-emerald-200 font-bold disabled:opacity-40 flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          <span className="font-bold text-sm">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="min-h-[44px] px-4 rounded-xl border-2 border-emerald-200 font-bold disabled:opacity-40 flex items-center gap-1"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && !category && !searchQuery && (
        <section className="space-y-3 pt-4">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">Recently Viewed</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentlyViewed.slice(0, 4).map((rp) => (
              <ProductCard key={rp._id} product={rp} />
            ))}
          </div>
        </section>
      )}

      {/* Missing Item Product Request */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-emerald-100 dark:border-slate-800 p-6">
        <h3 className="text-lg font-black text-slate-900 dark:text-white">{strings.missingItemHeading}</h3>
        <form onSubmit={handleRequestSubmit} className="mt-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={requestName}
            onChange={(e) => setRequestName(e.target.value)}
            placeholder="जैसे: काली मूंछ चावल 5 किलो या कोई खास मसाला..."
            className="flex-1 min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-emerald-50/30 dark:bg-slate-950 font-medium"
          />
          <button
            type="submit"
            className="min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" /> {strings.sendRequest}
          </button>
        </form>
        {requestMsg && <p className="mt-2 text-sm font-bold text-emerald-700">{requestMsg}</p>}
      </section>
    </div>
  );
};

export default Home;
