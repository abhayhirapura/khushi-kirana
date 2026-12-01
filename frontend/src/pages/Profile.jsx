import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import API from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import { History, MapPin, Heart, BookOpen, RefreshCw, Plus, Trash2 } from 'lucide-react';

const Profile = () => {
  const { user, refreshProfile } = useAuth();
  const { wishlist, addToCart } = useCart();
  const { strings } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  const initialTab = new URLSearchParams(location.search).get('tab') || 'orders';
  const [tab, setTab] = useState(initialTab);
  const [orders, setOrders] = useState([]);
  const [khata, setKhata] = useState(null);

  const [village, setVillage] = useState('');
  const [mohalla, setMohalla] = useState('');
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [zipCode, setZipCode] = useState('302021');

  useEffect(() => {
    setTab(new URLSearchParams(location.search).get('tab') || 'orders');
  }, [location.search]);

  useEffect(() => {
    if (!user) return;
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

  const handleAddAddress = async (e) => {
    e.preventDefault();
    await API.post('/auth/addresses', { village, mohalla, street, landmark, zipCode, city: 'Jaipur', district: 'Jaipur', state: 'Rajasthan' });
    setVillage('');
    setMohalla('');
    setStreet('');
    setLandmark('');
    await refreshProfile();
  };

  const handleDeleteAddress = async (addrId) => {
    await API.delete(`/auth/addresses/${addrId}`);
    await refreshProfile();
  };

  if (!user) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-black text-emerald-700">{user.customerCode}</span>
          <h1 className="text-2xl font-black">{user.name}</h1>
          <p className="text-sm text-slate-500">{user.phone || user.email}</p>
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
          { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleAddAddress} className="bg-white p-5 rounded-2xl border-2 border-emerald-100 space-y-3">
            <h2 className="font-black text-lg flex items-center gap-2"><Plus className="w-5 h-5 text-emerald-600" /> Add Village / Mohalla Address</h2>
            <input type="text" placeholder="Village / गांव" value={village} onChange={(e) => setVillage(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border" />
            <input type="text" placeholder="Mohalla / Ward" value={mohalla} onChange={(e) => setMohalla(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border" />
            <input type="text" required placeholder="House / Street" value={street} onChange={(e) => setStreet(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border" />
            <input type="text" placeholder="Landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border" />
            <input type="text" required placeholder="Pincode" value={zipCode} onChange={(e) => setZipCode(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border" />
            <button type="submit" className="w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-black">Save Address</button>
          </form>

          <div className="space-y-3">
            {(user.addresses || []).map((a) => (
              <div key={a._id} className="bg-white p-4 rounded-2xl border-2 border-emerald-100 flex justify-between items-start">
                <div>
                  <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">{a.label}</span>
                  <p className="font-bold mt-1">{[a.village, a.mohalla, a.street, a.landmark].filter(Boolean).join(', ')}</p>
                  <p className="text-xs text-slate-500">{a.city}, {a.state} - {a.zipCode}</p>
                </div>
                <button type="button" onClick={() => handleDeleteAddress(a._id)} className="p-2 text-red-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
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
