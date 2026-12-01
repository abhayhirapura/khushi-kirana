import React, { useState } from 'react';
import AdminAPI from '../api.js';
import { CheckSquare, Square, QrCode, PackageCheck, Truck, Bell, AlertTriangle } from 'lucide-react';

export default function OrdersPanel({ orders, onRefresh }) {
  const [filterMode, setFilterMode] = useState('all');
  const [otpInputs, setOtpInputs] = useState({});
  const [utrInputs, setUtrInputs] = useState({});
  const [bagInputs, setBagInputs] = useState({});
  const [payCollected, setPayCollected] = useState({});
  const [partialOpen, setPartialOpen] = useState(null);
  const [partialQtys, setPartialQtys] = useState({});
  const [msg, setMsg] = useState('');

  const handleConfirmDirectUpi = async (order, action = 'confirm') => {
    setMsg('');
    try {
      const utr = utrInputs[order._id] ?? order.directUpiDetails?.submittedRef ?? '';
      await AdminAPI.post(`/admin/orders/${order._id}/confirm-upi`, {
        action,
        verifiedUtr: utr,
        rejectionReason: action === 'reject' ? 'Payment not visible in shopkeeper UPI/bank app' : undefined
      });
      setMsg(action === 'confirm' ? `Direct UPI confirmed for ${order.orderNumber}!` : `Marked UPI pending review for ${order.orderNumber}.`);
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'UPI confirmation failed');
    }
  };

  const handleRefundWithRestock = async (orderId, restockItems = true) => {
    setMsg('');
    try {
      await AdminAPI.post(`/admin/orders/${orderId}/refund`, {
        reason: 'Customer return / cancellation refund',
        restockItems
      });
      setMsg(restockItems ? 'Order refunded & items restocked to inventory!' : 'Order refunded.');
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Refund failed');
    }
  };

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

  const handleOrderApproval = async (orderId, approve) => {
    setMsg('');
    try {
      if (approve) {
        await AdminAPI.post(`/admin/orders/${orderId}/approve`, { note: 'Approved by shopkeeper review' });
        setMsg('Order approved for packing.');
      } else {
        const reason = window.prompt('Reason for rejecting order (reserved stock will be restored):', 'Unverified / suspicious order') || 'Rejected by shopkeeper';
        await AdminAPI.post(`/admin/orders/${orderId}/reject`, { reason });
        setMsg('Order rejected and reserved stock restored.');
      }
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Approval update failed');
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

  const handleRemindPickup = async (orderId) => {
    setMsg('');
    try {
      await AdminAPI.post(`/admin/orders/${orderId}/remind-pickup`);
      setMsg('Pickup reminder sent to customer.');
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Failed to send reminder');
    }
  };

  const handleSubmitPartial = async (order) => {
    setMsg('');
    try {
      const items = (order.orderItems || []).map((it) => ({
        orderItemId: it._id,
        availableQty: partialQtys[it._id] !== undefined ? Number(partialQtys[it._id]) : it.quantity
      }));
      await AdminAPI.post(`/admin/orders/${order._id}/partial-fulfilment`, {
        items,
        note: 'Partial stock available today — please confirm adjusted bill'
      });
      setPartialOpen(null);
      setMsg(`Partial fulfilment proposal sent for ${order.orderNumber}`);
      onRefresh();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Failed to propose partial fulfilment');
    }
  };

  const nowMs = Date.now();
  const filteredOrders = orders.filter((o) => {
    if (filterMode === 'pickup_active') {
      return o.fulfillmentType === 'pickup' && !['completed', 'cancelled'].includes(o.fulfillmentStatus);
    }
    if (filterMode === 'uncollected') {
      return (
        o.fulfillmentStatus === 'ready_for_pickup' &&
        o.pickupDetails?.readyAt &&
        nowMs - new Date(o.pickupDetails.readyAt).getTime() > 6 * 3600 * 1000
      );
    }
    if (filterMode === 'completed') {
      return ['completed', 'delivered'].includes(o.fulfillmentStatus);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Queue Filter Bar */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${orders.length})` },
          { id: 'pickup_active', label: 'Active Pickup Queue' },
          { id: 'uncollected', label: 'Uncollected (>6h Ready)' },
          { id: 'completed', label: 'Completed' }
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterMode(f.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-black border ${
              filterMode === f.id ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-bold text-sm text-emerald-900">{msg}</div>}
      {filteredOrders.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border text-center font-bold text-slate-500">No orders in this filter.</div>
      ) : (
        filteredOrders.map((o) => (
          <div key={o._id} className="bg-white rounded-2xl border-2 border-emerald-100 p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
              <div>
                <span className="text-xs font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase mr-2">
                  {o.fulfillmentType}
                </span>
                <span className="font-black text-lg">{o.orderNumber}</span>
                <div className="text-xs text-slate-500 mt-0.5">
                  Customer: {o.customer?.name || o.guestContact?.name || 'Walk-in'} ({o.customer?.phone || o.guestContact?.phone || 'N/A'})
                  {o.pickupDetails?.slot ? ` • ${o.pickupDetails.slot}` : ''}
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-black text-emerald-700">₹{((o.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}</div>
                <div className="text-xs font-bold uppercase text-slate-500">
                  {o.fulfillmentStatus.replace(/_/g, ' ')} • Pay: {o.paymentStatus}
                </div>
              </div>
            </div>

            {o.requiresShopkeeperApproval && o.approvalStatus === 'pending_approval' && o.fulfillmentStatus !== 'cancelled' && (
              <div className="p-3 rounded-xl bg-amber-50 border-2 border-amber-300 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-amber-900">
                  <strong>Pending Shopkeeper Approval:</strong> {o.approvalReason || 'First-time / unverified mobile customer'}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleOrderApproval(o._id, true)}
                    className="min-h-[38px] px-3.5 rounded-lg bg-emerald-600 text-white text-xs font-black"
                  >
                    Approve Order
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOrderApproval(o._id, false)}
                    className="min-h-[38px] px-3.5 rounded-lg bg-red-600 text-white text-xs font-black"
                  >
                    Reject &amp; Restore Stock
                  </button>
                </div>
              </div>
            )}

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

            {/* Partial Fulfilment Inline Propose */}
            {['placed', 'confirmed', 'packing'].includes(o.fulfillmentStatus) && (
              <div>
                <button
                  type="button"
                  onClick={() => setPartialOpen(partialOpen === o._id ? null : o._id)}
                  className="text-xs font-bold text-amber-700 underline flex items-center gap-1"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Propose Partial Fulfilment
                </button>
                {partialOpen === o._id && (
                  <div className="mt-2 p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    {(o.orderItems || []).map((it) => (
                      <div key={it._id} className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span>{it.name} ({it.variantLabel}) ordered: {it.quantity}</span>
                        <input
                          type="number"
                          min={0}
                          max={it.quantity}
                          value={partialQtys[it._id] ?? it.quantity}
                          onChange={(e) => setPartialQtys({ ...partialQtys, [it._id]: e.target.value })}
                          className="w-20 min-h-[36px] px-2 rounded-lg border bg-white text-center"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSubmitPartial(o)}
                      className="min-h-[38px] px-4 rounded-xl bg-amber-600 text-white text-xs font-black"
                    >
                      Send Proposal to Customer
                    </button>
                  </div>
                )}
              </div>
            )}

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
                    <button
                      type="button"
                      onClick={() => handleRemindPickup(o._id)}
                      className="min-h-[44px] px-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-bold text-xs flex items-center gap-1"
                    >
                      <Bell className="w-4 h-4" /> Remind
                    </button>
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

            {/* Direct Merchant UPI Manual Verification */}
            {o.paymentMethod === 'upi_direct' && o.paymentStatus !== 'paid' && o.fulfillmentStatus !== 'cancelled' && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                <div className="text-xs font-black text-amber-900">
                  Direct Merchant UPI — Check your PhonePe / GPay / Bank App before confirming!
                  {o.directUpiDetails?.submittedRef && (
                    <span className="ml-2 px-2 py-0.5 rounded bg-white border font-mono">
                      Customer Ref: {o.directUpiDetails.submittedRef}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Verified Bank UTR / Txn ID"
                    value={utrInputs[o._id] ?? o.directUpiDetails?.submittedRef ?? ''}
                    onChange={(e) => setUtrInputs({ ...utrInputs, [o._id]: e.target.value })}
                    className="flex-1 min-h-[40px] px-3 rounded-xl border bg-white text-sm font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => handleConfirmDirectUpi(o, 'confirm')}
                    className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white font-black text-xs"
                  >
                    Confirm UPI Received
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmDirectUpi(o, 'reject')}
                    className="min-h-[40px] px-3 rounded-xl bg-white border border-red-300 text-red-700 font-bold text-xs"
                  >
                    Not Received
                  </button>
                </div>
              </div>
            )}

            {/* Paid Order Refund & Restock Control */}
            {o.paymentStatus === 'paid' && !['refunded'].includes(o.paymentStatus) && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => handleRefundWithRestock(o._id, true)}
                  className="text-xs font-bold text-red-600 underline"
                >
                  Process Return / Refund &amp; Restock Inventory
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
