import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert, ScrollView, Linking } from 'react-native';
import {
  BUSINESS_CONTACT,
  buildTelUrl,
  buildStoreMapsUrl,
  formatStoreAddress,
  isStoreAddressConfigured,
  isValidIndianPhone
} from '@khushi/shared';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';
import MobileAddressForm, { AddressDraft, EMPTY_MOBILE_ADDRESS } from '../components/MobileAddressForm';

export default function CartCheckoutScreen() {
  const { cart, updateQty, clearCart, user, storeConfig, strings, refreshProfile } = useMobileStore();
  const [fulfillmentType, setFulfillmentType] = useState<'pickup' | 'delivery'>('pickup');
  const [paymentMethod, setPaymentMethod] = useState('pay_at_store');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addrDraft, setAddrDraft] = useState<AddressDraft>({ ...EMPTY_MOBILE_ADDRESS });
  const [placedOrder, setPlacedOrder] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  const deliveryEnabled = Boolean(storeConfig?.deliveryConfig?.enabled);
  const subtotalPaise = cart.reduce((s, c) => s + c.unitPricePaise * c.quantity, 0);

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
    setSubmitting(true);
    try {
      let deliveryDetails: any;
      if (fulfillmentType === 'delivery') {
        const saved = user?.addresses?.find((a: any) => a._id === selectedAddressId);
        if (saved) {
          deliveryDetails = { address: saved };
        } else {
          const recName = addrDraft.recipientName.trim() || user?.name || guestName.trim();
          const recPhone = addrDraft.phone.trim() || user?.phone || guestPhone.trim();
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

      const { data } = await MobileAPI.post('/orders', {
        orderItems: cart.map((c) => ({
          product: c.product._id,
          variantId: c.variantId !== 'default' ? c.variantId : undefined,
          quantity: c.quantity
        })),
        fulfillmentType,
        deliveryDetails,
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

  const mapsUrl = storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address);
  const addressConfigured = Boolean(storeConfig?.addressConfigured ?? isStoreAddressConfigured(storeConfig?.address));

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 30, gap: 10 }}>
      <Text style={styles.heading}>{strings.cart} ({cart.length})</Text>
      {cart.length === 0 ? (
        <Text style={styles.empty}>{strings.emptyCart}</Text>
      ) : (
        <FlatList
          scrollEnabled={false}
          data={cart}
          keyExtractor={(c) => `${c.product._id}-${c.variantId}`}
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
      )}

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
              <Text style={[styles.modeText, fulfillmentType === 'pickup' && { color: '#fff' }]}>{strings.pickupFromShop}</Text>
            </TouchableOpacity>
            {deliveryEnabled && (
              <TouchableOpacity
                onPress={() => { setFulfillmentType('delivery'); setPaymentMethod('cod'); }}
                style={[styles.modeBtn, fulfillmentType === 'delivery' && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, fulfillmentType === 'delivery' && { color: '#fff' }]}>{strings.homeDelivery}</Text>
              </TouchableOpacity>
            )}
          </View>

          {fulfillmentType === 'pickup' ? (
            <View style={styles.infoCard}>
              <Text style={{ fontWeight: '900', color: '#065f46', fontSize: 13 }}>{strings.shopAddress}</Text>
              <Text style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>
                {addressConfigured ? formatStoreAddress(storeConfig?.address) : strings.addressNotConfiguredNotice}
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
                      <Text style={{ fontWeight: '900', fontSize: 12 }}>{a.label} — {a.recipientName || user.name}</Text>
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
              {(!user?.addresses?.length || !selectedAddressId) && (
                <MobileAddressForm value={addrDraft} onChange={setAddrDraft} />
              )}
            </View>
          )}

          <Text style={styles.total}>Estimated Total: ₹{(subtotalPaise / 100).toFixed(2)}</Text>
          <TouchableOpacity onPress={placeOrder} disabled={submitting} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{submitting ? 'Placing...' : strings.orderNow}</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 14 },
  heading: { fontSize: 20, fontWeight: '900', marginBottom: 4 },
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
  modeBtn: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  modeBtnActive: { backgroundColor: '#15803d' },
  modeText: { fontWeight: '800', color: '#15803d', fontSize: 12 },
  infoCard: { backgroundColor: '#ecfdf5', padding: 10, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#bbf7d0' },
  miniBtn: { borderWidth: 1, borderColor: '#15803d', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#fff' },
  miniBtnText: { fontWeight: '800', color: '#15803d', fontSize: 11 },
  addrPick: { borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, backgroundColor: '#fff' },
  total: { fontSize: 18, fontWeight: '900', marginBottom: 10 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  confirmBox: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f0fdf4' },
  confirmTitle: { fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 16, color: '#15803d' },
  otpBox: { backgroundColor: '#fff', padding: 20, borderRadius: 16, alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: '#15803d' },
  otpLabel: { fontSize: 13, fontWeight: '700', color: '#475569' },
  otpCode: { fontSize: 34, fontWeight: '900', letterSpacing: 6, color: '#15803d', marginTop: 6 }
});
