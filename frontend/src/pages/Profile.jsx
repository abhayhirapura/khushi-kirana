import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import API from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import AddressForm, { EMPTY_ADDRESS_DRAFT } from '../components/AddressForm.jsx';
import { History, MapPin, Heart, BookOpen, RefreshCw, Plus, Trash2, Edit2, Star, Phone, LocateFixed } from 'lucide-react';

const Profile = () => {
  const { user, refreshProfile, sendEmailVerification, verifyEmailCode } = useAuth();
  const { wishlist, addToCart } = useCart();
  const { strings } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  const initialTab = new URLSearchParams(location.search).get('tab') || 'orders';
  const [tab, setTab] = useState(initialTab);
  const [orders, setOrders] = useState([]);
  const [khata, setKhata] = useState(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');

  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressDraft, setAddressDraft] = useState(() => ({
    ...EMPTY_ADDRESS_DRAFT,
    recipientName: user?.name || '',
    phone: user?.phone || ''
  }));
  const [addressMsg, setAddressMsg] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  useEffect(() => {
    setTab(new URLSearchParams(location.search).get('tab') || 'orders');
  }, [location.search]);

  useEffect(() => {
    if (!user) return;
    setAddressDraft((prev) => ({
      ...prev,
      recipientName: prev.recipientName || user.name || '',
      phone: prev.phone || user.phone || ''
    }));
    API.get('/orders/myorders').then(({ data }) => setOrders(data || [])).catch(() => {});
    API.get('/products/khata/me').then(({ data }) => setKhata(data)).catch(() => {});
  }, [user]);

  const handleRepeatOrder = async (order) => {
    for (const item of order.orderItems || []) {
      try {
        const { data: prod } = await API.get(`/products/${item.product}`);
        const variant = prod.variants?.find((v) => v._id === item.variantId) || prod.variants?.[0];
        await addToCart(prod, item.quantity, variant);
      } catch {
        // skip unavailable product
      }
    }
    navigate('/cart');
  };

  const resetAddressForm = () => {
    setEditingAddressId(null);
    setAddressDraft({
      ...EMPTY_ADDRESS_DRAFT,
      recipientName: user?.name || '',
      phone: user?.phone || ''
    });
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setAddressMsg('');
    setSavingAddr(true);
    try {
      const payload = {
        ...addressDraft,
        city: addressDraft.city || addressDraft.village || addressDraft.district
      };
      if (editingAddressId) {
        await API.put(`/auth/addresses/${editingAddressId}`, payload);
        setAddressMsg('Address updated successfully.');
      } else {
        await API.post('/auth/addresses', payload);
        setAddressMsg('New address saved.');
      }
      resetAddressForm();
      await refreshProfile();
    } catch (err) {
      setAddressMsg(err.response?.data?.message || 'Could not save address');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleEditAddress = (addr) => {
    setEditingAddressId(addr._id);
    setAddressMsg('');
    setAddressDraft({
      ...EMPTY_ADDRESS_DRAFT,
      ...addr
    });
  };

  const handleSetDefaultAddress = async (addrId) => {
    await API.patch(`/auth/addresses/${addrId}/default`);
    await refreshProfile();
  };

  const handleDeleteAddress = async (addrId) => {
    await API.delete(`/auth/addresses/${addrId}`);
    if (editingAddressId === addrId) resetAddressForm();
    await refreshProfile();
  };

  if (!user) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-black text-emerald-700">{user.customerCode}</span>
          <h1 className="text-2xl font-black">{user.name}</h1>
          <p className="text-sm text-slate-500">{[user.phone, user.email].filter(Boolean).join(' • ')}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${user.isEmailVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {user.isEmailVerified ? (strings.emailVerifiedBadge || 'Email Verified') : 'Email Unverified'}
            </span>
            <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${user.isPhoneVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
              {user.isPhoneVerified ? (strings.phoneVerifiedBadge || 'Mobile Verified') : 'Mobile Unverified'}
            </span>
          </div>
          {!user.isEmailVerified && user.email && (
            <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <div className="text-xs font-bold text-amber-900">Verify your email to unlock instant checkout:</div>
              {verifyMsg && <div className="text-xs font-bold text-emerald-800">{verifyMsg}</div>}
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="6-digit code"
                  className="min-h-[38px] px-3 rounded-lg border text-xs font-bold w-36"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await verifyEmailCode(user.email, verifyCode);
                      setVerifyCode('');
                      setVerifyMsg('Email verified successfully!');
                    } catch (err) {
                      setVerifyMsg(err.response?.data?.message || 'Verification failed');
                    }
                  }}
                  className="min-h-[38px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-black"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const r = await sendEmailVerification(user.email);
                      setVerifyMsg(r.devEmailCode ? `${r.message} (Dev: ${r.devEmailCode})` : r.message);
                    } catch (err) {
                      setVerifyMsg(err.response?.data?.message || 'Could not send email');
                    }
                  }}
                  className="min-h-[38px] px-3 rounded-lg border border-amber-300 text-xs font-bold text-amber-900"
                >
                  Send Code
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="flex gap-4 text-center">
          <div className="px-4 py-2 rounded-2xl bg-emerald-50">
            <div className="text-xs font-bold text-slate-500">Loyalty Points</div>
            <div className="text-xl font-black text-emerald-700">{user.loyaltyPoints || 0}</div>
          </div>
          {user.khataApproved && (
            <div className="px-4 py-2 rounded-2xl bg-amber-50">
              <div className="text-xs font-bold text-slate-500">Khata Balance</div>
              <div className="text-xl font-black text-amber-700">₹{((user.khataBalancePaise || 0) / 100).toFixed(0)}</div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'orders', label: strings.myOrders, icon: History },
          { id: 'addresses', label: strings.myAddress || 'Saved Addresses', icon: MapPin },
          { id: 'wishlist', label: 'Wishlist', icon: Heart },
          { id: 'khata', label: 'Digital Khata', icon: BookOpen }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] px-4 rounded-xl font-bold text-sm flex items-center gap-2 border-2 ${
              tab === t.id ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-emerald-100 text-slate-700'
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <p className="p-6 bg-white rounded-2xl border font-bold text-slate-500">No orders placed yet.</p>
          ) : (
            orders.map((o) => (
              <div key={o._id} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border-2 border-emerald-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-black text-lg">{o.orderNumber}</div>
                  <div className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleString()} • {o.fulfillmentType.toUpperCase()}</div>
                  <div className="text-sm font-bold text-emerald-700 mt-1">
                    {o.fulfillmentStatus.replace(/_/g, ' ').toUpperCase()} • ₹{((o.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRepeatOrder(o)}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-sm flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-4 h-4" /> {strings.repeatOrder}
                  </button>
                  <Link
                    to={`/orders/${o._id}/tracking`}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center"
                  >
                    View / OTP
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-5 rounded-2xl border-2 border-emerald-100 space-y-3">
            <h2 className="font-black text-lg flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-600" />
              {editingAddressId ? strings.changeAddress : strings.addNewAddress}
            </h2>
            {addressMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                {addressMsg}
              </div>
            )}
            <AddressForm
              value={addressDraft}
              onChange={setAddressDraft}
              onSubmit={handleSaveAddress}
              onCancel={editingAddressId ? resetAddressForm : null}
              submitLabel={editingAddressId ? 'Update Address' : 'Save Address'}
              strings={strings}
              submitting={savingAddr}
            />
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h3 className="font-black text-base text-slate-700">{strings.myAddress} ({user.addresses?.length || 0})</h3>
            {(user.addresses || []).length === 0 ? (
              <p className="p-4 rounded-2xl bg-white border font-semibold text-sm text-slate-500">
                No saved delivery addresses yet. Add your village/town address using the form.
              </p>
            ) : (
              (user.addresses || []).map((a) => (
                <div
                  key={a._id}
                  className={`bg-white dark:bg-slate-900 p-4 rounded-2xl border-2 space-y-2 ${
                    a.isDefault ? 'border-emerald-500' : 'border-emerald-100'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-lg">{a.label}</span>
                      {a.isDefault && (
                        <span className="text-[11px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                          <Star className="w-3 h-3 fill-current" /> Default
                        </span>
                      )}
                      {a.locationSource === 'gps' && (
                        <span className="text-[11px] font-bold bg-sky-50 text-sky-700 px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                          <LocateFixed className="w-3 h-3" /> GPS
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditAddress(a)}
                        aria-label="Edit Address"
                        className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(a._id)}
                        aria-label="Delete Address"
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-sm font-black">{a.recipientName || user.name}</div>
                  <div className="text-xs font-bold text-slate-600 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    {a.phone || user.phone}
                    {a.alternatePhone ? ` • Alt: ${a.alternatePhone}` : ''}
                  </div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {[a.houseNumber, a.village, a.mohalla, a.street, a.landmark].filter(Boolean).join(', ')}
                  </p>
                  <p className="text-xs text-slate-500">
                    {[a.postOffice && `PO: ${a.postOffice}`, a.tehsil && `Tehsil: ${a.tehsil}`, a.district, a.state]
                      .filter(Boolean)
                      .join(', ')}{' '}
                    - <span className="font-black text-slate-700">{a.zipCode}</span>
                  </p>
                  {a.deliveryInstructions && (
                    <p className="text-xs text-emerald-700 font-semibold">Note: {a.deliveryInstructions}</p>
                  )}
                  {!a.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultAddress(a._id)}
                      className="text-xs font-black text-emerald-700 hover:underline pt-1"
                    >
                      Set as Default
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {wishlist.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}

      {tab === 'khata' && (
        <div className="bg-white p-6 rounded-2xl border-2 border-emerald-100 space-y-4">
          {!user.khataApproved ? (
            <p className="font-bold text-slate-600">Digital Khata is available only for customers approved by the shopkeeper.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-6 font-bold">
                <div>Outstanding: <span className="text-red-600">₹{((khata?.account?.khataBalancePaise || 0) / 100).toFixed(2)}</span></div>
                <div>Credit Limit: <span className="text-emerald-700">₹{((khata?.account?.khataCreditLimitPaise || 0) / 100).toFixed(2)}</span></div>
              </div>
              <div className="space-y-2">
                {(khata?.entries || []).map((e) => (
                  <div key={e._id} className="flex justify-between p-3 rounded-xl bg-slate-50 text-sm">
                    <div>
                      <div className="font-bold">{e.note || e.entryType}</div>
                      <div className="text-xs text-slate-500">{new Date(e.createdAt).toLocaleString()}</div>
                    </div>
                    <div className={`font-black ${e.direction === 'debit' ? 'text-red-600' : 'text-emerald-700'}`}>
                      {e.direction === 'debit' ? '+' : '-'}₹{(e.amountPaise / 100).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Profile;
