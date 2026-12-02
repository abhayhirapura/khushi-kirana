import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../services/api.js';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { ArrowLeft, Star, ShoppingBasket, ShieldCheck, MessageCircle, Phone } from 'lucide-react';
import { BUSINESS_CONTACT, buildTelUrl, buildWhatsAppUrl } from '@khushi/shared';

const ProductDetail = () => {
  const { id } = useParams();
  const { addToCart } = useCart();
  const { addRecentlyViewed, strings, lang, storeConfig } = useStore();
  const { user } = useAuth();

  const [product, setProduct] = useState(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [activeImage, setActiveImage] = useState('');
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [alertDone, setAlertDone] = useState(false);

  useEffect(() => {
    setLoading(true);
    API.get(`/products/${id}`)
      .then(({ data }) => {
        setProduct(data);
        setActiveImage(data.image || '/images/kirana-default.svg');
        addRecentlyViewed(data);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="max-w-5xl mx-auto p-8 text-center font-bold">Loading product...</div>;
  }
  if (!product) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center">
        <p className="font-bold text-lg">Product not found</p>
        <Link to="/" className="text-emerald-700 font-bold underline mt-3 inline-block">Back to Store</Link>
      </div>
    );
  }

  const variants = product.variants?.length ? product.variants : [];
  const activeVariant = variants[selectedVariantIdx] || null;
  const price = activeVariant ? activeVariant.price : product.price;
  const mrp = activeVariant ? activeVariant.mrp : product.mrp;
  const inStock = activeVariant ? activeVariant.inStock : product.inStock;

  const submitReview = async (e) => {
    e.preventDefault();
    setReviewMsg('');
    try {
      await API.post(`/products/${product._id}/reviews`, { rating, comment });
      setReviewMsg('Review saved!');
      const { data } = await API.get(`/products/${id}`);
      setProduct(data);
      setComment('');
    } catch (err) {
      setReviewMsg(err.response?.data?.message || 'Only verified purchasers can review');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700 min-h-[44px]">
        <ArrowLeft className="w-4 h-4" /> Back to Kirana Store
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border-2 border-emerald-100 dark:border-slate-800 shadow-sm">
        <div className="space-y-3">
          <div className="bg-emerald-50/40 dark:bg-slate-950/40 rounded-2xl p-6 flex items-center justify-center min-h-[300px]">
            <img
              src={activeImage || product.image || '/images/kirana-default.svg'}
              onError={(e) => { e.currentTarget.src = '/images/kirana-default.svg'; }}
              alt={product.name}
              className="max-h-72 object-contain rounded-xl"
            />
          </div>
          {product.images?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {[product.image, ...product.images.filter((im) => im && im !== product.image)].map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 ${activeImage === imgUrl ? 'border-emerald-600' : 'border-slate-200'}`}
                >
                  <img src={imgUrl} onError={(e) => { e.currentTarget.src = '/images/kirana-default.svg'; }} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{product.category} • {product.subcategory}</span>
            <span className="flex items-center text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg">
              <Star className="w-4 h-4 fill-current mr-1" /> {(product.ratings || 4.5).toFixed(1)} ({product.numReviews || 0})
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{product.name}</h1>
          {product.isSampleInventory && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
              <span>{strings.sampleCatalogBadge || 'Demo Data'}</span>
              <span>• Sample price &amp; inventory (not valid for real orders until verified)</span>
            </div>
          )}
          {product.localNames?.length > 0 && (
            <p className="text-sm font-bold text-emerald-700">{product.localNames.join(' • ')}</p>
          )}
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{product.description}</p>

          {variants.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-black uppercase text-slate-500">Select Pack Size / Weight</span>
              <div className="flex flex-wrap gap-2">
                {variants.map((v, idx) => (
                  <button
                    key={v._id || v.label}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm border-2 ${
                      idx === selectedVariantIdx
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50/50 text-slate-800 border-emerald-200'
                    }`}
                  >
                    {lang === 'hi' && v.labelHi ? v.labelHi : v.label} — ₹{v.price}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 flex items-baseline gap-3">
            <span className="text-3xl font-black text-slate-900 dark:text-white">₹{price}</span>
            {mrp > price && <span className="text-base text-slate-400 line-through font-bold">MRP ₹{mrp}</span>}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <input
              type="number"
              min={1}
              max={50}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-20 min-h-[48px] px-3 rounded-xl border-2 border-emerald-200 font-black text-center"
            />
            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product, qty, activeVariant)}
              className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-black flex items-center justify-center gap-2"
            >
              <ShoppingBasket className="w-5 h-5" />
              <span>{inStock ? strings.addToCart : strings.outOfStock}</span>
            </button>
          </div>

          {!inStock && user && (
            <button
              type="button"
              disabled={alertDone}
              onClick={async () => {
                await API.post(`/products/${product._id}/stock-alert`);
                setAlertDone(true);
              }}
              className="w-full min-h-[44px] rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-900 font-bold text-sm"
            >
              {alertDone ? 'Alert saved — we will notify you when back in stock!' : 'Notify Me When Back in Stock'}
            </button>
          )}

          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-slate-800 text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{product.storageInstructions}</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={buildWhatsAppUrl(
                storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
                `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, mujhe "${product.name}"${activeVariant ? ` (${activeVariant.label})` : ''} ke baare mein jaankari chahiye.`
              )}
              target="_blank"
              rel="noreferrer"
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Ask on WhatsApp
            </a>
            <a
              href={buildTelUrl(storeConfig?.phone || BUSINESS_CONTACT.phone)}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-sm flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4" /> {strings.callShopkeeper}
            </a>
          </div>
        </div>
      </div>

      {/* Out-of-stock or similar alternatives */}
      {product.alternatives?.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-black">Similar Available Kirana Items</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {product.alternatives.map((alt) => (
              <ProductCard key={alt._id} product={alt} />
            ))}
          </div>
        </section>
      )}

      {/* Verified Reviews */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-6 border-2 border-emerald-100 dark:border-slate-800 space-y-4">
        <h2 className="text-xl font-black">Customer Reviews</h2>
        {user && (
          <form onSubmit={submitReview} className="flex flex-col sm:flex-row gap-3 pb-4 border-b">
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="min-h-[44px] px-3 rounded-xl border font-bold">
              {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} Stars</option>)}
            </select>
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write your verified purchase feedback..."
              className="flex-1 min-h-[44px] px-4 rounded-xl border"
            />
            <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white font-bold">Submit</button>
          </form>
        )}
        {reviewMsg && <p className="text-sm font-bold text-emerald-700">{reviewMsg}</p>}
        <div className="space-y-3">
          {(product.reviews || []).map((r) => (
            <div key={r._id} className="p-3 rounded-xl bg-emerald-50/40 dark:bg-slate-800">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{r.user?.name || 'Verified Customer'}</span>
                <span className="text-amber-600">{r.rating} ★</span>
              </div>
              <p className="text-sm mt-1">{r.comment}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default ProductDetail;
