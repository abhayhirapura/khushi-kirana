import React, { useState } from 'react';
import AdminAPI from '../api.js';
import { CheckSquare, Square, QrCode, PackageCheck, Truck } from 'lucide-react';

export default function OrdersPanel({ orders, onRefresh }) {
  const [otpInputs, setOtpInputs] = useState({});
  const [bagInputs, setBagInputs] = useState({});
  const [payCollected, setPayCollected] = useState({});
  const [msg, setMsg] = useState('');

  const handlePackToggle = async (orderId, itemId, packed) => {
    await AdminAPI.put(`/admin/orders/${orderId}/pack-item`, { itemId, packed });
    onRefresh();
  };

  const handleStatusChange = async (orderId, fulfillmentStatus) => {
    setMsg('');
    try {
      await AdminAPI.put(`/admin/orders/${orderId}/status`, {
        fulfillmentStatus,
        bagNumber: bagInputs[orderId] || undefined
      });
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleVerifyPickup = async (orderId) => {
    setMsg('');
    try {
      const code = otpInputs[orderId] || '';
      const payload = code.startsWith('KKQR-')
        ? { qrToken: code, markStorePaymentCollected: Boolean(payCollected[orderId]) }
        : { otp: code, markStorePaymentCollected: Boolean(payCollected[orderId]) };
      await AdminAPI.post(`/admin/orders/${orderId}/verify-pickup`, payload);
      setMsg('Pickup verified & completed!');
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Verification failed');
    }
  };

  return (
    <div className="space-y-4">
      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-bold text-sm text-emerald-900">{msg}</div>}
      {orders.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border text-center font-bold text-slate-500">No orders yet.</div>
      ) : (
        orders.map((o) => (
          <div key={o._id} className="bg-white rounded-2xl border-2 border-emerald-100 p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
              <div>
                <span className="text-xs font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase mr-2">
                  {o.fulfillmentType}
                </span>
                <span className="font-black text-lg">{o.orderNumber}</span>
                <div className="text-xs text-slate-500 mt-0.5">
                  Customer: {o.customer?.name || o.guestContact?.name || 'Walk-in'} ({o.customer?.phone || o.guestContact?.phone || 'N/A'})
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-black text-emerald-700">₹{((o.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}</div>
                <div className="text-xs font-bold uppercase text-slate-500">
                  {o.fulfillmentStatus.replace(/_/g, ' ')} • Pay: {o.paymentStatus}
                </div>
              </div>
            </div>

            {/* Packing Checklist */}
            <div className="space-y-1.5">
              <div className="text-xs font-black text-slate-500 uppercase">Packing Checklist</div>
              {(o.orderItems || []).map((it) => (
                <button
                  key={it._id}
                  type="button"
                  onClick={() => handlePackToggle(o._id, it._id, !it.packed)}
                  className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between min-h-[44px] ${
                    it.packed ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 font-bold text-sm">
                    {it.packed ? <CheckSquare className="w-4 h-4 text-emerald-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                    {it.name} ({it.variantLabel}) × {it.quantity}
                  </span>
                  <span className="text-xs font-bold">₹{(it.lineTotalPaise / 100).toFixed(0)}</span>
                </button>
              ))}
            </div>

            {/* Pickup Controls */}
            {o.fulfillmentType === 'pickup' && !['completed', 'cancelled'].includes(o.fulfillmentStatus) && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                <input
                  type="text"
                  placeholder="Bag # (e.g. B-12)"
                  value={bagInputs[o._id] ?? o.pickupDetails?.bagNumber ?? ''}
                  onChange={(e) => setBagInputs({ ...bagInputs, [o._id]: e.target.value })}
                  className="w-32 min-h-[44px] px-3 rounded-xl border text-sm font-bold"
                />
                {['placed', 'confirmed', 'packing'].includes(o.fulfillmentStatus) && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(o._id, 'ready_for_pickup')}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center gap-1.5"
                  >
                    <PackageCheck className="w-4 h-4" /> Mark Ready for Pickup
                  </button>
                )}

                {o.fulfillmentStatus === 'ready_for_pickup' && (
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <input
                      type="text"
                      placeholder="Enter Pickup OTP or QR Token"
                      value={otpInputs[o._id] || ''}
                      onChange={(e) => setOtpInputs({ ...otpInputs, [o._id]: e.target.value })}
                      className="min-h-[44px] px-3 rounded-xl border-2 border-emerald-300 text-sm font-bold"
                    />
                    {o.paymentStatus !== 'paid' && o.paymentStatus !== 'khata_billed' && (
                      <label className="flex items-center gap-1.5 text-xs font-bold">
                        <input
                          type="checkbox"
                          checked={Boolean(payCollected[o._id])}
                          onChange={(e) => setPayCollected({ ...payCollected, [o._id]: e.target.checked })}
                        />
                        Cash/UPI Collected
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => handleVerifyPickup(o._id)}
                      className="min-h-[44px] px-4 rounded-xl bg-slate-900 text-white font-bold text-sm flex items-center gap-1.5"
                    >
                      <QrCode className="w-4 h-4" /> Verify & Handover
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Delivery Controls */}
            {o.fulfillmentType === 'delivery' && !['delivered', 'completed', 'cancelled'].includes(o.fulfillmentStatus) && (
              <div className="flex flex-wrap gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => handleStatusChange(o._id, 'out_for_delivery')}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-600 text-white font-bold text-sm flex items-center gap-1.5"
                >
                  <Truck className="w-4 h-4" /> Dispatch Out For Delivery
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
