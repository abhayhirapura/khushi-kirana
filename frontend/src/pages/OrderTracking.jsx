import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../services/api.js';
import { useStore } from '../context/StoreContext.jsx';
import { ArrowLeft, QrCode, Printer, XCircle, CheckCircle2, Clock } from 'lucide-react';

const OrderTracking = () => {
  const { id } = useParams();
  const { strings } = useStore();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOrder = async () => {
    try {
      const { data } = await API.get(`/orders/${id}`);
      setOrder(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    const timer = setInterval(fetchOrder, 8000);
    return () => clearInterval(timer);
  }, [id]);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      const { data } = await API.post(`/orders/${id}/cancel`, { reason: 'Cancelled by customer' });
      setOrder(data);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to cancel');
    }
  };

  if (loading) return <div className="p-10 text-center font-bold">Loading order...</div>;
  if (error || !order) {
    return (
      <div className="max-w-md mx-auto p-8 text-center">
        <p className="text-red-600 font-bold">{error || 'Order not found'}</p>
        <Link to="/" className="text-emerald-700 font-bold underline mt-3 inline-block">Back Home</Link>
      </div>
    );
  }

  const pickupSteps = ['placed', 'confirmed', 'packing', 'ready_for_pickup', 'completed'];
  const deliverySteps = ['placed', 'confirmed', 'packing', 'out_for_delivery', 'delivered'];
  const steps = order.fulfillmentType === 'delivery' ? deliverySteps : pickupSteps;
  const activeIdx = steps.indexOf(order.fulfillmentStatus);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link to="/profile?tab=orders" className="inline-flex items-center gap-2 font-bold text-emerald-700 min-h-[44px]">
          <ArrowLeft className="w-4 h-4" /> Back to {strings.myOrders}
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[44px] px-4 rounded-xl border-2 border-emerald-200 font-bold text-sm flex items-center gap-2 print:hidden"
        >
          <Printer className="w-4 h-4" /> {strings.downloadInvoice}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 p-6 space-y-5 shadow-sm">
        <div className="flex flex-wrap justify-between gap-4 border-b pb-4">
          <div>
            <span className="text-xs font-black text-emerald-700 uppercase">{order.fulfillmentType} ORDER</span>
            <h1 className="text-2xl font-black">{order.orderNumber}</h1>
            <p className="text-xs text-slate-500">Placed on {new Date(order.createdAt).toLocaleString()}</p>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 uppercase">
              {order.fulfillmentStatus.replace(/_/g, ' ')}
            </span>
            <div className="text-xs font-bold text-slate-600 mt-1">
              Payment: {order.paymentStatus.toUpperCase()} ({order.paymentMethod})
            </div>
          </div>
        </div>

        {/* Ready for Pickup / Pickup OTP & QR */}
        {order.fulfillmentType === 'pickup' && order.fulfillmentStatus !== 'cancelled' && (
          <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-emerald-800 dark:text-emerald-300">
                {order.fulfillmentStatus === 'ready_for_pickup' ? strings.readyForPickup : strings.showOtpAtShop}
              </h2>
              <p className="text-sm font-bold mt-1">Slot: {order.pickupDetails?.slot}</p>
              {order.pickupDetails?.bagNumber && (
                <p className="text-sm font-black text-emerald-700">Bag Number: #{order.pickupDetails.bagNumber}</p>
              )}
            </div>
            <div className="bg-white dark:bg-slate-900 px-6 py-4 rounded-2xl border-2 border-emerald-500 text-center">
              <div className="text-[11px] font-black text-slate-500 uppercase">PICKUP OTP</div>
              <div className="text-3xl font-black tracking-widest text-emerald-700">{order.pickupDetails?.pickupOtp || '------'}</div>
              <div className="mt-1 flex items-center justify-center gap-1 text-[11px] font-mono text-slate-500">
                <QrCode className="w-3.5 h-3.5" /> {order.pickupDetails?.pickupQrToken}
              </div>
            </div>
          </div>
        )}

        {/* Progress Timeline */}
        {order.fulfillmentStatus !== 'cancelled' && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {steps.map((st, idx) => {
              const done = idx <= activeIdx;
              return (
                <div key={st} className={`p-3 rounded-xl border text-center ${done ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                  {done ? <CheckCircle2 className="w-5 h-5 mx-auto mb-1" /> : <Clock className="w-5 h-5 mx-auto mb-1" />}
                  <div className="text-xs font-bold capitalize">{st.replace(/_/g, ' ')}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Items */}
        <div className="space-y-2">
          <h3 className="font-black">Items ({order.orderItems.length})</h3>
          {order.orderItems.map((it, i) => (
            <div key={i} className="flex justify-between items-center p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm">
              <div>
                <div className="font-bold">{it.name}</div>
                <div className="text-xs text-slate-500">{it.variantLabel} × {it.quantity}</div>
              </div>
              <div className="font-black">₹{(it.lineTotalPaise / 100).toFixed(2)}</div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="border-t pt-4 space-y-1 text-sm">
          <div className="flex justify-between"><span>Items Subtotal</span><span>₹{((order.pricing?.itemsSubtotalPaise || 0) / 100).toFixed(2)}</span></div>
          {order.pricing?.couponDiscountPaise > 0 && (
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>Coupon ({order.pricing.couponCode})</span>
              <span>-₹{(order.pricing.couponDiscountPaise / 100).toFixed(2)}</span>
            </div>
          )}
          {order.pricing?.deliveryFeePaise > 0 && (
            <div className="flex justify-between"><span>Delivery Fee</span><span>₹{(order.pricing.deliveryFeePaise / 100).toFixed(2)}</span></div>
          )}
          <div className="flex justify-between text-lg font-black pt-2 border-t">
            <span>Total Payable</span>
            <span>₹{((order.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}</span>
          </div>
        </div>

        {['placed', 'confirmed', 'packing', 'ready_for_pickup'].includes(order.fulfillmentStatus) && (
          <button
            type="button"
            onClick={handleCancel}
            className="min-h-[44px] px-5 rounded-xl border-2 border-red-200 text-red-600 font-bold text-sm flex items-center gap-2 print:hidden"
          >
            <XCircle className="w-4 h-4" /> {strings.cancelOrder}
          </button>
        )}
      </div>
    </div>
  );
};

export default OrderTracking;
