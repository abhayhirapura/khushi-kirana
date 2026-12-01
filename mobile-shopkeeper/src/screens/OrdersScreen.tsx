import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert } from 'react-native';
import ShopkeeperAPI from '../services/api';

export default function OrdersScreen() {
  const [orders, setOrders] = useState<any[]>([]);
  const [otpMap, setOtpMap] = useState<Record<string, string>>({});

  const load = () => {
    ShopkeeperAPI.get('/admin/orders').then(({ data }) => setOrders(data || [])).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const togglePack = async (orderId: string, itemId: string, packed: boolean) => {
    await ShopkeeperAPI.put(`/admin/orders/${orderId}/pack-item`, { itemId, packed });
    load();
  };

  const markReady = async (id: string) => {
    await ShopkeeperAPI.put(`/admin/orders/${id}/status`, { fulfillmentStatus: 'ready_for_pickup' });
    load();
  };

  const verifyOtp = async (id: string) => {
    try {
      await ShopkeeperAPI.post(`/admin/orders/${id}/verify-pickup`, {
        otp: otpMap[id],
        markStorePaymentCollected: true
      });
      Alert.alert('Verified', 'Pickup completed!');
      load();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'OTP invalid');
    }
  };

  return (
    <View style={styles.screen}>
      <TouchableOpacity onPress={load} style={styles.refreshBtn}>
        <Text style={styles.btnText}>Refresh Orders ({orders.length})</Text>
      </TouchableOpacity>
      <FlatList
        data={orders}
        keyExtractor={(o) => o._id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.bold}>{item.orderNumber} — ₹{((item.pricing?.totalPayablePaise || 0) / 100).toFixed(0)}</Text>
            <Text style={styles.sub}>{item.fulfillmentType.toUpperCase()} • {item.fulfillmentStatus}</Text>
            {(item.orderItems || []).map((line: any) => (
              <TouchableOpacity
                key={line._id}
                onPress={() => togglePack(item._id, line._id, !line.packed)}
                style={[styles.packItem, line.packed && styles.packDone]}
              >
                <Text style={styles.packText}>{line.packed ? '[✓]' : '[ ]'} {line.name} ({line.variantLabel}) × {line.quantity}</Text>
              </TouchableOpacity>
            ))}
            {['placed', 'confirmed', 'packing'].includes(item.fulfillmentStatus) && (
              <TouchableOpacity onPress={() => markReady(item._id)} style={styles.actionBtn}>
                <Text style={styles.btnText}>Mark Ready for Pickup</Text>
              </TouchableOpacity>
            )}
            {item.fulfillmentStatus === 'ready_for_pickup' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TextInput
                  placeholder="Pickup OTP / QR"
                  value={otpMap[item._id] || ''}
                  onChangeText={(t) => setOtpMap({ ...otpMap, [item._id]: t })}
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                />
                <TouchableOpacity onPress={() => verifyOtp(item._id)} style={styles.actionBtn}>
                  <Text style={styles.btnText}>Verify</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#cbd5e1' },
  bold: { fontSize: 16, fontWeight: '900' },
  sub: { fontSize: 13, color: '#475569', fontWeight: '600', marginBottom: 6 },
  packItem: { padding: 8, borderRadius: 8, backgroundColor: '#f1f5f9', marginTop: 4 },
  packDone: { backgroundColor: '#dcfce7' },
  packText: { fontSize: 13, fontWeight: '700' },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 46, marginBottom: 8 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 46, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  refreshBtn: { backgroundColor: '#064e3b', borderRadius: 10, minHeight: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: '900' }
});
