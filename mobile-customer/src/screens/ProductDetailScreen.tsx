import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BUSINESS_CONTACT, buildTelUrl, buildWhatsAppUrl } from '@khushi/shared';
import MobileAPI, { formatApiError, isNetworkFailure } from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';
import ProductThumb from '../components/ProductThumb';

export default function ProductDetailScreen({ route, navigation }: any) {
  const { productId } = route.params;
  const {
    addToCart,
    updateQty,
    cart,
    strings,
    user,
    storeConfig,
    isWishlisted,
    toggleWishlist,
    reportNetworkState,
    reconnectTick
  } = useMobileStore();
  const [product, setProduct] = useState<any>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data } = await MobileAPI.get(`/products/${productId}`);
      setProduct(data);
      reportNetworkState(false);
    } catch (err: any) {
      if (isNetworkFailure(err)) reportNetworkState(true);
      setErrorMsg(formatApiError(err, strings.networkErrorTitle));
    } finally {
      setLoading(false);
    }
  }, [productId, reportNetworkState, strings.networkErrorTitle]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct, reconnectTick]);

  if (loading && !product) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#15803d" />
        <Text style={styles.bold}>{strings.loadingProducts}</Text>
      </View>
    );
  }

  if (errorMsg && !product) {
    return (
      <View style={styles.center}>
        <Ionicons name="warning-outline" size={38} color="#dc2626" />
        <Text style={styles.bold}>{errorMsg}</Text>
        <TouchableOpacity onPress={loadProduct} style={styles.primaryBtn}>
          <Text style={styles.btnText}>{strings.retry}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!product) return null;

  const variants = product.variants || [];
  const activeVar = variants[selectedIdx] || null;
  const price = activeVar ? activeVar.price : product.price;
  const mrp = activeVar ? activeVar.mrp : product.mrp;
  const inStock = activeVar ? activeVar.inStock : product.inStock;
  const vId = String(activeVar?._id || 'default');
  const cartEntry = cart.find((c) => c.product._id === product._id && c.variantId === vId);
  const wished = isWishlisted(product._id);

  const subscribeStockAlert = async () => {
    if (!user) {
      Alert.alert(strings.loginBtn, 'Please login with Mobile OTP in Account tab to get back-in-stock alerts.');
      return;
    }
    try {
      await MobileAPI.post(`/products/${product._id}/stock-alert`);
      Alert.alert('Subscribed', 'We will notify you as soon as this item is restocked.');
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to subscribe right now.'));
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ gap: 12, paddingBottom: 30 }}>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <ProductThumb image={product.image} category={product.category} subcategory={product.subcategory} size={110} />
          <View style={{ flex: 1 }}>
            <Text style={styles.sub}>
              {strings.categoryNames?.[product.category] || product.category} •{' '}
              {strings.subcategoryNames?.[product.subcategory] || product.subcategory}
            </Text>
            <Text style={styles.title}>{product.name}</Text>
            {product.brand ? <Text style={styles.brand}>Brand: {product.brand}</Text> : null}
            {product.localNames?.[0] ? <Text style={styles.local}>{product.localNames[0]}</Text> : null}
          </View>
          <TouchableOpacity
            onPress={() => toggleWishlist(product)}
            style={styles.wishBtn}
          >
            <Ionicons name={wished ? 'heart' : 'heart-outline'} size={24} color={wished ? '#dc2626' : '#64748b'} />
          </TouchableOpacity>
        </View>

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

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Text style={styles.price}>₹{price}</Text>
          {mrp && mrp > price ? <Text style={styles.mrp}>₹{mrp}</Text> : null}
        </View>

        {inStock ? (
          cartEntry ? (
            <View style={styles.cartRow}>
              <View style={styles.stepper}>
                <TouchableOpacity onPress={() => updateQty(product._id, vId, cartEntry.quantity - 1)} style={styles.stepBtn}>
                  <Text style={styles.stepText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.stepQty}>{cartEntry.quantity}</Text>
                <TouchableOpacity onPress={() => updateQty(product._id, vId, cartEntry.quantity + 1)} style={styles.stepBtn}>
                  <Text style={styles.stepText}>+</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={() => navigation?.navigate('Basket')}
                style={[styles.primaryBtn, { flex: 1 }]}
              >
                <Text style={styles.btnText}>{strings.cart} ({cart.reduce((s, c) => s + c.quantity, 0)})</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity onPress={() => addToCart(product, activeVar)} style={styles.primaryBtn}>
              <Text style={styles.btnText}>+ {strings.addToCart}</Text>
            </TouchableOpacity>
          )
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

      {Array.isArray(product.alternatives) && product.alternatives.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sub}>Related Varieties / विकल्प</Text>
          {product.alternatives.map((alt: any) => (
            <TouchableOpacity
              key={alt._id}
              onPress={() => navigation?.push('ProductDetail', { productId: alt._id })}
              style={styles.altRow}
            >
              <Text style={{ fontWeight: '800', flex: 1 }}>{alt.name}</Text>
              <Text style={{ fontWeight: '900', color: '#15803d' }}>₹{alt.variants?.[0]?.price || alt.price}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12, backgroundColor: '#f0fdf4' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  sub: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  title: { fontSize: 19, fontWeight: '900', color: '#0f172a', marginTop: 2 },
  brand: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 2 },
  local: { fontSize: 14, fontWeight: '700', color: '#15803d', marginTop: 2 },
  wishBtn: { padding: 6 },
  desc: { fontSize: 14, color: '#334155', lineHeight: 20 },
  varRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  varChip: { paddingHorizontal: 12, minHeight: 40, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center' },
  varChipActive: { backgroundColor: '#15803d' },
  varText: { fontWeight: '800', fontSize: 12, color: '#15803d' },
  price: { fontSize: 24, fontWeight: '900', color: '#15803d', marginTop: 4 },
  mrp: { fontSize: 15, color: '#94a3b8', textDecorationLine: 'line-through', fontWeight: '700' },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  cartRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#15803d', borderRadius: 12 },
  stepBtn: { width: 42, height: 50, justifyContent: 'center', alignItems: 'center' },
  stepText: { color: '#fff', fontWeight: '900', fontSize: 20 },
  stepQty: { color: '#fff', fontWeight: '900', fontSize: 16, paddingHorizontal: 8 },
  altRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  bold: { fontWeight: '800', textAlign: 'center', color: '#334155' }
});
