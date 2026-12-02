import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../services/api.js';
import { useStore } from '../context/StoreContext.jsx';
import {
  ArrowLeft, QrCode, Printer, XCircle, CheckCircle2, Clock,
  Volume2, CalendarClock, AlertTriangle, Phone, MessageCircle, Users, Navigation
} from 'lucide-react';
import {
  BUSINESS_CONTACT,
  buildTelUrl,
  buildWhatsAppUrl,
  buildStoreMapsUrl,
  formatStoreAddress,
  isStoreAddressConfigured
} from '@khushi/shared';

const OrderTracking = () => {
  const { id } = useParams();
  const { strings, storeConfig, speakText, lang } = useStore();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [utrInput, setUtrInput] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const fetchOrder = async () => {
    try {
      const { data } = await API.get(`/orders/${id}`);
      setOrder(data);
      if (!rescheduleSlot && data?.pickupDetails?.slot) {
        setRescheduleSlot(data.pickupDetails.slot);
      }
      if (!rescheduleDate && data?.pickupDetails?.scheduledDate) {
        setRescheduleDate(data.pickupDetails.scheduledDate);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    const timer = setInterval(fetchOrder, 8000);
    const apiBase = import.meta.env.VITE_API_URL || '/api';
    let es;
    try {
      es = new EventSource(`${apiBase}/events/stream?role=customer`);
      es.addEventListener('order:status', (ev) => {
        try {
          const payload = JSON.parse(ev.data);
          if (payload.orderId === id) fetchOrder();
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore SSE failures
    }
    return () => {
      clearInterval(timer);
      if (es) es.close();
    };
  }, [id]);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      const { data } = await API.post(`/orders/${id}/cancel`, { reason: 'Cancelled by customer' });
      setOrder(data);
      setActionMsg('Order cancelled and any eligible inventory/refund updated.');
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to cancel');
    }
  };

  const handleOpenInvoice = async () => {
    try {
      const { data } = await API.get(`/orders/${id}/invoice`, {
        params: { format: 'html' },
        responseType: 'text'
      });
      const win = window.open('', '_blank');
      if (win) {
        win.document.open();
        win.document.write(data);
        win.document.close();
      } else {
        window.print();
      }
    } catch {
      window.print();
    }
  };

  const handleReschedule = async (e) => {
    e.preventDefault();
    setActionMsg('');
    try {
      const { data } = await API.put(`/orders/${id}/reschedule-pickup`, {
        slot: rescheduleSlot,
        scheduledDate: rescheduleDate
      });
      setOrder(data);
      setActionMsg(`Pickup rescheduled to ${data.pickupDetails?.slot} (${data.pickupDetails?.scheduledDate}).`);
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Unable to reschedule pickup');
    }
  };

  const handlePartialResponse = async (approve) => {
    setActionMsg('');
    try {
      const { data } = await API.post(`/orders/${id}/partial-response`, { approve });
      setOrder(data);
      setActionMsg(approve ? 'Partial fulfilment approved and bill adjusted.' : 'Order cancelled per your decision.');
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not submit decision');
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
  const pickupSlots = storeConfig?.pickupConfig?.slots || ['Express (15-25 mins)', 'Morning (08:00 AM - 11:00 AM)', 'Afternoon (11:00 AM - 03:00 PM)', 'Evening (04:00 PM - 08:30 PM)'];

  const handleSpeakOrderSummary = () => {
    const otpText = order.pickupDetails?.pickupOtp ? ` आपका पिकअप ओटीपी ${order.pickupDetails.pickupOtp.split('').join(' ')} है।` : '';
    const msg = `ऑर्डर नंबर ${order.orderNumber} की स्थिति ${order.fulfillmentStatus.replace(/_/g, ' ')} है। कुल राशि ${((order.pricing?.totalPayablePaise || 0) / 100).toFixed(0)} रुपये।${otpText}`;
    speakText(msg);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link to="/profile?tab=orders" className="inline-flex items-center gap-2 font-bold text-emerald-700 min-h-[44px]">
          <ArrowLeft className="w-4 h-4" /> Back to {strings.myOrders}
        </Link>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleSpeakOrderSummary}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-50 border-2 border-emerald-200 font-bold text-sm text-emerald-800 flex items-center gap-1.5"
          >
            <Volume2 className="w-4 h-4" /> सुनें
          </button>
          <button
            type="button"
            onClick={handleOpenInvoice}
            className="min-h-[44px] px-4 rounded-xl border-2 border-emerald-200 font-bold text-sm flex items-center gap-2"
          >
            <Printer className="w-4 h-4" /> {strings.downloadInvoice}
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 font-bold text-sm">
          {actionMsg}
        </div>
      )}

      {order.requiresShopkeeperApproval && order.approvalStatus === 'pending_approval' && order.fulfillmentStatus !== 'cancelled' && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 space-y-1">
          <div className="font-black text-sm">Shopkeeper Approval Pending / दुकानदार की मंज़ूरी बाकी है</div>
          <p className="text-xs font-medium text-amber-900">
            {order.approvalReason || 'Order verification is pending with Khushi Kirana before packing begins.'}
          </p>
        </div>
      )}

      {order.approvalStatus === 'rejected' && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-1">
          <div className="font-black text-sm">Order Rejected by Shopkeeper / ऑर्डर रद्द किया गया</div>
          <p className="text-xs font-medium text-rose-900">
            {order.approvalReason || 'Order could not be confirmed and stock has been released.'}
          </p>
        </div>
      )}

      {/* Pending Partial Fulfilment Customer Decision */}
      {order.partialFulfilmentProposal?.status === 'pending_customer_approval' && (
        <div className="p-5 rounded-3xl bg-amber-50 border-2 border-amber-400 space-y-3">
          <div className="flex items-center gap-2 font-black text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <span>Shopkeeper Partial Fulfilment Request</span>
          </div>
          <p className="text-sm font-bold text-amber-800">{order.partialFulfilmentProposal.note}</p>
          <p className="text-sm font-black text-slate-900">
            Adjusted Payable Total: ₹{((order.partialFulfilmentProposal.adjustedTotalPaise || 0) / 100).toFixed(2)}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handlePartialResponse(true)}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white font-black text-sm"
            >
              Approve & Continue
            </button>
            <button
              type="button"
              onClick={() => handlePartialResponse(false)}
              className="min-h-[44px] px-5 rounded-xl bg-white border-2 border-red-300 text-red-700 font-black text-sm"
            >
              Decline & Cancel Order
            </button>
          </div>
        </div>
      )}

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

        {/* Direct Merchant UPI Payment Instructions & UTR Reference */}
        {order.paymentMethod === 'upi_direct' && (
          <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/20 border-2 border-amber-300 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-amber-900 uppercase">Direct Merchant UPI Payment</div>
                <div className="text-xs text-slate-700">
                  Payee: <strong>{order.directUpiDetails?.merchantPayeeName || storeConfig?.storeName}</strong> • UPI ID:{' '}
                  <strong className="font-mono">{order.directUpiDetails?.merchantUpiId}</strong>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-black uppercase ${
                order.paymentStatus === 'paid'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-200 text-amber-950'
              }`}>
                {order.paymentStatus === 'paid'
                  ? `Verified (UTR: ${order.directUpiDetails?.verifiedUtr})`
                  : order.directUpiDetails?.verificationStatus === 'submitted'
                    ? 'Pending Shopkeeper Verification'
                    : order.directUpiDetails?.verificationStatus === 'rejected'
                      ? 'Not Found in Bank App — Retry'
                      : 'Awaiting Payment'}
              </span>
            </div>

            {order.directUpiDetails?.rejectionReason && order.paymentStatus !== 'paid' && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                Shopkeeper Note: {order.directUpiDetails.rejectionReason}
              </div>
            )}

            {order.paymentStatus === 'paid' && (order.directUpiDetails?.verifiedUtr || order.directUpiDetails?.confirmedAt) && (
              <div className="p-3 rounded-xl bg-emerald-100/80 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <p className="font-black">Official Payment Receipt Confirmed</p>
                {order.directUpiDetails?.verifiedUtr && (
                  <p>Verified UTR / Ref: <span className="font-mono font-bold">{order.directUpiDetails.verifiedUtr}</span></p>
                )}
                {order.directUpiDetails?.confirmedAt && (
                  <p className="text-[11px] text-emerald-800">
                    Verified on {new Date(order.directUpiDetails.confirmedAt).toLocaleString()} • ₹{((order.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}
                  </p>
                )}
              </div>
            )}
            {order.paymentStatus !== 'paid' && (
              <div className="flex flex-wrap items-start gap-4">
                {(order.directUpiDetails?.qrCodeDataUrl || storeConfig?.paymentSettings?.merchantQrImageUrl) && (
                  <div className="p-2.5 rounded-2xl border border-emerald-200 bg-white text-center space-y-1">
                    <img
                      src={order.directUpiDetails?.qrCodeDataUrl || storeConfig.paymentSettings.merchantQrImageUrl}
                      alt={`Dynamic UPI QR for ${order.orderNumber}`}
                      className="w-36 h-36 rounded-lg object-contain mx-auto"
                    />
                    <p className="text-[10px] font-bold text-slate-700">
                      ₹{((order.pricing?.totalPayablePaise || 0) / 100).toFixed(2)} • Ref {order.orderNumber}
                    </p>
                    <p className="text-[10px] text-slate-500">Scan with GPay, PhonePe, Paytm, BHIM</p>
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  {order.directUpiDetails?.upiUri && (
                    <a
                      href={order.directUpiDetails.upiUri}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs inline-flex items-center gap-1.5"
                    >
                      <QrCode className="w-4 h-4" /> Pay ₹{((order.pricing?.totalPayablePaise || 0) / 100).toFixed(2)} via UPI App
                    </a>
                  )}
                  <p className="text-[11px] text-slate-600 max-w-xs">
                    Supports Google Pay, PhonePe, Paytm, BHIM & all UPI apps. Status stays <strong>Pending Verification</strong> until the shopkeeper confirms receipt.
                  </p>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setActionMsg('');
                    try {
                      const { data } = await API.post(`/orders/${order._id}/upi-reference`, { utrRef: utrInput });
                      setOrder(data.order);
                      setUtrInput('');
                      setActionMsg(data.message);
                    } catch (err) {
                      alert(err.response?.data?.message || 'Unable to submit UTR reference');
                    }
                  }}
                  className="flex flex-wrap gap-2 flex-1 min-w-[240px]"
                >
                  <input
                    type="text"
                    required
                    minLength={6}
                    placeholder={order.directUpiDetails?.submittedRef ? `Submitted: ${order.directUpiDetails.submittedRef} (Update?)` : 'Enter 12-digit UPI Ref / UTR'}
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value)}
                    className="flex-1 min-h-[42px] px-3 rounded-xl border bg-white text-sm font-mono uppercase"
                  />
                  <button type="submit" className="min-h-[42px] px-4 rounded-xl bg-slate-900 text-white font-bold text-xs">
                    Submit UTR Ref
                  </button>
                </form>
              </div>
            )}
            <p className="text-[11px] text-slate-600">
              Note: Submitting a UTR reference notifies Khushi Kirana. Payment is marked Paid only after the shopkeeper verifies receipt in their bank/UPI app.
            </p>
          </div>
        )}

        {/* Ready for Pickup / Pickup OTP & QR */}
        {order.fulfillmentType === 'pickup' && order.fulfillmentStatus !== 'cancelled' && (
          <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-black text-emerald-800 dark:text-emerald-300">
                {order.fulfillmentStatus === 'ready_for_pickup' ? strings.readyForPickup : strings.showOtpAtShop}
              </h2>
              <p className="text-sm font-bold">
                Slot: {order.pickupDetails?.slot} {order.pickupDetails?.scheduledDate ? `(${order.pickupDetails.scheduledDate})` : ''}
              </p>
              {order.pickupDetails?.bagNumber && (
                <p className="text-sm font-black text-emerald-700">Bag Number: #{order.pickupDetails.bagNumber}</p>
              )}
              {order.pickupDetails?.familyPickupName && (
                <p className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> Family Collector: {order.pickupDetails.familyPickupName} ({order.pickupDetails.familyPickupPhone})
                </p>
              )}
              <p className="text-xs text-slate-600">
                {lang === 'hi' && storeConfig?.storeNameHi ? storeConfig.storeNameHi : (storeConfig?.storeName || 'Khushi Kirana')} •{' '}
                {isStoreAddressConfigured(storeConfig?.address)
                  ? (lang === 'hi' && storeConfig?.address?.addressHi ? storeConfig.address.addressHi : formatStoreAddress(storeConfig?.address))
                  : strings.addressNotConfiguredNotice}{' '}
                ({storeConfig?.openingHours?.openTime || '07:00'} - {storeConfig?.openingHours?.closeTime || '21:30'} • Prep ~{storeConfig?.pickupConfig?.expressMinutes || 20} mins)
              </p>
              {(storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address)) && (
                <a
                  href={storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 underline pt-1"
                >
                  <Navigation className="w-3.5 h-3.5" /> {strings.getDirections}
                </a>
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

        {/* Pickup Reschedule Control */}
        {order.fulfillmentType === 'pickup' && ['placed', 'confirmed', 'packing', 'ready_for_pickup'].includes(order.fulfillmentStatus) && (
          <form onSubmit={handleReschedule} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border flex flex-wrap items-center gap-3 print:hidden">
            <CalendarClock className="w-5 h-5 text-emerald-700 shrink-0" />
            <input
              type="date"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-900 text-sm font-bold"
            />
            <select
              value={rescheduleSlot}
              onChange={(e) => setRescheduleSlot(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-900 text-sm font-bold flex-1 min-w-[180px]"
            >
              {pickupSlots.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white font-bold text-sm">
              Reschedule Pickup
            </button>
          </form>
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 print:hidden">
          {['placed', 'confirmed', 'packing', 'ready_for_pickup'].includes(order.fulfillmentStatus) && (
            <button
              type="button"
              onClick={handleCancel}
              className="min-h-[44px] px-5 rounded-xl border-2 border-red-200 text-red-600 font-bold text-sm flex items-center gap-2"
            >
              <XCircle className="w-4 h-4" /> {strings.cancelOrder}
            </button>
          )}
          <div className="flex flex-wrap gap-2">
            {(storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address)) && order.fulfillmentType === 'pickup' && (
              <a
                href={storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address)}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 font-bold text-sm flex items-center gap-1.5"
              >
                <Navigation className="w-4 h-4" /> {strings.getDirections}
              </a>
            )}
            <a
              href={buildTelUrl(storeConfig?.customerSupportPhone || storeConfig?.phone || BUSINESS_CONTACT.phone)}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-sm flex items-center gap-1.5"
            >
              <Phone className="w-4 h-4" /> {strings.callShopkeeper}
            </a>
            <a
              href={buildWhatsAppUrl(
                storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
                `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, Order ${order.orderNumber} (${order.fulfillmentType === 'pickup' ? 'Store Pickup' : 'Home Delivery'}) ke liye sahayata chahiye.`
              )}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-green-600 text-white font-bold text-sm flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" /> {strings.chatOnWhatsapp}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderTracking;
