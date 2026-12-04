import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { Heart, Star, Plus, Minus, Scale, Package } from 'lucide-react';

const ProductCard = ({ product }) => {
  const { cartItems, addToCart, updateCartItem, toggleWishlist, isInWishlist } = useCart();
  const { strings, lowBandwidth, lang, compareIds, toggleCompare } = useStore();

  const variants = product.variants?.length ? product.variants : [];
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [imageSrc, setImageSrc] = useState(product.image || '/images/household.svg');
  const activeVariant = variants[selectedVariantIdx] || null;

  const variantId = activeVariant?._id || 'default';
  const sellingRupees = activeVariant ? activeVariant.price : product.price;
  const mrpRupees = activeVariant ? activeVariant.mrp : product.mrp;
  const discountPct = activeVariant ? activeVariant.discountPercent : product.discountPercent;
  const inStock = activeVariant ? activeVariant.inStock : product.inStock;
  const availableUnits = activeVariant?.availableUnits ?? null;

  const cartItem = cartItems.find(
    (item) => item.product?._id === product._id && (item.variantId || 'default') === String(variantId)
  );
  const quantityInCart = cartItem ? cartItem.quantity : 0;
  const isFav = isInWishlist(product._id);
  const isCompared = compareIds.includes(product._id);
  const canIncrease = availableUnits === null || quantityInCart < availableUnits;

  // Unit price hint (e.g. ₹88/kg)
  const unitHint = activeVariant && (product.baseUnit === 'g' || product.baseUnit === 'ml')
    ? `₹${Math.round((sellingRupees / (activeVariant.baseUnitQty / 1000)))} / ${product.baseUnit === 'g' ? 'kg' : 'L'}`
    : null;

  return (
    <article data-testid="product-card" className="flex flex-col justify-between rounded-2xl border-2 border-emerald-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:shadow-md transition overflow-hidden">
      <div className="relative">
        {discountPct > 0 && (
          <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-600 text-white">
            {discountPct}% OFF
          </span>
        )}
        {product.isSampleInventory && (
          <span className="absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-bold">
            {strings.sampleCatalogBadge}
          </span>
        )}
        <div className="absolute top-2 right-2 z-10 flex gap-1">
          <button
            type="button"
            onClick={() => toggleCompare(product._id)}
            title="Compare"
            aria-label="Compare product"
            className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center border shadow-sm ${
              isCompared ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white/95 text-slate-500 border-slate-200'
            }`}
          >
            <Scale className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-label="Wishlist"
            className="min-w-[40px] min-h-[40px] rounded-full bg-white/95 text-slate-400 hover:text-red-500 border border-slate-200 flex items-center justify-center shadow-sm"
          >
            <Heart className={`w-4 h-4 ${isFav ? 'text-red-500 fill-current' : ''}`} />
          </button>
        </div>

        <Link to={`/products/${product._id}`} className="block bg-emerald-50/40 dark:bg-slate-950/40 h-44 flex items-center justify-center p-4">
          {lowBandwidth ? (
            <div className="flex flex-col items-center text-emerald-700">
              <Package className="w-12 h-12 mb-1" />
              <span className="text-xs font-bold">{product.subcategory || product.category}</span>
            </div>
          ) : (
            <img
              src={imageSrc}
              alt={product.name}
              className="max-h-full max-w-full object-contain rounded-lg"
              loading="lazy"
              decoding="async"
              onError={() => {
                if (imageSrc !== '/images/household.svg') setImageSrc('/images/household.svg');
              }}
            />
          )}
        </Link>
      </div>

      <div className="p-4 flex flex-col flex-grow gap-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
          <span className="truncate">{product.subcategory || product.category}</span>
          <span className="flex items-center text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">
            <Star className="w-3.5 h-3.5 fill-current mr-1" />
            {(product.ratings || 4.5).toFixed(1)}
          </span>
        </div>

        <Link to={`/products/${product._id}`} className="block">
          <h3 className="font-extrabold text-slate-900 dark:text-white text-base leading-snug line-clamp-2 hover:text-emerald-700">
            {product.name}
          </h3>
          {product.localNames?.[0] && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5 truncate">
              {product.localNames[0]}
            </p>
          )}
        </Link>

        {/* Pack Size / Loose Quantity Selector */}
        {variants.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {variants.slice(0, 4).map((v, idx) => (
              <button
                key={v._id || v.label}
                type="button"
                onClick={() => setSelectedVariantIdx(idx)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border min-h-[34px] transition ${
                  idx === selectedVariantIdx
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50/60 text-slate-700 border-emerald-200 hover:border-emerald-500'
                }`}
              >
                {lang === 'hi' && v.labelHi ? v.labelHi : v.label}
              </button>
            ))}
          </div>
        )}

        {/* Customer-safe current retail price + MRP only */}
        <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-black text-slate-900 dark:text-white">₹{sellingRupees}</span>
              {mrpRupees > sellingRupees && (
                <span className="text-xs text-slate-400 line-through font-semibold">₹{mrpRupees}</span>
              )}
            </div>
            {unitHint && <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{unitHint}</span>}
          </div>

          {!inStock ? (
            <span className="px-3 py-2 rounded-xl bg-slate-100 text-slate-500 font-bold text-xs min-h-[44px] flex items-center">
              {strings.outOfStock}
            </span>
          ) : quantityInCart > 0 ? (
            <div className="flex items-center bg-emerald-600 text-white rounded-xl overflow-hidden min-h-[44px]">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => updateCartItem(product._id, quantityInCart - 1, variantId)}
                className="px-3 h-[44px] hover:bg-emerald-700 font-bold"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-3 font-black text-sm">{quantityInCart}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!canIncrease}
                onClick={() => updateCartItem(product._id, quantityInCart + 1, variantId)}
                className="px-3 h-[44px] hover:bg-emerald-700 font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(product, 1, activeVariant)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition"
            >
              + {strings.addToCart}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
