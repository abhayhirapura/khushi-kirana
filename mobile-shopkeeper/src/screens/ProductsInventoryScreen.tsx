import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import ShopkeeperAPI from '../services/api';

export default function ProductsInventoryScreen() {
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [stockQty, setStockQty] = useState('50');
  const [stockUnit, setStockUnit] = useState('kg');
  const [cost, setCost] = useState('75');
  const [price, setPrice] = useState('88');
  const [uploadedImageUrl, setUploadedImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);

  const loadAnalytics = () => {
    ShopkeeperAPI.get('/admin/inventory/analytics').then(({ data }) => setAnalytics(data)).catch(() => {});
  };
  useEffect(() => { loadAnalytics(); }, []);

  const uploadPickedAsset = async (assetUri: string, mimeType = 'image/jpeg') => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('image', {
        uri: assetUri,
        name: 'product.jpg',
        type: mimeType
      } as any);
      form.append('cropSquare', 'true');
      const { data } = await ShopkeeperAPI.post('/admin/products/upload-image', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadedImageUrl(data.url);
      Alert.alert('Photo Compressed', `Saved optimized WebP (${(data.sizeBytes / 1024).toFixed(1)} KB)`);
    } catch (err: any) {
      Alert.alert('Upload Failed', err?.response?.data?.message || 'Could not upload photo');
    } finally {
      setUploading(false);
    }
  };

  const pickPhoto = async () => {
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 });
    if (!res.canceled && res.assets?.[0]?.uri) {
      await uploadPickedAsset(res.assets[0].uri, res.assets[0].mimeType || 'image/jpeg');
    }
  };

  const pickGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
    if (!res.canceled && res.assets?.[0]?.uri) {
      await uploadPickedAsset(res.assets[0].uri, res.assets[0].mimeType || 'image/jpeg');
    }
  };

  const submitProduct = async () => {
    try {
      const { data } = await ShopkeeperAPI.post('/admin/products', {
        name,
        barcode: barcode || undefined,
        stockQty: Number(stockQty),
        stockUnit,
        purchaseCost: Number(cost),
        price: Number(price),
        mrp: Math.round(Number(price) * 1.1),
        image: uploadedImageUrl || undefined,
        images: uploadedImageUrl ? [uploadedImageUrl] : []
      });
      Alert.alert('Published', `${data.name} -> ${data.category} / ${data.subcategory}`);
      setName('');
      setBarcode('');
      setUploadedImageUrl('');
      loadAnalytics();
    } catch (err: any) {
      Alert.alert('Blocked / Error', err?.response?.data?.message || 'Unable to add');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ gap: 12, paddingBottom: 30 }}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>नया सामान जोड़ें (No-Code Product)</Text>
        <TextInput placeholder="Product Name (e.g. Kali Much Rice)" value={name} onChangeText={setName} style={styles.input} />
        <TextInput placeholder="Barcode (Optional)" value={barcode} onChangeText={setBarcode} style={styles.input} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput placeholder="Qty" keyboardType="numeric" value={stockQty} onChangeText={setStockQty} style={[styles.input, { flex: 1 }]} />
          <TextInput placeholder="Unit (kg/g/L/unit)" value={stockUnit} onChangeText={setStockUnit} style={[styles.input, { flex: 1 }]} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput placeholder="Cost ₹" keyboardType="numeric" value={cost} onChangeText={setCost} style={[styles.input, { flex: 1 }]} />
          <TextInput placeholder="Sell ₹" keyboardType="numeric" value={price} onChangeText={setPrice} style={[styles.input, { flex: 1 }]} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={pickPhoto} disabled={uploading} style={[styles.actionBtn, { flex: 1, backgroundColor: '#0f172a' }]}>
            <Text style={styles.btnText}>{uploading ? 'Compressing...' : 'Camera Photo'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={pickGallery} disabled={uploading} style={[styles.actionBtn, { flex: 1, backgroundColor: '#334155' }]}>
            <Text style={styles.btnText}>Gallery</Text>
          </TouchableOpacity>
        </View>
        {uploadedImageUrl ? <Text style={styles.sub}>Ready: {uploadedImageUrl}</Text> : null}
        <TouchableOpacity onPress={submitProduct} style={styles.actionBtn}>
          <Text style={styles.btnText}>Publish Product</Text>
        </TouchableOpacity>
      </View>

      {analytics && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Stock Health Summary</Text>
          <Text style={styles.sub}>Total Products: {analytics.totalProducts}</Text>
          <Text style={styles.sub}>Low Stock: {analytics.lowStockCount} | Out of Stock: {analytics.outOfStockCount}</Text>
          <Text style={styles.sub}>Valuation: ₹{((analytics.totalValuationPaise || 0) / 100).toFixed(0)}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#cbd5e1', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  sub: { fontSize: 13, fontWeight: '700', color: '#334155' },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 46 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 46, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' }
});
