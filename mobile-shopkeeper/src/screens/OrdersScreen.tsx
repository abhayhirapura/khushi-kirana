import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import ShopkeeperAPI, { formatApiError } from '../services/api';

export default function OrdersScreen() {
  const [orders, setOrders] = useState<any[]>([]);
  const [otpMap, setOtpMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const { data } = await ShopkeeperAPI.get('/admin/orders');
      setOrders(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(formatApiError(err, 'Unable to load orders'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const togglePack = async (orderId: string, itemId: string, packed: boolean) => {
    try {
      await ShopkeeperAPI.put(`/admin/orders/${orderId}/pack-item`, { itemId, packed });
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to update pack item'));
    }
  };

  const markReady = async (id: string) => {
    setBusyId(id);
    try {
      await ShopkeeperAPI.put(`/admin/orders/${id}/status`, { fulfillmentStatus: 'ready_for_pickup' });
      Alert.alert('Ready', 'Customer can now pick up with their OTP!');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to mark ready'));
    } finally {
      setBusyId(null);
    }
  };

  const approveOrder = async (id: string) => {
    setBusyId(id);
    try {
      await ShopkeeperAPI.post(`/admin/orders/${id}/approve`, { note: 'Approved via shopkeeper app' });
      Alert.alert('Approved', 'Order approved and ready for packing.');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to approve order'));
    } finally {
      setBusyId(null);
    }
  };

  const rejectOrder = async (id: string) => {
    setBusyId(id);
    try {
      await ShopkeeperAPI.post(`/admin/orders/${id}/reject`, { reason: 'Rejected after shopkeeper review' });
      Alert.alert('Rejected', 'Order cancelled and reserved stock restored.');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to reject order'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDirectUpi = async (item: any) => {
    const utr = (otpMap[`utr_${item._id}`] || item.directUpiDetails?.submittedRef || '').trim();
    if (utr.length < 6) {
      Alert.alert('Enter UTR', 'Enter verified 6+ char bank UTR / transaction reference after checking your UPI app.');
      return;
    }
    setBusyId(item._id);
    try {
      await ShopkeeperAPI.post(`/admin/orders/${item._id}/confirm-upi`, { action: 'confirm', verifiedUtr: utr });
      Alert.alert('Confirmed', `Direct UPI verified for ${item.orderNumber}`);
      load(false);
    } catch (err: any) {
      Alert.alert('UPI Verify Error', formatApiError(err, 'Could not verify UPI'));
    } finally {
      setBusyId(null);
    }
  };

  const rejectDirectUpi = async (item: any) => {
    setBusyId(item._id);
    try {
      await ShopkeeperAPI.post(`/admin/orders/${item._id}/confirm-upi`, {
        action: 'reject',
        rejectionReason: 'Payment not received in shopkeeper bank/UPI app'
      });
      Alert.alert('Rejected', `Marked Direct UPI payment as not received for ${item.orderNumber}`);
      load(false);
    } catch (err: any) {
      Alert.alert('UPI Reject Error', formatApiError(err, 'Could not reject UPI payment'));
    } finally {
      setBusyId(null);
    }
  };

  const verifyOtp = async (id: string) => {
    const code = (otpMap[id] || '').trim();
    if (!code) {
      Alert.alert('OTP Required', 'Enter the customer pickup OTP shown on their app.');
      return;
    }
    setBusyId(id);
    try {
      await ShopkeeperAPI.post(`/admin/orders/${id}/verify-pickup`, {
        otp: code,
        markStorePaymentCollected: true
      });
      Alert.alert('Verified', 'Pickup completed & payment marked collected!');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'OTP invalid'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <TouchableOpacity onPress={() => load(false)} style={styles.refreshBtn}>
        <Text style={styles.btnText}>Refresh Orders ({orders.length})</Text>
      </TouchableOpacity>

      {errorMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => load(false)} style={styles.retryBtn}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {loading && orders.length === 0 ? (
        <View style={{ paddingVertical: 40, alignItems: 'center', gap: 10 }}>
          <ActivityIndicator size="large" color="#064e3b" />
          <Text style={styles.sub}>Loading shop orders...</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o._id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#064e3b']} />}
          ListEmptyComponent={!errorMsg ? <Text style={styles.empty}>No customer orders yet.</Text> : null}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.bold}>
                {item.orderNumber} — ₹{((item.pricing?.totalPayablePaise || 0) / 100).toFixed(0)}
              </Text>
              <Text style={styles.sub}>
                {item.fulfillmentType?.toUpperCase()} • {item.fulfillmentStatus} • {item.paymentStatus?.toUpperCase()}
              </Text>
              {item.user?.name || item.guestContact?.name ? (
                <Text style={styles.sub}>
                  Customer: {item.user?.name || item.guestContact?.name} ({item.user?.phone || item.guestContact?.phone || ''})
                </Text>
              ) : null}
              {(item.orderItems || []).map((line: any) => (
                <TouchableOpacity
                  key={line._id}
                  onPress={() => togglePack(item._id, line._id, !line.packed)}
                  style={[styles.packItem, line.packed && styles.packDone]}
                >
                  <Text style={styles.packText}>
                    {line.packed ? '[✓]' : '[ ]'} {line.name} ({line.variantLabel}) × {line.quantity}
                  </Text>
                </TouchableOpacity>
              ))}
              {item.requiresShopkeeperApproval && item.approvalStatus === 'pending_approval' && item.fulfillmentStatus !== 'cancelled' && (
                <View style={{ marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: '#fffbeb', borderWidth: 1.5, borderColor: '#f59e0b', gap: 6 }}>
                  <Text style={{ fontWeight: '900', fontSize: 12, color: '#92400e' }}>
                    Shopkeeper Approval Required: {item.approvalReason || 'Review before packing'}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => approveOrder(item._id)}
                      disabled={busyId === item._id}
                      style={[styles.actionBtn, { flex: 1, marginTop: 0, backgroundColor: '#15803d', minHeight: 40 }]}
                    >
                      <Text style={styles.btnText}>Approve Order</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => rejectOrder(item._id)}
                      disabled={busyId === item._id}
                      style={[styles.actionBtn, { flex: 1, marginTop: 0, backgroundColor: '#dc2626', minHeight: 40 }]}
                    >
                      <Text style={styles.btnText}>Reject &amp; Restore</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              {['placed', 'confirmed', 'packing'].includes(item.fulfillmentStatus) && item.approvalStatus !== 'pending_approval' && (
                <TouchableOpacity
                  onPress={() => markReady(item._id)}
                  disabled={busyId === item._id}
                  style={styles.actionBtn}
                >
                  <Text style={styles.btnText}>Mark Ready for Pickup</Text>
                </TouchableOpacity>
              )}
              {item.fulfillmentStatus === 'ready_for_pickup' && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <TextInput
                    placeholder="Pickup OTP"
                    keyboardType="number-pad"
                    value={otpMap[item._id] || ''}
                    onChangeText={(t) => setOtpMap({ ...otpMap, [item._id]: t })}
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  />
                  <TouchableOpacity
                    onPress={() => verifyOtp(item._id)}
                    disabled={busyId === item._id}
                    style={[styles.actionBtn, { marginTop: 0 }]}
                  >
                    <Text style={styles.btnText}>Verify</Text>
                  </TouchableOpacity>
                </View>
              )}
              {item.paymentMethod === 'upi_direct' && item.paymentStatus === 'paid' && (
                <View style={{ marginTop: 8, padding: 8, borderRadius: 8, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#6ee7b7' }}>
                  <Text style={{ fontWeight: '900', fontSize: 12, color: '#065f46' }}>
                    Direct UPI Confirmed • Verified UTR: {item.directUpiDetails?.verifiedUtr || 'Manual Confirm'}
                  </Text>
                </View>
              )}
              {item.paymentMethod === 'upi_direct' && item.paymentStatus !== 'paid' && item.fulfillmentStatus !== 'cancelled' && (
                <View style={{ marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fcd34d', gap: 6 }}>
                  <Text style={{ fontWeight: '900', fontSize: 12, color: '#92400e' }}>
                    Direct UPI {item.directUpiDetails?.verificationStatus === 'rejected' ? 'Rejected' : 'Pending'} {item.directUpiDetails?.submittedRef ? `(Cust Ref: ${item.directUpiDetails.submittedRef})` : ''}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <TextInput
                      placeholder="Verified Bank UTR"
                      value={otpMap[`utr_${item._id}`] ?? item.directUpiDetails?.submittedRef ?? ''}
                      onChangeText={(t) => setOtpMap({ ...otpMap, [`utr_${item._id}`]: t })}
                      style={[styles.input, { flex: 1, marginBottom: 0, backgroundColor: '#fff' }]}
                    />
                    <TouchableOpacity
                      onPress={() => confirmDirectUpi(item)}
                      disabled={busyId === item._id}
                      style={[styles.actionBtn, { marginTop: 0, backgroundColor: '#15803d' }]}
                    >
                      <Text style={styles.btnText}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => rejectDirectUpi(item)}
                      disabled={busyId === item._id}
                      style={[styles.actionBtn, { marginTop: 0, backgroundColor: '#dc2626' }]}
                    >
                      <Text style={styles.btnText}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#cbd5e1' },
  bold: { fontSize: 16, fontWeight: '900' },
  sub: { fontSize: 13, color: '#475569', fontWeight: '600', marginBottom: 4 },
  empty: { textAlign: 'center', marginTop: 30, fontWeight: '700', color: '#64748b' },
  errBox: { backgroundColor: '#fef2f2', padding: 12, borderRadius: 10, marginBottom: 10, gap: 8, borderWidth: 1, borderColor: '#fca5a5' },
  errText: { color: '#991b1b', fontWeight: '700' },
  retryBtn: { backgroundColor: '#dc2626', minHeight: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  packItem: { padding: 8, borderRadius: 8, backgroundColor: '#f1f5f9', marginTop: 4 },
  packDone: { backgroundColor: '#dcfce7' },
  packText: { fontSize: 13, fontWeight: '700' },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 46, marginBottom: 8 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 46, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  refreshBtn: { backgroundColor: '#064e3b', borderRadius: 10, minHeight: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: '900' }
});
