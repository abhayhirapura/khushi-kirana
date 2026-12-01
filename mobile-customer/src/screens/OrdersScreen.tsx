import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { BUSINESS_CONTACT, buildTelUrl, buildWhatsAppUrl, buildStoreMapsUrl } from '@khushi/shared';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

export default function OrdersScreen() {
  const { user, strings, storeConfig, refreshStoreConfig } = useMobileStore();
  const [orders, setOrders] = useState<any[]>([]);

  const loadOrders = () => {
    refreshStoreConfig();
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
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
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
  refreshBtn: { backgroundColor: '#15803d', paddingHorizontal: 14, minHeight: 40, borderRadius: 10, justifyContent: 'center' },
  refreshText: { color: '#fff', fontWeight: '800' },
  info: { textAlign: 'center', marginTop: 40, fontWeight: '700', color: '#475569' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 14, marginBottom: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  orderNum: { fontSize: 16, fontWeight: '900' },
  status: { fontSize: 12, fontWeight: '800', color: '#15803d', marginTop: 2 },
  total: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  otp: { fontSize: 16, fontWeight: '900', color: '#0f172a', marginTop: 6 }
});
