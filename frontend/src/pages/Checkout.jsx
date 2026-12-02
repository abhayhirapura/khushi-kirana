import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import API from '../services/api.js';
import AddressForm, { EMPTY_ADDRESS_DRAFT } from '../components/AddressForm.jsx';
import TurnstileWidget from '../components/TurnstileWidget.jsx';
import {
  BUSINESS_CONTACT,
  buildTelUrl,
  buildWhatsAppUrl,
  buildStoreMapsUrl,
  formatStoreAddress,
  isStoreAddressConfigured,
  isValidIndianPhone
} from '@khushi/shared';
import {
  Store,
  Truck,
  ShieldCheck,
  CreditCard,
  Banknote,
  BookOpen,
  CheckCircle2,
  Navigation,
  Phone,
  MessageCircle,
  MapPin,
  QrCode
} from 'lucide-react';

const Checkout = () => {
  const { user, refreshProfile } = useAuth();
  const { cartItems, clearCart, getSubtotalPaise } = useCart();
  const { storeConfig, strings } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  const deliveryEnabled = Boolean(storeConfig?.deliveryConfig?.enabled);
  const pickupSlots = storeConfig?.pickupConfig?.slots || ['Express (15-25 mins)'];
  const deliverySlots = storeConfig?.deliveryConfig?.slots || [];

  const [fulfillmentType, setFulfillmentType] = useState('pickup');
  const [pickupSlot, setPickupSlot] = useState(pickupSlots[0]);
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [familyPickupName, setFamilyPickupName] = useState('');
  const [familyPickupPhone, setFamilyPickupPhone] = useState('');

  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  // Address for optional delivery
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addressDraft, setAddressDraft] = useState(() => ({
    ...EMPTY_ADDRESS_DRAFT,
    recipientName: user?.name || '',
    phone: user?.phone || ''
  }));
  const [saveAddressToProfile, setSaveAddressToProfile] = useState(true);
  const [deliverySlot, setDeliverySlot] = useState(deliverySlots[0] || '');

  const [paymentMethod, setPaymentMethod] = useState('pay_at_store');
  const [couponCode, setCouponCode] = useState(location.state?.couponCode || '');
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const turnstileSiteKey = storeConfig?.securityCapabilities?.turnstileSiteKey || import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
  const contactVerified = Boolean(user && (user.isEmailVerified || user.isPhoneVerified || user.contactVerified));

  // Test-mode payment modal state
  const [testPayModal, setTestPayModal] = useState(null);

  useEffect(() => {
    if (user?.addresses?.length) {
      const def = user.addresses.find((a) => a.isDefault) || user.addresses[0];
      setSelectedAddressId(def._id);
    }
    if (user) {
      setAddressDraft((prev) => ({
        ...prev,
        recipientName: prev.recipientName || user.name || '',
        phone: prev.phone || user.phone || ''
      }));
    }
  }, [user]);

  useEffect(() => {
    if (!deliveryEnabled && fulfillmentType === 'delivery') {
      setFulfillmentType('pickup');
      setPaymentMethod('pay_at_store');
    }
  }, [deliveryEnabled, fulfillmentType]);

  const subtotalPaise = getSubtotalPaise();

  if (cartItems.length === 0 && !testPayModal) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center">
        <p className="font-bold text-lg">Your basket is empty.</p>
      </div>
    );
  }

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!user) {
        setError('Please sign in and verify your email or mobile number before placing an order.');
        setLoading(false);
        navigate('/login?redirect=/checkout');
        return;
      }
      if (!contactVerified) {
        setError(strings.unverifiedOrderNotice || 'Please verify your email or mobile number in Profile before placing an order.');
        setLoading(false);
        return;
      }

      let deliveryAddress = null;
      if (fulfillmentType === 'delivery') {
        const saved = user?.addresses?.find((a) => a._id === selectedAddressId);
        if (saved) {
          deliveryAddress = saved;
        } else {
          const recName = String(addressDraft.recipientName || user?.name || guestName || '').trim();
          const recPhone = String(addressDraft.phone || user?.phone || guestPhone || '').trim();
          if (!recName || !isValidIndianPhone(recPhone)) {
            setError('Please enter recipient name and a valid 10-digit mobile number for delivery.');
            setLoading(false);
            return;
          }
          if (!String(addressDraft.village || addressDraft.mohalla || addressDraft.street || '').trim()) {
            setError('Please enter your Village/Town, Mohalla, or Street for delivery.');
            setLoading(false);
            return;
          }
          if (!String(addressDraft.district || '').trim() || !String(addressDraft.state || '').trim()) {
            setError('Please enter District and State for delivery.');
            setLoading(false);
            return;
          }
          if (!/^\d{6}$/.test(String(addressDraft.zipCode || '').trim())) {
            setError('Please enter a valid 6-digit PIN code for delivery.');
            setLoading(false);
            return;
          }
          deliveryAddress = {
            ...addressDraft,
            recipientName: recName,
            phone: recPhone,
            city: addressDraft.city || addressDraft.village || addressDraft.district,
            street: addressDraft.street || [addressDraft.village, addressDraft.mohalla].filter(Boolean).join(', ')
          };
          if (user && saveAddressToProfile) {
            try {
              await API.post('/auth/addresses', deliveryAddress);
              await refreshProfile();
            } catch {
              // continue checkout even if profile save fails
            }
          }
        }
      }

      // Always revalidate cached prices, stock & store availability before submitting checkout
      const { data: reval } = await API.post('/orders/validate-cart', {
        fulfillmentType,
        items: cartItems.map((it) => ({
          product: it.product._id,
          variantId: it.variantId !== 'default' ? it.variantId : undefined,
          quantity: it.quantity
        }))
      });
      if (!reval.valid) {
        setError(reval.issues?.map((x) => x.reason).join(' • ') || 'Basket items or store availability changed. Please review your basket.');
        setLoading(false);
        return;
      }

      const payload = {
        orderItems: cartItems.map((it) => ({
          product: it.product._id,
          variantId: it.variantId !== 'default' ? it.variantId : undefined,
          quantity: it.quantity
        })),
        fulfillmentType,
        pickupDetails: fulfillmentType === 'pickup' ? {
          slot: pickupSlot,
          scheduledDate,
          familyPickupName,
          familyPickupPhone
        } : undefined,
        deliveryDetails: fulfillmentType === 'delivery' ? {
          address: deliveryAddress,
          slot: deliverySlot
        } : undefined,
        paymentMethod,
        couponCode: couponCode.trim() || undefined,
        redeemLoyaltyPoints: Number(redeemPoints) || 0,
        source: 'web',
        captchaToken,
        idempotencyKey: `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      };

      const { data: createdOrder } = await API.post('/orders', payload);

      if (paymentMethod === 'razorpay') {
        const { data: gw } = await API.post('/payments/razorpay/order', { orderId: createdOrder._id });
        if (gw.mode === 'test') {
          setTestPayModal({ order: createdOrder, gw });
          setLoading(false);
          return;
        }
        // Real Razorpay Checkout if configured in browser
        if (window.Razorpay) {
          const rzp = new window.Razorpay({
            key: gw.keyId,
            amount: gw.amountPaise,
            currency: gw.currency,
            name: 'Khushi Kirana',
            order_id: gw.gatewayOrderId,
            handler: async (resp) => {
              await API.post('/payments/razorpay/verify', {
                orderId: createdOrder._id,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature
              });
              await clearCart();
              if (user) refreshProfile().catch(() => {});
              navigate(`/orders/${createdOrder._id}/tracking`);
            }
          });
          rzp.open();
          setLoading(false);
          return;
        }
      }

      await clearCart();
      if (user) refreshProfile().catch(() => {});
      if (user) {
        navigate(`/orders/${createdOrder._id}/tracking`);
      } else {
        setTestPayModal({ guestConfirmedOrder: createdOrder });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not place order. Please review your basket.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteTestPayment = async () => {
    if (!testPayModal?.order) return;
    setLoading(true);
    try {
      const paymentId = `pay_test_${Date.now()}`;
      const { data: signRes } = await API.post('/payments/razorpay/test-sign', {
        razorpay_order_id: testPayModal.gw.gatewayOrderId,
        razorpay_payment_id: paymentId
      });
      await API.post('/payments/razorpay/verify', {
        orderId: testPayModal.order._id,
        razorpay_order_id: testPayModal.gw.gatewayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signRes.signature
      });
      await clearCart();
      navigate(`/orders/${testPayModal.order._id}/tracking`);
    } catch (err) {
      setError(err.response?.data?.message || 'Test payment verification failed');
    } finally {
      setLoading(false);
    }
  };

  if (testPayModal?.guestConfirmedOrder) {
    const o = testPayModal.guestConfirmedOrder;
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border-2 border-emerald-500 p-8 text-center space-y-4 shadow-lg">
          <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto" />
          <h1 className="text-2xl font-black text-emerald-800">Order Confirmed!</h1>
          <p className="font-bold">Order Number: {o.orderNumber}</p>
          {o.pickupDetails?.pickupOtp && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs font-bold text-emerald-700">PICKUP OTP (Show at Shop)</div>
              <div className="text-3xl font-black tracking-widest text-emerald-900 mt-1">{o.pickupDetails.pickupOtp}</div>
            </div>
          )}
          <p className="text-sm font-bold">Payable Total: ₹{((o.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}</p>
          {o.paymentMethod === 'upi_direct' && o.directUpiDetails?.upiUri && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-2 text-left">
              <div className="text-xs font-black text-amber-900">DIRECT MERCHANT UPI (PENDING VERIFICATION)</div>
              <div className="text-xs">Payee: <strong>{o.directUpiDetails.merchantPayeeName}</strong> ({o.directUpiDetails.merchantUpiId})</div>
              <a href={o.directUpiDetails.upiUri} className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black">
                Open UPI App to Pay ₹{((o.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{strings.checkout}</h1>

      {cartItems.some((it) => it.product?.isSampleInventory) && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 font-bold text-sm">
          Demo Catalogue Notice: Your basket includes sample/demo items with unverified pricing &amp; stock. Real orders are blocked until verified live by the shopkeeper.
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-200 text-red-800 font-bold text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Mandatory Account & Contact Verification Gate */}
          {!user ? (
            <div className="bg-amber-50 dark:bg-slate-900 p-5 rounded-2xl border-2 border-amber-300 space-y-3">
              <h2 className="font-black text-lg text-amber-900">Sign In Required to Place Order</h2>
              <p className="text-xs font-bold text-amber-800">
                To prevent fake orders and protect store inventory, please sign in with Google, verified Email, or Mobile OTP.
              </p>
              <Link to="/login?redirect=/checkout" className="inline-flex min-h-[44px] items-center px-5 rounded-xl bg-emerald-600 text-white font-black text-sm">
                Sign In / Create Verified Account
              </Link>
            </div>
          ) : !contactVerified ? (
            <div className="bg-amber-50 dark:bg-slate-900 p-5 rounded-2xl border-2 border-amber-300 space-y-3">
              <h2 className="font-black text-lg text-amber-900">Contact Verification Required</h2>
              <p className="text-xs font-bold text-amber-800">{strings.unverifiedOrderNotice}</p>
              <Link to="/profile" className="inline-flex min-h-[44px] items-center px-5 rounded-xl bg-emerald-600 text-white font-black text-sm">
                Verify Email in Profile
              </Link>
            </div>
          ) : !user.isPhoneVerified ? (
            <div className="bg-emerald-50 dark:bg-slate-900 p-4 rounded-2xl border border-emerald-200 text-xs font-bold text-emerald-900">
              {strings.pendingApprovalNotice || 'Note: Orders without a verified mobile number may require quick shopkeeper review before packing.'}
            </div>
          ) : null}

          {/* Step 1: Fulfillment Mode (Pickup First!) */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border-2 border-emerald-100 dark:border-slate-800 space-y-4">
            <h2 className="font-black text-lg">{strings.step1Fulfillment}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setFulfillmentType('pickup');
                  if (paymentMethod === 'cod') setPaymentMethod('pay_at_store');
                }}
                className={`p-4 rounded-2xl border-2 text-left flex items-start gap-3 min-h-[80px] ${
                  fulfillmentType === 'pickup' ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30' : 'border-slate-200'
                }`}
              >
                <Store className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-black text-sm">{strings.pickupFromShop}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    No waiting • Pack ready at {storeConfig?.address?.villageOrTown || storeConfig?.storeName || 'store'} (~{storeConfig?.pickupConfig?.expressMinutes || 20} mins)
                  </div>
                </div>
              </button>

              {deliveryEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setFulfillmentType('delivery');
                    if (paymentMethod === 'pay_at_store') setPaymentMethod('cod');
                  }}
                  className={`p-4 rounded-2xl border-2 text-left flex items-start gap-3 min-h-[80px] ${
                    fulfillmentType === 'delivery' ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30' : 'border-slate-200'
                  }`}
                >
                  <Truck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-black text-sm">{strings.homeDelivery}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Free above ₹{((storeConfig.deliveryConfig.freeAbovePaise || 0) / 100).toFixed(0)}
                    </div>
                  </div>
                </button>
              )}
            </div>

            {fulfillmentType === 'pickup' ? (
              <div className="space-y-3 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-bold mb-1">Pickup Date</label>
                    <input
                      type="date"
                      value={scheduledDate}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-bold bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold mb-1">{strings.pickupSlotLabel}</label>
                    <select
                      value={pickupSlot}
                      onChange={(e) => setPickupSlot(e.target.value)}
                      className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-bold bg-white dark:bg-slate-950"
                    >
                      {pickupSlots.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="text-xs font-semibold text-emerald-900 bg-emerald-50 p-3 rounded-xl space-y-2 border border-emerald-200">
                  <div>
                    <strong>{strings.shopAddress}:</strong>{' '}
                    {isStoreAddressConfigured(storeConfig?.address)
                      ? formatStoreAddress(storeConfig?.address)
                      : strings.addressNotConfiguredNotice}
                  </div>
                  <div>
                    Store Hours: {storeConfig?.openingHours?.openTime || '07:00'} – {storeConfig?.openingHours?.closeTime || '21:30'} • Est. Express Ready: ~{storeConfig?.pickupConfig?.expressMinutes || 20} mins
                  </div>
                  {storeConfig?.pickupConfig?.instructions && (
                    <div>Pickup Note: {storeConfig.pickupConfig.instructions}</div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address)) && (
                      <a
                        href={storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold"
                      >
                        <Navigation className="w-3.5 h-3.5" /> {strings.getDirections}
                      </a>
                    )}
                    <a
                      href={buildTelUrl(storeConfig?.phone || BUSINESS_CONTACT.phone)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold"
                    >
                      <Phone className="w-3.5 h-3.5" /> {strings.callShopkeeper}
                    </a>
                    <a
                      href={buildWhatsAppUrl(
                        storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
                        `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, Store Pickup ke liye jaankari chahiye.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-600 text-white font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> {strings.chatOnWhatsapp}
                    </a>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <input
                    type="text"
                    placeholder="Family Member Pickup Name (Optional)"
                    value={familyPickupName}
                    onChange={(e) => setFamilyPickupName(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="Family Member Phone (Optional)"
                    value={familyPickupPhone}
                    onChange={(e) => setFamilyPickupPhone(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                {user?.addresses?.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-black uppercase text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" /> {strings.myAddress}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {user.addresses.map((a) => (
                        <button
                          key={a._id}
                          type="button"
                          onClick={() => setSelectedAddressId(a._id)}
                          className={`p-3 rounded-xl border-2 text-left text-xs space-y-1 transition ${
                            selectedAddressId === a._id
                              ? 'border-emerald-600 bg-emerald-50/70'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="font-black text-emerald-800">{a.label} — {a.recipientName || user.name}</div>
                          <div className="font-semibold text-slate-700">
                            {[a.houseNumber, a.village, a.mohalla, a.street, a.landmark].filter(Boolean).join(', ')}
                          </div>
                          <div className="text-slate-500">{a.district}, {a.state} - {a.zipCode}</div>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAddressId(selectedAddressId ? '' : (user.addresses[0]?._id || ''))}
                      className="text-xs font-black text-emerald-700 underline"
                    >
                      {selectedAddressId ? `+ ${strings.addNewAddress}` : 'Use a Saved Address Instead'}
                    </button>
                  </div>
                )}

                {(!user?.addresses?.length || !selectedAddressId) && (
                  <div className="p-4 rounded-2xl border-2 border-emerald-100 bg-emerald-50/20 space-y-3">
                    <AddressForm
                      value={addressDraft}
                      onChange={setAddressDraft}
                      showFormTag={false}
                      strings={strings}
                    />
                    {user && (
                      <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveAddressToProfile}
                          onChange={(e) => setSaveAddressToProfile(e.target.checked)}
                          className="w-4 h-4 accent-emerald-600"
                        />
                        Save this address to my account for future orders
                      </label>
                    )}
                  </div>
                )}

                {deliverySlots.length > 0 && (
                  <select value={deliverySlot} onChange={(e) => setDeliverySlot(e.target.value)} className="w-full min-h-[48px] px-3 rounded-xl border-2 border-emerald-200 font-bold">
                    {deliverySlots.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
              </div>
            )}
          </div>

          {/* Step 2: Payment Options */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border-2 border-emerald-100 dark:border-slate-800 space-y-3">
            <h2 className="font-black text-lg">{strings.step2Payment}</h2>

            {storeConfig?.paymentSettings?.directUpiEnabled && storeConfig?.paymentSettings?.merchantUpiId && (
              <label className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer min-h-[64px] ${paymentMethod === 'upi_direct' ? 'border-emerald-600 bg-emerald-50/70' : 'border-slate-200'}`}>
                <input type="radio" name="pay" checked={paymentMethod === 'upi_direct'} onChange={() => setPaymentMethod('upi_direct')} className="w-5 h-5 accent-emerald-600 mt-0.5" />
                <QrCode className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-sm block">Direct Merchant UPI (GPay / PhonePe / Paytm — Zero Fee)</span>
                  <span className="text-xs text-slate-600">
                    Pay to <strong>{storeConfig.paymentSettings.merchantPayeeName || 'Khushi Kirana'}</strong> ({storeConfig.paymentSettings.merchantUpiId}). Status remains Pending until shopkeeper verifies bank receipt.
                  </span>
                </div>
              </label>
            )}

            {storeConfig?.paymentSettings?.razorpayEnabled && (
              <label className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer min-h-[60px] ${paymentMethod === 'razorpay' ? 'border-emerald-600 bg-emerald-50/70' : 'border-slate-200'}`}>
                <input type="radio" name="pay" checked={paymentMethod === 'razorpay'} onChange={() => setPaymentMethod('razorpay')} className="w-5 h-5 accent-emerald-600" />
                <CreditCard className="w-5 h-5 text-emerald-600" />
                <span className="font-bold text-sm">{strings.payOnline}</span>
              </label>
            )}

            {fulfillmentType === 'pickup' && (
              <label className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer min-h-[60px] ${paymentMethod === 'pay_at_store' ? 'border-emerald-600 bg-emerald-50/70' : 'border-slate-200'}`}>
                <input type="radio" name="pay" checked={paymentMethod === 'pay_at_store'} onChange={() => setPaymentMethod('pay_at_store')} className="w-5 h-5 accent-emerald-600" />
                <Banknote className="w-5 h-5 text-emerald-600" />
                <span className="font-bold text-sm">{strings.payAtStore}</span>
              </label>
            )}

            {fulfillmentType === 'delivery' && (
              <label className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer min-h-[60px] ${paymentMethod === 'cod' ? 'border-emerald-600 bg-emerald-50/70' : 'border-slate-200'}`}>
                <input type="radio" name="pay" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} className="w-5 h-5 accent-emerald-600" />
                <Banknote className="w-5 h-5 text-emerald-600" />
                <span className="font-bold text-sm">{strings.payOnDelivery}</span>
              </label>
            )}

            {user?.khataApproved && (
              <label className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer min-h-[60px] ${paymentMethod === 'khata' ? 'border-emerald-600 bg-emerald-50/70' : 'border-slate-200'}`}>
                <input type="radio" name="pay" checked={paymentMethod === 'khata'} onChange={() => setPaymentMethod('khata')} className="w-5 h-5 accent-emerald-600" />
                <BookOpen className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="font-bold text-sm block">{strings.addToKhata}</span>
                  <span className="text-xs text-slate-500">
                    Available limit: ₹{(((user.khataCreditLimitPaise || 0) - (user.khataBalancePaise || 0)) / 100).toFixed(0)}
                  </span>
                </div>
              </label>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 space-y-4 h-fit">
          <h2 className="text-lg font-black">{strings.step3Summary} ({cartItems.length})</h2>
          <div className="space-y-2 max-h-52 overflow-y-auto text-sm">
            {cartItems.map((it, idx) => (
              <div key={idx} className="flex justify-between gap-2">
                <span className="truncate">{it.product?.name} ({it.variantLabel}) × {it.quantity}</span>
                <span className="font-bold shrink-0">₹{(((it.unitPricePaise ?? it.product?.sellingPricePaise) * it.quantity) / 100).toFixed(0)}</span>
              </div>
            ))}
          </div>

          <input
            type="text"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="Coupon Code"
            className="w-full min-h-[44px] px-3 rounded-xl border text-sm font-bold uppercase"
          />

          {user?.loyaltyPoints > 0 && (
            <label className="block text-xs font-bold">
              Redeem Loyalty Points (Available: {user.loyaltyPoints})
              <input
                type="number"
                min={0}
                max={user.loyaltyPoints}
                value={redeemPoints}
                onChange={(e) => setRedeemPoints(e.target.value)}
                className="w-full mt-1 min-h-[40px] px-3 rounded-xl border"
              />
            </label>
          )}

          <div className="border-t pt-3 flex justify-between text-lg font-black">
            <span>Subtotal</span>
            <span>₹{(subtotalPaise / 100).toFixed(2)}</span>
          </div>

          <TurnstileWidget siteKey={turnstileSiteKey} onVerify={setCaptchaToken} />

          <button
            type="submit"
            disabled={loading || !user || !contactVerified}
            className="w-full min-h-[54px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-base shadow-lg"
          >
            {loading ? 'Processing...' : strings.orderNow}
          </button>

          <div className="flex items-center gap-2 text-xs text-emerald-700 font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Exact price & stock verified by server before confirmation.</span>
          </div>
        </div>
      </form>

      {/* Explicit Test Mode Payment Verification Modal */}
      {testPayModal?.gw && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border-2 border-emerald-500">
            <h3 className="text-xl font-black text-emerald-700">Razorpay Test Mode Verification</h3>
            <p className="text-sm text-slate-600">
              Payment Gateway is running in <strong>TEST MODE</strong>. Order <strong>{testPayModal.order.orderNumber}</strong> for{' '}
              <strong>₹{(testPayModal.gw.amountPaise / 100).toFixed(2)}</strong> awaits signature verification.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleCompleteTestPayment}
                disabled={loading}
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 text-white font-black"
              >
                Complete Test Payment
              </button>
              <button
                type="button"
                onClick={() => navigate(`/orders/${testPayModal.order._id}/tracking`)}
                className="min-h-[48px] px-4 rounded-xl border font-bold"
              >
                Pay Later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Checkout;
