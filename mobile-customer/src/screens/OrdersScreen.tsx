import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput,
  Image
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { BUSINESS_CONTACT, buildTelUrl, buildWhatsAppUrl, buildStoreMapsUrl } from '@khushi/shared';
import MobileAPI, { formatApiError, isNetworkFailure } from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

export default function OrdersScreen({ navigation }: any) {
  const { user, strings, storeConfig, refreshStoreConfig, addToCart, reportNetworkState, reconnectTick } = useMobileStore();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [utrMap, setUtrMap] = useState<Record<string, string>>({});

  const loadOrders = useCallback(
    async (isPull = false) => {
      refreshStoreConfig();
      if (!user) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const { data } = await MobileAPI.get('/orders/myorders');
        setOrders(Array.isArray(data) ? data : []);
        reportNetworkState(false);
      } catch (err: any) {
        if (isNetworkFailure(err)) reportNetworkState(true);
        setErrorMsg(formatApiError(err, strings.networkErrorTitle));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, refreshStoreConfig, reportNetworkState, strings.networkErrorTitle]
  );

  useEffect(() => {
    loadOrders(false);
  }, [user, reconnectTick]);

  useFocusEffect(
    useCallback(() => {
      if (user) loadOrders(false);
    }, [user, loadOrders])
  );

  const repeatOrder = (order: any) => {
    for (const line of order.orderItems || []) {
      const prodObj = {
        _id: line.product,
        name: line.name,
        sellingPricePaise: line.unitPricePaise,
        image: line.image
      };
      const variantObj = {
        _id: line.variantId || 'default',
        label: line.variantLabel || 'Standard',
        sellingPricePaise: line.unitPricePaise
      };
      addToCart(prodObj, variantObj, line.quantity || 1);
    }
    Alert.alert(strings.repeatOrder, 'Order items added to your basket!');
    navigation?.navigate('Basket');
  };

  const cancelOrder = async (orderId: string) => {
    try {
      await MobileAPI.post(`/orders/${orderId}/cancel`, { reason: 'Customer cancelled via mobile app' });
      loadOrders(false);
    } catch (err: any) {
      Alert.alert('Cancel Failed', formatApiError(err, 'Unable to cancel this order'));
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{strings.myOrders}</Text>
        <TouchableOpacity onPress={() => loadOrders(false)} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>{strings.refresh}</Text>
        </TouchableOpacity>
      </View>

      {!user ? (
        <View style={styles.emptyBox}>
          <Text style={styles.info}>{strings.verificationRequiredNotice || `Please sign in with Email or Google in ${strings.account} tab to view orders & pickup OTPs.`}</Text>
          <TouchableOpacity onPress={() => navigation?.navigate('Account')} style={styles.refreshBtn}>
            <Text style={styles.refreshText}>{strings.loginBtn}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o._id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadOrders(true)} colors={['#15803d']} />}
          ListHeaderComponent={
            <>
              {loading && orders.length === 0 ? <ActivityIndicator size="large" color="#15803d" style={{ marginVertical: 20 }} /> : null}
              {errorMsg ? (
                <View style={styles.errBox}>
                  <Text style={styles.errText}>{errorMsg}</Text>
                  <TouchableOpacity onPress={() => loadOrders(false)} style={styles.retryBtn}>
                    <Text style={styles.refreshText}>{strings.retry}</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </>
          }
          ListEmptyComponent={
            !loading && !errorMsg ? (
              <Text style={styles.info}>No orders placed yet. Start shopping from the catalog!</Text>
            ) : null
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.orderNum}>{item.orderNumber}</Text>
                <Text style={styles.total}>₹{((item.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}</Text>
              </View>
              <Text style={styles.status}>
                {item.fulfillmentType?.toUpperCase()} • {item.fulfillmentStatus?.replace(/_/g, ' ').toUpperCase()} •{' '}
                {item.paymentStatus?.toUpperCase()}
              </Text>
              {item.requiresShopkeeperApproval && item.approvalStatus === 'pending_approval' && item.fulfillmentStatus !== 'cancelled' && (
                <View style={{ backgroundColor: '#fffbeb', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#fcd34d', marginVertical: 4 }}>
                  <Text style={{ fontWeight: '900', fontSize: 12, color: '#92400e' }}>
                    {strings.pendingShopkeeperApproval || 'Shopkeeper Approval Pending'}
                  </Text>
                  {item.approvalReason ? <Text style={{ fontSize: 11, color: '#78350f' }}>{item.approvalReason}</Text> : null}
                </View>
              )}
              {item.approvalStatus === 'rejected' && (
                <View style={{ backgroundColor: '#fef2f2', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#fca5a5', marginVertical: 4 }}>
                  <Text style={{ fontWeight: '900', fontSize: 12, color: '#991b1b' }}>Order Rejected by Shopkeeper</Text>
                  {item.approvalReason ? <Text style={{ fontSize: 11, color: '#991b1b' }}>{item.approvalReason}</Text> : null}
                </View>
              )}
              {(item.orderItems || []).map((line: any, idx: number) => (
                <Text key={line._id || idx} style={styles.lineItem}>
                  • {line.name} ({line.variantLabel}) × {line.quantity}
                </Text>
              ))}
              {item.pickupDetails?.pickupOtp && item.fulfillmentStatus !== 'completed' && item.fulfillmentStatus !== 'cancelled' && (
                <View style={styles.otpBadge}>
                  <Text style={styles.otp}>Pickup OTP: {item.pickupDetails.pickupOtp}</Text>
                </View>
              )}
              {item.paymentMethod === 'upi_direct' && item.paymentStatus === 'paid' && (
                <View style={{ backgroundColor: '#ecfdf5', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#6ee7b7', marginVertical: 6 }}>
                  <Text style={{ fontWeight: '900', fontSize: 12, color: '#065f46' }}>
                    Direct UPI Receipt Confirmed
                  </Text>
                  {item.directUpiDetails?.verifiedUtr ? (
                    <Text style={{ fontSize: 11, color: '#047857', marginTop: 2 }}>
                      Verified UTR: {item.directUpiDetails.verifiedUtr}
                    </Text>
                  ) : null}
                </View>
              )}
              {item.paymentMethod === 'upi_direct' && item.paymentStatus !== 'paid' && item.fulfillmentStatus !== 'cancelled' && (
                <View style={{ backgroundColor: '#fffbeb', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#fcd34d', marginVertical: 6, gap: 6 }}>
                  <Text style={{ fontWeight: '900', fontSize: 12, color: '#92400e' }}>
                    Direct UPI ({item.directUpiDetails?.verificationStatus === 'submitted' ? 'Pending Shopkeeper Verification' : item.directUpiDetails?.verificationStatus === 'rejected' ? 'Rejected - Verify & Resubmit UTR' : 'Awaiting Payment'})
                  </Text>
                  {(item.directUpiDetails?.qrCodeDataUrl || storeConfig?.paymentSettings?.merchantQrImageUrl) ? (
                    <View style={{ alignItems: 'center', backgroundColor: '#fff', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0' }}>
                      <Image
                        source={{ uri: item.directUpiDetails.qrCodeDataUrl || storeConfig.paymentSettings.merchantQrImageUrl }}
                        style={{ width: 150, height: 150 }}
                        resizeMode="contain"
                      />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#334155', marginTop: 4 }}>
                        ₹{((item.pricing?.totalPayablePaise || 0) / 100).toFixed(2)} • Ref {item.orderNumber}
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748b' }}>GPay / PhonePe / Paytm / BHIM</Text>
                    </View>
                  ) : null}
                  {item.directUpiDetails?.upiUri ? (
                    <TouchableOpacity
                      onPress={() => Linking.openURL(item.directUpiDetails.upiUri)}
                      style={[styles.refreshBtn, { backgroundColor: '#15803d', alignSelf: 'flex-start' }]}
                    >
                      <Text style={[styles.refreshText, { fontSize: 12 }]}>Pay via GPay / PhonePe / Paytm</Text>
                    </TouchableOpacity>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <TextInput
                      placeholder={item.directUpiDetails?.submittedRef ? `Ref: ${item.directUpiDetails.submittedRef}` : 'Enter UPI Ref / UTR'}
                      value={utrMap[item._id] || ''}
                      onChangeText={(t) => setUtrMap((p) => ({ ...p, [item._id]: t }))}
                      style={{ flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 8, minHeight: 36, backgroundColor: '#fff', fontSize: 12 }}
                    />
                    <TouchableOpacity
                      onPress={async () => {
                        try {
                          await MobileAPI.post(`/orders/${item._id}/upi-reference`, { utrRef: utrMap[item._id] || '' });
                          Alert.alert('Submitted', 'UPI reference sent. Shopkeeper will confirm after checking bank app.');
                          setUtrMap((p) => ({ ...p, [item._id]: '' }));
                          loadOrders(false);
                        } catch (err: any) {
                          Alert.alert('UPI Error', formatApiError(err, 'Invalid UTR'));
                        }
                      }}
                      style={[styles.refreshBtn, { backgroundColor: '#0f172a' }]}
                    >
                      <Text style={[styles.refreshText, { fontSize: 11 }]}>Submit UTR</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <TouchableOpacity onPress={() => repeatOrder(item)} style={styles.refreshBtn}>
                  <Text style={[styles.refreshText, { fontSize: 12 }]}>{strings.repeatOrder}</Text>
                </TouchableOpacity>
                {['placed', 'confirmed', 'packing'].includes(item.fulfillmentStatus) && (
                  <TouchableOpacity
                    onPress={() => cancelOrder(item._id)}
                    style={[styles.refreshBtn, { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fca5a5' }]}
                  >
                    <Text style={{ color: '#dc2626', fontWeight: '800', fontSize: 12 }}>{strings.cancelOrder}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => Linking.openURL(buildTelUrl(storeConfig?.customerSupportPhone || storeConfig?.phone || BUSINESS_CONTACT.phone))}
                  style={[styles.refreshBtn, { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#86efac' }]}
                >
                  <Text style={{ color: '#15803d', fontWeight: '800', fontSize: 12 }}>{strings.callShopkeeper}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    Linking.openURL(
                      buildWhatsAppUrl(
                        storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
                        `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, Order ${item.orderNumber} ke liye madad chahiye.`
                      )
                    )
                  }
                  style={[styles.refreshBtn, { backgroundColor: '#16a34a' }]}
                >
                  <Text style={[styles.refreshText, { fontSize: 12 }]}>{strings.chatOnWhatsapp}</Text>
                </TouchableOpacity>
                {item.fulfillmentType === 'pickup' && (storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address)) ? (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address))}
                    style={[styles.refreshBtn, { backgroundColor: '#0f172a' }]}
                  >
                    <Text style={[styles.refreshText, { fontSize: 12 }]}>{strings.getDirections}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '900' },
  refreshBtn: { backgroundColor: '#15803d', paddingHorizontal: 14, minHeight: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  refreshText: { color: '#fff', fontWeight: '800' },
  emptyBox: { backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', gap: 12, marginTop: 20 },
  info: { textAlign: 'center', fontWeight: '700', color: '#475569' },
  errBox: { backgroundColor: '#fef2f2', padding: 12, borderRadius: 12, marginBottom: 10, gap: 8, borderWidth: 1, borderColor: '#fca5a5' },
  errText: { color: '#991b1b', fontWeight: '700' },
  retryBtn: { backgroundColor: '#dc2626', minHeight: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 14, marginBottom: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  orderNum: { fontSize: 16, fontWeight: '900' },
  status: { fontSize: 12, fontWeight: '800', color: '#15803d', marginTop: 3, marginBottom: 6 },
  lineItem: { fontSize: 12, color: '#334155', fontWeight: '600', marginTop: 2 },
  total: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  otpBadge: { backgroundColor: '#ecfdf5', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, marginTop: 8, borderWidth: 1, borderColor: '#86efac' },
  otp: { fontSize: 15, fontWeight: '900', color: '#065f46' }
});
