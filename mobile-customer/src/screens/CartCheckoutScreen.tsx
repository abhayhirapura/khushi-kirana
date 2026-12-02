import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert, ScrollView, Linking, Image } from 'react-native';
import {
  BUSINESS_CONTACT,
  buildTelUrl,
  buildStoreMapsUrl,
  formatStoreAddress,
  isStoreAddressConfigured,
  isValidIndianPhone
} from '@khushi/shared';
import MobileAPI, { formatApiError, solveMobileChallenge } from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';
import MobileAddressForm, { AddressDraft, EMPTY_MOBILE_ADDRESS } from '../components/MobileAddressForm';

export default function CartCheckoutScreen({ navigation }: any) {
  const { cart, updateQty, clearCart, user, storeConfig, strings, lang, refreshProfile } = useMobileStore();
  const [fulfillmentType, setFulfillmentType] = useState<'pickup' | 'delivery'>('pickup');
  const [paymentMethod, setPaymentMethod] = useState('pay_at_store');
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addrDraft, setAddrDraft] = useState<AddressDraft>({ ...EMPTY_MOBILE_ADDRESS });
  const [placedOrder, setPlacedOrder] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [utrRef, setUtrRef] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);

  const isVerifiedAccount = Boolean(user && (user.contactVerified || user.isEmailVerified || user.isPhoneVerified));
  const deliveryEnabled = Boolean(storeConfig?.deliveryConfig?.enabled);
  const subtotalPaise = cart.reduce((s, c) => s + c.unitPricePaise * c.quantity, 0);

  useEffect(() => {
    if (!deliveryEnabled && fulfillmentType === 'delivery') {
      setFulfillmentType('pickup');
      setPaymentMethod('pay_at_store');
    }
  }, [deliveryEnabled, fulfillmentType]);

  useEffect(() => {
    if (user?.addresses?.length && !selectedAddressId) {
      const def = user.addresses.find((a: any) => a.isDefault) || user.addresses[0];
      setSelectedAddressId(def._id);
    }
    if (user) {
      setAddrDraft((prev) => ({
        ...prev,
        recipientName: prev.recipientName || user.name || '',
        phone: prev.phone || user.phone || ''
      }));
    }
  }, [user]);

  const placeOrder = async () => {
    if (!cart.length) return;
    if (!user || !isVerifiedAccount) {
      Alert.alert(
        strings.verificationRequiredTitle || 'Account Verification Required',
        strings.verificationRequiredNotice || 'Please sign in and verify your email or Google account before placing an order.'
      );
      navigation?.navigate('Account');
      return;
    }

    setSubmitting(true);
    try {
      let deliveryDetails: any;
      if (fulfillmentType === 'delivery') {
        const saved = user?.addresses?.find((a: any) => a._id === selectedAddressId);
        if (saved) {
          deliveryDetails = { address: saved };
        } else {
          const recName = addrDraft.recipientName.trim() || user?.name || '';
          const recPhone = addrDraft.phone.trim() || user?.phone || '';
          if (!recName || !isValidIndianPhone(recPhone)) {
            Alert.alert('Address Required', 'Enter recipient name and valid 10-digit mobile number.');
            setSubmitting(false);
            return;
          }
          if (!addrDraft.village.trim() && !addrDraft.mohalla.trim() && !addrDraft.street.trim()) {
            Alert.alert('Address Required', 'Enter Village/Town, Mohalla, or Street.');
            setSubmitting(false);
            return;
          }
          if (!addrDraft.district.trim() || !addrDraft.state.trim() || !/^\d{6}$/.test(addrDraft.zipCode.trim())) {
            Alert.alert('Address Required', 'Enter District, State, and 6-digit PIN code.');
            setSubmitting(false);
            return;
          }
          const builtAddr = {
            ...addrDraft,
            recipientName: recName,
            phone: recPhone,
            city: addrDraft.village || addrDraft.district,
            latitude: addrDraft.latitude ? Number(addrDraft.latitude) : null,
            longitude: addrDraft.longitude ? Number(addrDraft.longitude) : null
          };
          if (user) {
            try {
              await MobileAPI.post('/auth/addresses', builtAddr);
              await refreshProfile();
            } catch {}
          }
          deliveryDetails = { address: builtAddr };
        }
      }

      const { data: reval } = await MobileAPI.post('/orders/validate-cart', {
        fulfillmentType,
        items: cart.map((c) => ({
          product: c.product._id,
          variantId: c.variantId !== 'default' ? c.variantId : undefined,
          quantity: c.quantity
        }))
      });
      if (!reval.valid) {
        Alert.alert('Check Basket', reval.issues?.map((x: any) => x.reason).join('\n') || 'Stock or store availability changed');
        setSubmitting(false);
        return;
      }

      const mobileChallenge = await solveMobileChallenge('checkout');
      const { data } = await MobileAPI.post('/orders', {
        orderItems: cart.map((c) => ({
          product: c.product._id,
          variantId: c.variantId !== 'default' ? c.variantId : undefined,
          quantity: c.quantity
        })),
        fulfillmentType,
        deliveryDetails,
        paymentMethod,
        source: 'mobile',
        mobileChallenge,
        idempotencyKey: `mob_${Date.now()}`
      });

      // If Test Online Payment selected & backend payment mode allows test flow, simulate verified test payment cleanly
      let finalOrder = data;
      if (paymentMethod === 'razorpay' && user) {
        try {
          const { data: gwOrder } = await MobileAPI.post('/payments/razorpay/order', { orderId: data._id });
          const payId = `pay_mob_${Date.now()}`;
          const { data: sigRes } = await MobileAPI.post('/payments/razorpay/test-sign', {
            razorpay_order_id: gwOrder.gatewayOrderId,
            razorpay_payment_id: payId
          });
          await MobileAPI.post('/payments/razorpay/verify', {
            orderId: data._id,
            razorpay_order_id: gwOrder.gatewayOrderId,
            razorpay_payment_id: payId,
            razorpay_signature: sigRes.signature
          });
          finalOrder = { ...data, paymentStatus: 'paid' };
        } catch (payErr: any) {
          Alert.alert('Test Payment Notice', formatApiError(payErr, 'Order saved as unpaid; you can pay at shop counter.'));
        }
      }

      clearCart();
      setPlacedOrder(finalOrder);
    } catch (err: any) {
      Alert.alert('Order Error', formatApiError(err, 'Unable to place order'));
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <View style={styles.confirmBox}>
        <Text style={styles.confirmTitle}>Order Placed: {placedOrder.orderNumber}</Text>
        <Text style={{ textAlign: 'center', fontWeight: '700', color: '#334155', marginBottom: 12 }}>
          Payment: {placedOrder.paymentStatus?.toUpperCase() || 'PENDING'} • ₹
          {((placedOrder.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}
        </Text>
        {placedOrder.requiresShopkeeperApproval && placedOrder.approvalStatus === 'pending_approval' && (
          <View style={{ backgroundColor: '#fffbeb', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#fcd34d', marginBottom: 12 }}>
            <Text style={{ fontWeight: '900', color: '#92400e', fontSize: 12 }}>
              {strings.pendingShopkeeperApproval || 'Pending Shopkeeper Approval'}
            </Text>
            <Text style={{ fontSize: 12, color: '#78350f', marginTop: 2 }}>
              {placedOrder.approvalReason || 'Order confirmation pending shopkeeper review before packing starts.'}
            </Text>
          </View>
        )}
        {placedOrder.pickupDetails?.pickupOtp && (
          <View style={styles.otpBox}>
            <Text style={styles.otpLabel}>{strings.showOtpAtShop}</Text>
            <Text style={styles.otpCode}>{placedOrder.pickupDetails.pickupOtp}</Text>
          </View>
        )}
        {placedOrder.paymentMethod === 'upi_direct' && placedOrder.directUpiDetails?.upiUri && (
          <View style={{ backgroundColor: '#fffbeb', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#fcd34d', marginBottom: 12, gap: 8 }}>
            <Text style={{ fontWeight: '900', color: '#92400e', fontSize: 12 }}>
              DIRECT MERCHANT UPI ({placedOrder.paymentStatus === 'paid' ? 'VERIFIED & PAID' : placedOrder.directUpiDetails?.verificationStatus === 'submitted' ? 'PENDING VERIFICATION' : 'AWAITING PAYMENT'})
            </Text>
            <Text style={{ fontSize: 12, color: '#334155' }}>
              Payee: {placedOrder.directUpiDetails.merchantPayeeName} ({placedOrder.directUpiDetails.merchantUpiId})
            </Text>
            {(placedOrder.directUpiDetails?.qrCodeDataUrl || storeConfig?.paymentSettings?.merchantQrImageUrl) ? (
              <View style={{ alignItems: 'center', backgroundColor: '#fff', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' }}>
                <Image
                  source={{ uri: placedOrder.directUpiDetails.qrCodeDataUrl || storeConfig.paymentSettings.merchantQrImageUrl }}
                  style={{ width: 170, height: 170 }}
                  resizeMode="contain"
                />
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#334155', marginTop: 4 }}>
                  ₹{((placedOrder.pricing?.totalPayablePaise || 0) / 100).toFixed(2)} • Ref {placedOrder.orderNumber}
                </Text>
                <Text style={{ fontSize: 10, color: '#64748b' }}>Scan via GPay, PhonePe, Paytm, BHIM</Text>
              </View>
            ) : null}
            <TouchableOpacity
              onPress={() => Linking.openURL(placedOrder.directUpiDetails.upiUri)}
              style={[styles.primaryBtn, { marginTop: 2 }]}
            >
              <Text style={styles.primaryBtnText}>
                Open GPay / PhonePe / Paytm (₹{((placedOrder.pricing?.totalPayablePaise || 0) / 100).toFixed(2)})
              </Text>
            </TouchableOpacity>
            {placedOrder.paymentStatus !== 'paid' && (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  placeholder={placedOrder.directUpiDetails?.submittedRef ? `Submitted: ${placedOrder.directUpiDetails.submittedRef}` : 'Enter 12-digit UTR / Ref'}
                  value={utrRef}
                  onChangeText={setUtrRef}
                  style={{ flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, minHeight: 40, backgroundColor: '#fff', fontSize: 12 }}
                />
                <TouchableOpacity
                  disabled={submittingUtr}
                  onPress={async () => {
                    if (utrRef.trim().length < 6) {
                      Alert.alert('Invalid UTR', 'Enter a valid 6+ character UPI Ref / UTR number.');
                      return;
                    }
                    setSubmittingUtr(true);
                    try {
                      const res = await MobileAPI.post(`/orders/${placedOrder._id}/upi-reference`, { utrRef: utrRef.trim() });
                      setPlacedOrder(res.data?.order || placedOrder);
                      setUtrRef('');
                      Alert.alert('Submitted', 'UTR saved. Shopkeeper will confirm after verifying bank receipt.');
                    } catch (err: any) {
                      Alert.alert('UTR Error', formatApiError(err, 'Could not submit UTR'));
                    } finally {
                      setSubmittingUtr(false);
                    }
                  }}
                  style={{ backgroundColor: '#0f172a', paddingHorizontal: 12, minHeight: 40, borderRadius: 8, justifyContent: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{submittingUtr ? '...' : 'Submit UTR'}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
        <View style={{ gap: 10 }}>
          <TouchableOpacity
            onPress={() => {
              setPlacedOrder(null);
              navigation?.navigate('Orders');
            }}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>{strings.viewMyOrders}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setPlacedOrder(null);
              navigation?.navigate('Shop');
            }}
            style={[styles.primaryBtn, { backgroundColor: '#0f172a' }]}
          >
            <Text style={styles.primaryBtnText}>{strings.continueShopping}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const mapsUrl = storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address);
  const addressConfigured = Boolean(storeConfig?.addressConfigured ?? isStoreAddressConfigured(storeConfig?.address));
  const shopDisplayAddr =
    lang === 'hi' && storeConfig?.address?.addressHi
      ? storeConfig.address.addressHi
      : formatStoreAddress(storeConfig?.address);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 30, gap: 10 }}>
      <Text style={styles.heading}>
        {strings.cart} ({cart.reduce((s, c) => s + c.quantity, 0)})
      </Text>
      {cart.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.empty}>{strings.emptyCart}</Text>
          <TouchableOpacity onPress={() => navigation?.navigate('Shop')} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{strings.startShopping}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          scrollEnabled={false}
          data={cart}
          keyExtractor={(c) => `${c.product._id}-${c.variantId}`}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.product.name}</Text>
                <Text style={styles.itemSub}>
                  {item.variantLabel} • ₹{(item.unitPricePaise / 100).toFixed(0)} × {item.quantity} = ₹
                  {((item.unitPricePaise * item.quantity) / 100).toFixed(0)}
                </Text>
              </View>
              <View style={styles.stepper}>
                <TouchableOpacity onPress={() => updateQty(item.product._id, item.variantId, item.quantity - 1)} style={styles.stepBtn}>
                  <Text style={styles.stepText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.qty}>{item.quantity}</Text>
                <TouchableOpacity onPress={() => updateQty(item.product._id, item.variantId, item.quantity + 1)} style={styles.stepBtn}>
                  <Text style={styles.stepText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      {cart.length > 0 && (
        <View style={styles.footer}>
          {(!user || !isVerifiedAccount) && (
            <View style={{ backgroundColor: '#fffbeb', borderWidth: 1.5, borderColor: '#fcd34d', borderRadius: 12, padding: 12, gap: 8, marginBottom: 10 }}>
              <Text style={{ fontWeight: '900', fontSize: 13, color: '#92400e' }}>
                {strings.verificationRequiredTitle || 'Account Verification Required'}
              </Text>
              <Text style={{ fontSize: 12, color: '#78350f', fontWeight: '600' }}>
                {strings.verificationRequiredNotice || 'Please sign in with Email or Google and verify your account before placing an order.'}
              </Text>
              <TouchableOpacity
                onPress={() => navigation?.navigate('Account')}
                style={[styles.primaryBtn, { backgroundColor: '#0f172a', minHeight: 40 }]}
              >
                <Text style={styles.primaryBtnText}>{strings.verifyAccountBtn || strings.loginBtn}</Text>
              </TouchableOpacity>
            </View>
          )}
          {user && isVerifiedAccount && !user.isPhoneVerified && (
            <View style={{ backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#93c5fd', borderRadius: 10, padding: 10, marginBottom: 10 }}>
              <Text style={{ fontSize: 12, color: '#1e3a8a', fontWeight: '700' }}>
                {strings.unverifiedMobileOrderNotice || 'First-time or cash orders without mobile verification may need quick shopkeeper confirmation.'}
              </Text>
            </View>
          )}

          <Text style={{ fontWeight: '800', fontSize: 13, marginBottom: 6 }}>{strings.step1Fulfillment}</Text>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              onPress={() => {
                setFulfillmentType('pickup');
                setPaymentMethod('pay_at_store');
              }}
              style={[styles.modeBtn, fulfillmentType === 'pickup' && styles.modeBtnActive]}
            >
              <Text style={[styles.modeText, fulfillmentType === 'pickup' && { color: '#fff' }]}>{strings.pickupFromShop}</Text>
            </TouchableOpacity>
            {deliveryEnabled && (
              <TouchableOpacity
                onPress={() => {
                  setFulfillmentType('delivery');
                  setPaymentMethod('cod');
                }}
                style={[styles.modeBtn, fulfillmentType === 'delivery' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, fulfillmentType === 'delivery' && { color: '#fff' }]}>{strings.homeDelivery}</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={{ fontWeight: '800', fontSize: 13, marginBottom: 6 }}>{strings.step2Payment}</Text>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              onPress={() => setPaymentMethod(fulfillmentType === 'pickup' ? 'pay_at_store' : 'cod')}
              style={[styles.modeBtn, (paymentMethod === 'pay_at_store' || paymentMethod === 'cod') && styles.modeBtnActive]}
            >
              <Text style={[styles.modeText, (paymentMethod === 'pay_at_store' || paymentMethod === 'cod') && { color: '#fff' }]}>
                {fulfillmentType === 'pickup' ? strings.payAtStore : strings.payOnDelivery}
              </Text>
            </TouchableOpacity>
            {storeConfig?.paymentSettings?.directUpiEnabled && storeConfig?.paymentSettings?.merchantUpiId ? (
              <TouchableOpacity
                onPress={() => setPaymentMethod('upi_direct')}
                style={[styles.modeBtn, paymentMethod === 'upi_direct' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, paymentMethod === 'upi_direct' && { color: '#fff' }]}>
                  Direct UPI ({storeConfig.paymentSettings.merchantUpiId})
                </Text>
              </TouchableOpacity>
            ) : null}
            {user && storeConfig?.paymentSettings?.razorpayEnabled && (
              <TouchableOpacity
                onPress={() => setPaymentMethod('razorpay')}
                style={[styles.modeBtn, paymentMethod === 'razorpay' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, paymentMethod === 'razorpay' && { color: '#fff' }]}>{strings.payOnlineTestMode}</Text>
              </TouchableOpacity>
            )}
          </View>

          {fulfillmentType === 'pickup' ? (
            <View style={styles.infoCard}>
              <Text style={{ fontWeight: '900', color: '#065f46', fontSize: 13 }}>{strings.shopAddress}</Text>
              <Text style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>
                {addressConfigured ? shopDisplayAddr : strings.addressNotConfiguredNotice}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  onPress={() => Linking.openURL(buildTelUrl(storeConfig?.phone || BUSINESS_CONTACT.phone))}
                  style={styles.miniBtn}
                >
                  <Text style={styles.miniBtnText}>{strings.callShopkeeper}</Text>
                </TouchableOpacity>
                {mapsUrl ? (
                  <TouchableOpacity onPress={() => Linking.openURL(mapsUrl)} style={styles.miniBtn}>
                    <Text style={styles.miniBtnText}>{strings.getDirections}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={{ gap: 8, marginBottom: 10 }}>
              {(user?.addresses || []).length > 0 && (
                <View style={{ gap: 6 }}>
                  {user.addresses.map((a: any) => (
                    <TouchableOpacity
                      key={a._id}
                      onPress={() => setSelectedAddressId(a._id)}
                      style={[styles.addrPick, selectedAddressId === a._id && { borderColor: '#15803d', backgroundColor: '#ecfdf5' }]}
                    >
                      <Text style={{ fontWeight: '900', fontSize: 12 }}>
                        {a.label} — {a.recipientName || user.name}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#475569' }}>
                        {[a.houseNumber, a.village, a.mohalla, a.street, a.district, a.zipCode].filter(Boolean).join(', ')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity onPress={() => setSelectedAddressId(selectedAddressId ? '' : user.addresses[0]._id)}>
                    <Text style={{ color: '#15803d', fontWeight: '800', fontSize: 12 }}>
                      {selectedAddressId ? `+ ${strings.addNewAddress}` : 'Use Saved Address'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              {(!user?.addresses?.length || !selectedAddressId) && <MobileAddressForm value={addrDraft} onChange={setAddrDraft} />}
            </View>
          )}

          <Text style={styles.total}>
            {strings.itemsTotal}: ₹{(subtotalPaise / 100).toFixed(2)} ({strings.pickupFree})
          </Text>
          <TouchableOpacity onPress={placeOrder} disabled={submitting} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{submitting ? '...' : strings.orderNow}</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 14 },
  heading: { fontSize: 20, fontWeight: '900', marginBottom: 4 },
  emptyBox: { backgroundColor: '#fff', padding: 24, borderRadius: 16, gap: 14, alignItems: 'center', marginTop: 20 },
  empty: { textAlign: 'center', fontWeight: '800', color: '#64748b', fontSize: 15 },
  row: { flexDirection: 'row', backgroundColor: '#fff', padding: 12, borderRadius: 14, marginBottom: 8, alignItems: 'center', gap: 10 },
  itemTitle: { fontWeight: '800', fontSize: 15 },
  itemSub: { fontSize: 12, color: '#15803d', fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#15803d', borderRadius: 10 },
  stepBtn: { width: 40, height: 44, justifyContent: 'center', alignItems: 'center' },
  stepText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  qty: { color: '#fff', fontWeight: '900', paddingHorizontal: 8 },
  footer: { backgroundColor: '#fff', padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: '#bbf7d0' },
  input: { borderWidth: 1.5, borderColor: '#bbf7d0', borderRadius: 10, paddingHorizontal: 12, minHeight: 44 },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  modeBtn: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  modeBtnActive: { backgroundColor: '#15803d' },
  modeText: { fontWeight: '800', color: '#15803d', fontSize: 12, textAlign: 'center' },
  infoCard: { backgroundColor: '#ecfdf5', padding: 10, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#bbf7d0' },
  miniBtn: { borderWidth: 1, borderColor: '#15803d', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#fff' },
  miniBtnText: { fontWeight: '800', color: '#15803d', fontSize: 11 },
  addrPick: { borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, backgroundColor: '#fff' },
  total: { fontSize: 16, fontWeight: '900', marginBottom: 10 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  primaryBtnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  confirmBox: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f0fdf4' },
  confirmTitle: { fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 8, color: '#15803d' },
  otpBox: { backgroundColor: '#fff', padding: 20, borderRadius: 16, alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: '#15803d' },
  otpLabel: { fontSize: 13, fontWeight: '700', color: '#475569' },
  otpCode: { fontSize: 34, fontWeight: '900', letterSpacing: 6, color: '#15803d', marginTop: 6 }
});
