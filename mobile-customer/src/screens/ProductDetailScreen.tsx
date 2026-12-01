import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Linking } from 'react-native';
import { BUSINESS_CONTACT, buildTelUrl, buildWhatsAppUrl } from '@khushi/shared';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

export default function ProductDetailScreen({ route }: any) {
  const { productId } = route.params;
  const { addToCart, strings, user, storeConfig } = useMobileStore();
  const [product, setProduct] = useState<any>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    MobileAPI.get(`/products/${productId}`).then(({ data }) => setProduct(data)).catch(() => {});
  }, [productId]);

  if (!product) {
    return (
      <View style={styles.center}>
        <Text style={styles.bold}>Loading product...</Text>
      </View>
    );
  }

  const variants = product.variants || [];
  const activeVar = variants[selectedIdx] || null;
  const price = activeVar ? activeVar.price : product.price;
  const inStock = activeVar ? activeVar.inStock : product.inStock;

  const subscribeStockAlert = async () => {
    if (!user) {
      Alert.alert('Login Required', 'Please login with Mobile OTP to get back-in-stock alerts.');
      return;
    }
    await MobileAPI.post(`/products/${product._id}/stock-alert`);
    Alert.alert('Subscribed', 'We will notify you as soon as this item is restocked.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ gap: 12, paddingBottom: 30 }}>
      <View style={styles.card}>
        <Text style={styles.sub}>{product.category} • {product.subcategory}</Text>
        <Text style={styles.title}>{product.name}</Text>
        {product.localNames?.[0] && <Text style={styles.local}>{product.localNames[0]}</Text>}
        <Text style={styles.desc}>{product.description}</Text>

        {variants.length > 0 && (
          <View style={styles.varRow}>
            {variants.map((v: any, idx: number) => (
              <TouchableOpacity
                key={v._id || v.label}
                onPress={() => setSelectedIdx(idx)}
                style={[styles.varChip, idx === selectedIdx && styles.varChipActive]}
              >
                <Text style={[styles.varText, idx === selectedIdx && { color: '#fff' }]}>
                  {v.label} (₹{v.price})
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.price}>₹{price}</Text>
        {inStock ? (
          <TouchableOpacity onPress={() => addToCart(product, activeVar)} style={styles.primaryBtn}>
            <Text style={styles.btnText}>+ {strings.addToCart}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={subscribeStockAlert} style={[styles.primaryBtn, { backgroundColor: '#d97706' }]}>
            <Text style={styles.btnText}>Notify When Back in Stock</Text>
          </TouchableOpacity>
        )}

        <View style={styles.varRow}>
          <TouchableOpacity
            onPress={() =>
              Linking.openURL(
                buildWhatsAppUrl(
                  storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
                  `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, mujhe "${product.name}"${activeVar ? ` (${activeVar.label})` : ''} ke baare mein jaankari chahiye.`
                )
              )
            }
            style={[styles.varChip, { flex: 1, backgroundColor: '#16a34a', borderColor: '#16a34a', alignItems: 'center' }]}
          >
            <Text style={[styles.varText, { color: '#fff' }]}>{strings.chatOnWhatsapp}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Linking.openURL(buildTelUrl(storeConfig?.phone || BUSINESS_CONTACT.phone))}
            style={[styles.varChip, { alignItems: 'center' }]}
          >
            <Text style={styles.varText}>{strings.callShopkeeper}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  sub: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  title: { fontSize: 20, fontWeight: '900', color: '#0f172a' },
  local: { fontSize: 14, fontWeight: '700', color: '#15803d' },
  desc: { fontSize: 14, color: '#334155', lineHeight: 20 },
  varRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  varChip: { paddingHorizontal: 12, minHeight: 40, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center' },
  varChipActive: { backgroundColor: '#15803d' },
  varText: { fontWeight: '800', fontSize: 12, color: '#15803d' },
  price: { fontSize: 24, fontWeight: '900', color: '#15803d', marginTop: 6 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  bold: { fontWeight: '800' }
});
