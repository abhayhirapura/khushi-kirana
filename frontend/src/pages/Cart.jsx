import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { Trash2, ShoppingBasket, ArrowRight, Plus, Minus, Tag } from 'lucide-react';

const Cart = () => {
  const { cartItems, updateCartItem, removeFromCart, getSubtotalPaise, getMrpSavingsPaise } = useCart();
  const { strings } = useStore();
  const navigate = useNavigate();

  const [couponCode, setCouponCode] = useState('');

  const subtotalPaise = getSubtotalPaise();
  const mrpSavingsPaise = getMrpSavingsPaise();

  if (cartItems.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 text-center">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-10 shadow-sm space-y-4">
          <ShoppingBasket className="w-16 h-16 text-emerald-300 mx-auto" />
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">{strings.emptyCart}</h1>
          <p className="text-sm text-slate-500">Add grains, pulses, oils, spices, or household essentials to your basket.</p>
          <Link
            to="/"
            className="inline-flex items-center justify-center min-h-[48px] px-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black"
          >
            {strings.startShopping}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{strings.cart}</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {cartItems.map((item) => {
            if (!item.product) return null;
            const unitPaise = item.unitPricePaise ?? item.product.sellingPricePaise;
            const variantId = item.variantId || 'default';
            const selectedVariant = item.product.variants?.find((variant) => String(variant._id) === String(variantId));
            const availableUnits = selectedVariant?.availableUnits ?? null;
            const canIncrease = availableUnits === null || item.quantity < availableUnits;
            return (
              <div
                key={`${item.product._id}-${variantId}`}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border-2 border-emerald-100 dark:border-slate-800"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <img src={item.product.image} alt={item.product.name} className="w-16 h-16 rounded-xl object-contain bg-emerald-50 p-1 shrink-0" />
                  <div className="min-w-0">
                    <Link to={`/products/${item.product._id}`} className="font-extrabold text-slate-900 dark:text-white hover:text-emerald-700 line-clamp-1">
                      {item.product.name}
                    </Link>
                    <p className="text-xs font-bold text-emerald-700">{item.variantLabel || 'Standard'}</p>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-200 mt-0.5">
                      ₹{(unitPaise / 100).toFixed(0)} × {item.quantity} = ₹{((unitPaise * item.quantity) / 100).toFixed(0)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <div className="flex items-center bg-emerald-600 text-white rounded-xl overflow-hidden min-h-[44px]">
                    <button
                      type="button"
                      onClick={() => updateCartItem(item.product._id, item.quantity - 1, variantId)}
                      className="px-3 h-[44px] hover:bg-emerald-700"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-3 font-black">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={!canIncrease}
                      onClick={() => updateCartItem(item.product._id, item.quantity + 1, variantId)}
                      className="px-3 h-[44px] hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => removeFromCart(item.product._id, variantId)}
                    className="min-w-[44px] min-h-[44px] rounded-xl text-red-600 hover:bg-red-50 flex items-center justify-center"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-6 space-y-4 h-fit">
          <h2 className="text-lg font-black">{strings.billSummary}</h2>

          <div>
            <label className="text-xs font-bold text-slate-500 flex items-center gap-1 mb-1">
              <Tag className="w-3.5 h-3.5" /> Coupon (KHUSHI10, RATION50)
            </label>
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="KHUSHI10"
              className="w-full min-h-[44px] px-3 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-emerald-50/30 dark:bg-slate-950 font-bold uppercase"
            />
          </div>

          <div className="space-y-2 text-sm border-t pt-3">
            <div className="flex justify-between">
              <span className="text-slate-600">{strings.itemsTotal}</span>
              <span className="font-bold">₹{(subtotalPaise / 100).toFixed(2)}</span>
            </div>
            {mrpSavingsPaise > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>MRP Savings</span>
                <span>-₹{(mrpSavingsPaise / 100).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>{strings.pickupFree}</span>
            </div>
          </div>

          <div className="border-t pt-3 flex justify-between text-lg font-black">
            <span>{strings.itemsTotal}</span>
            <span>₹{(subtotalPaise / 100).toFixed(2)}</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Final payable amount, coupons & stock are verified securely on the server at checkout.
          </p>

          <button
            type="button"
            onClick={() => navigate('/checkout', { state: { couponCode } })}
            className="w-full min-h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base flex items-center justify-center gap-2 shadow"
          >
            <span>{strings.checkout}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Cart;
