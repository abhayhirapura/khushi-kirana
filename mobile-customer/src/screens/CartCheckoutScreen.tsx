import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

export default function CartCheckoutScreen() {
  const { cart, updateQty, clearCart, user, storeConfig, strings } = useMobileStore();
  const [fulfillmentType, setFulfillmentType] = useState<'pickup' | 'delivery'>('pickup');
  const [paymentMethod, setPaymentMethod] = useState('pay_at_store');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [placedOrder, setPlacedOrder] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  const deliveryEnabled = Boolean(storeConfig?.deliveryConfig?.enabled);
  const subtotalPaise = cart.reduce((s, c) => s + c.unitPricePaise * c.quantity, 0);

  const placeOrder = async () => {
    if (!cart.length) return;
    setSubmitting(true);
    try {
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

      const { data } = await MobileAPI.post('/orders', {
        orderItems: cart.map((c) => ({
          product: c.product._id,
          variantId: c.variantId !== 'default' ? c.variantId : undefined,
          quantity: c.quantity
        })),
        fulfillmentType,
        paymentMethod,
        guestContact: !user ? { name: guestName, phone: guestPhone, verified: true } : undefined,
        source: 'mobile',
        idempotencyKey: `mob_${Date.now()}`
      });
      clearCart();
      setPlacedOrder(data);
    } catch (err: any) {
      Alert.alert('Order Error', err?.response?.data?.message || 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <View style={styles.confirmBox}>
        <Text style={styles.confirmTitle}>Order Placed: {placedOrder.orderNumber}</Text>
        {placedOrder.pickupDetails?.pickupOtp && (
          <View style={styles.otpBox}>
            <Text style={styles.otpLabel}>{strings.showOtpAtShop}</Text>
            <Text style={styles.otpCode}>{placedOrder.pickupDetails.pickupOtp}</Text>
          </View>
        )}
        <TouchableOpacity onPress={() => setPlacedOrder(null)} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>Continue Shopping</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{strings.cart} ({cart.length})</Text>
      <FlatList
        data={cart}
        keyExtractor={(c) => `${c.product._id}-${c.variantId}`}
        ListEmptyComponent={<Text style={styles.empty}>{strings.emptyCart}</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{item.product.name}</Text>
              <Text style={styles.itemSub}>{item.variantLabel} • ₹{(item.unitPricePaise / 100).toFixed(0)}</Text>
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

      {cart.length > 0 && (
        <View style={styles.footer}>
          {!user && (
            <View style={{ gap: 8, marginBottom: 8 }}>
              <TextInput placeholder="Your Name" value={guestName} onChangeText={setGuestName} style={styles.input} />
              <TextInput placeholder="Mobile Number" keyboardType="phone-pad" value={guestPhone} onChangeText={setGuestPhone} style={styles.input} />
            </View>
          )}
          <View style={styles.toggleRow}>
            <TouchableOpacity
              onPress={() => { setFulfillmentType('pickup'); setPaymentMethod('pay_at_store'); }}
              style={[styles.modeBtn, fulfillmentType === 'pickup' && styles.modeBtnActive]}
            >
              <Text style={[styles.modeText, fulfillmentType === 'pickup' && { color: '#fff' }]}>Store Pickup (Free)</Text>
            </TouchableOpacity>
            {deliveryEnabled && (
              <TouchableOpacity
                onPress={() => { setFulfillmentType('delivery'); setPaymentMethod('cod'); }}
                style={[styles.modeBtn, fulfillmentType === 'delivery' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, fulfillmentType === 'delivery' && { color: '#fff' }]}>Home Delivery</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.total}>Estimated Total: ₹{(subtotalPaise / 100).toFixed(2)}</Text>
          <TouchableOpacity onPress={placeOrder} disabled={submitting} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{submitting ? 'Placing...' : strings.orderNow}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 14 },
  heading: { fontSize: 20, fontWeight: '900', marginBottom: 10 },
  empty: { textAlign: 'center', marginTop: 40, fontWeight: '700', color: '#64748b' },
  row: { flexDirection: 'row', backgroundColor: '#fff', padding: 12, borderRadius: 14, marginBottom: 8, alignItems: 'center' },
  itemTitle: { fontWeight: '800', fontSize: 15 },
  itemSub: { fontSize: 12, color: '#15803d', fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#15803d', borderRadius: 10 },
  stepBtn: { width: 40, height: 44, justifyContent: 'center', alignItems: 'center' },
  stepText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  qty: { color: '#fff', fontWeight: '900', paddingHorizontal: 8 },
  footer: { backgroundColor: '#fff', padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: '#bbf7d0' },
  input: { borderWidth: 1.5, borderColor: '#bbf7d0', borderRadius: 10, paddingHorizontal: 12, minHeight: 44 },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  modeBtn: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center', alignItems: 'center' },
  modeBtnActive: { backgroundColor: '#15803d' },
  modeText: { fontWeight: '800', color: '#15803d', fontSize: 13 },
  total: { fontSize: 18, fontWeight: '900', marginBottom: 10 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  confirmBox: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f0fdf4' },
  confirmTitle: { fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 16, color: '#15803d' },
  otpBox: { backgroundColor: '#fff', padding: 20, borderRadius: 16, alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: '#15803d' },
  otpLabel: { fontSize: 13, fontWeight: '700', color: '#475569' },
  otpCode: { fontSize: 34, fontWeight: '900', letterSpacing: 6, color: '#15803d', marginTop: 6 }
});
