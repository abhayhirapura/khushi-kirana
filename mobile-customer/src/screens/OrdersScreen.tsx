import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

export default function OrdersScreen() {
  const { user, strings } = useMobileStore();
  const [orders, setOrders] = useState<any[]>([]);

  const loadOrders = () => {
    if (!user) return;
    MobileAPI.get('/orders/myorders').then(({ data }) => setOrders(data || [])).catch(() => {});
  };

  useEffect(() => {
    loadOrders();
  }, [user]);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{strings.myOrders}</Text>
        <TouchableOpacity onPress={loadOrders} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {!user ? (
        <Text style={styles.info}>Please login with Mobile OTP in Account tab to view order history.</Text>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o._id}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.orderNum}>{item.orderNumber}</Text>
              <Text style={styles.status}>
                {item.fulfillmentType.toUpperCase()} • {item.fulfillmentStatus.replace(/_/g, ' ').toUpperCase()}
              </Text>
              <Text style={styles.total}>₹{((item.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}</Text>
              {item.pickupDetails?.pickupOtp && (
                <Text style={styles.otp}>Pickup OTP: {item.pickupDetails.pickupOtp}</Text>
              )}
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
  refreshBtn: { backgroundColor: '#15803d', paddingHorizontal: 14, minHeight: 40, borderRadius: 10, justifyContent: 'center' },
  refreshText: { color: '#fff', fontWeight: '800' },
  info: { textAlign: 'center', marginTop: 40, fontWeight: '700', color: '#475569' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 14, marginBottom: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  orderNum: { fontSize: 16, fontWeight: '900' },
  status: { fontSize: 12, fontWeight: '800', color: '#15803d', marginTop: 2 },
  total: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  otp: { fontSize: 16, fontWeight: '900', color: '#0f172a', marginTop: 6 }
});
