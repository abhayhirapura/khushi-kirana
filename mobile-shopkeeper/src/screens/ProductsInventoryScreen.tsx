import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { calculateAutomatedSellingPrice } from '@khushi/shared';
import ShopkeeperAPI, { formatApiError } from '../services/api';
import BarcodeModal from '../components/BarcodeModal';

export default function ProductsInventoryScreen() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [stockQty, setStockQty] = useState('50');
  const [stockUnit, setStockUnit] = useState('kg');
  const [cost, setCost] = useState('75');
  const [price, setPrice] = useState('88');
  const [uploadedImageUrl, setUploadedImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [analytics, setAnalytics] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scannerMode, setScannerMode] = useState<'none' | 'form' | 'search'>('none');

  const loadData = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const [anaRes, prodRes] = await Promise.all([
        ShopkeeperAPI.get('/admin/inventory/analytics'),
        ShopkeeperAPI.get('/admin/products')
      ]);
      setAnalytics(anaRes.data);
      setProducts(Array.isArray(prodRes.data) ? prodRes.data : []);
    } catch (err: any) {
      setErrorMsg(formatApiError(err, 'Unable to load inventory'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const applyMargin = (pct: number) => {
    const costPaise = Math.round(Number(cost || 0) * 100);
    if (costPaise <= 0) return;
    const calc = calculateAutomatedSellingPrice({
      purchaseCostPaise: costPaise,
      mrpPaise: costPaise * 2,
      mode: 'markup_percent',
      value: pct,
      roundingRule: 'nearest_rupee'
    });
    setPrice(String(Math.round(calc.sellingPricePaise / 100)));
  };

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
      Alert.alert('Upload Failed', formatApiError(err, 'Could not upload photo'));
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

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setBarcode('');
    setStockQty('50');
    setStockUnit('kg');
    setCost('75');
    setPrice('88');
    setUploadedImageUrl('');
  };

  const submitProduct = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter product name.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        barcode: barcode.trim() || undefined,
        stockQty: Number(stockQty),
        stockUnit: stockUnit.trim() || 'unit',
        purchaseCost: Number(cost),
        price: Number(price),
        mrp: Math.round(Number(price) * 1.1),
        image: uploadedImageUrl || undefined,
        images: uploadedImageUrl ? [uploadedImageUrl] : undefined
      };
      if (editingId) {
        const { data } = await ShopkeeperAPI.put(`/admin/products/${editingId}`, payload);
        Alert.alert('Updated', `${data.name} updated live!`);
      } else {
        const { data } = await ShopkeeperAPI.post('/admin/products', payload);
        Alert.alert('Published', `${data.name} -> ${data.category} / ${data.subcategory}`);
      }
      resetForm();
      loadData(false);
    } catch (err: any) {
      Alert.alert('Blocked / Error', formatApiError(err, 'Unable to save product'));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: any) => {
    setEditingId(p._id);
    setName(p.name || '');
    setBarcode(p.barcode || '');
    setStockUnit(p.baseUnit || 'unit');
    setStockQty(String(p.baseInventoryQty ?? 0));
    setCost(String(Math.round((p.purchaseCostPaise || 0) / 100)));
    setPrice(String(Math.round((p.sellingPricePaise || 0) / 100)));
    setUploadedImageUrl(p.image || '');
  };

  const adjustQuickStock = async (p: any, delta: number) => {
    try {
      await ShopkeeperAPI.post('/admin/inventory/adjust', {
        productId: p._id,
        deltaBaseQty: delta,
        reason: 'Shopkeeper quick adjustment via mobile'
      });
      loadData(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Stock adjustment failed'));
    }
  };

  const filtered = products
    .filter((p) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        p.name?.toLowerCase().includes(q) ||
        String(p.barcode || '').toLowerCase() === q ||
        p.subcategory?.toLowerCase().includes(q)
      );
    })
    .slice(0, 20);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ gap: 12, paddingBottom: 30 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} colors={['#064e3b']} />}
    >
      <BarcodeModal
        visible={scannerMode !== 'none'}
        onClose={() => setScannerMode('none')}
        onScanned={(code) => {
          if (scannerMode === 'form') setBarcode(code);
          else setSearch(code);
        }}
      />

      {errorMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => loadData(false)} style={styles.retryBtn}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.sectionTitle}>
            {editingId ? 'सामान अपडेट करें (Edit Product)' : 'नया सामान जोड़ें (Add Product)'}
          </Text>
          {editingId && (
            <TouchableOpacity onPress={resetForm}>
              <Text style={{ color: '#dc2626', fontWeight: '800', fontSize: 12 }}>Cancel Edit</Text>
            </TouchableOpacity>
          )}
        </View>
        <TextInput placeholder="Product Name (e.g. Kali Much Rice)" value={name} onChangeText={setName} style={styles.input} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            placeholder="Barcode (Optional)"
            value={barcode}
            onChangeText={setBarcode}
            style={[styles.input, { flex: 1 }]}
          />
          <TouchableOpacity onPress={() => setScannerMode('form')} style={[styles.actionBtn, { paddingHorizontal: 14, backgroundColor: '#0f172a' }]}>
            <Text style={styles.btnText}>Scan</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput placeholder="Qty" keyboardType="numeric" value={stockQty} onChangeText={setStockQty} style={[styles.input, { flex: 1 }]} />
          <TextInput placeholder="Unit (kg/g/L/unit)" value={stockUnit} onChangeText={setStockUnit} style={[styles.input, { flex: 1 }]} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput placeholder="Cost ₹" keyboardType="numeric" value={cost} onChangeText={setCost} style={[styles.input, { flex: 1 }]} />
          <TextInput placeholder="Sell ₹" keyboardType="numeric" value={price} onChangeText={setPrice} style={[styles.input, { flex: 1 }]} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[10, 15, 20].map((m) => (
            <TouchableOpacity key={m} onPress={() => applyMargin(m)} style={styles.marginBtn}>
              <Text style={styles.marginText}>+{m}% Margin</Text>
            </TouchableOpacity>
          ))}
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
        <TouchableOpacity onPress={submitProduct} disabled={saving} style={styles.actionBtn}>
          <Text style={styles.btnText}>{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Product'}</Text>
        </TouchableOpacity>
      </View>

      {analytics && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Stock Health Summary</Text>
          <Text style={styles.sub}>Total Products: {analytics.totalProducts}</Text>
          <Text style={styles.sub}>
            Low Stock: {analytics.lowStockCount} | Out of Stock: {analytics.outOfStockCount}
          </Text>
          <Text style={styles.sub}>Valuation: ₹{((analytics.totalValuationPaise || 0) / 100).toFixed(0)}</Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>दुकान स्टॉक सूची ({products.length})</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            placeholder="Search name or barcode..."
            value={search}
            onChangeText={setSearch}
            style={[styles.input, { flex: 1 }]}
          />
          <TouchableOpacity onPress={() => setScannerMode('search')} style={[styles.actionBtn, { paddingHorizontal: 14, backgroundColor: '#0f172a' }]}>
            <Text style={styles.btnText}>Scan</Text>
          </TouchableOpacity>
        </View>
        {loading && products.length === 0 ? (
          <ActivityIndicator color="#15803d" />
        ) : (
          filtered.map((p) => (
            <View key={p._id} style={styles.itemCard}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', fontSize: 13 }}>{p.name}</Text>
                <Text style={styles.sub}>
                  Sell: ₹{((p.sellingPricePaise || 0) / 100).toFixed(0)} • Stock: {p.baseInventoryQty} {p.baseUnit}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity onPress={() => adjustQuickStock(p, 5)} style={styles.miniChip}>
                  <Text style={styles.miniChipText}>+5</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => startEdit(p)} style={styles.miniChip}>
                  <Text style={styles.miniChipText}>Edit</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#cbd5e1', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  sub: { fontSize: 12, fontWeight: '700', color: '#334155' },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 46 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 46, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' },
  marginBtn: { flex: 1, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#86efac', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  marginText: { fontWeight: '800', fontSize: 12, color: '#065f46' },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  miniChip: { borderWidth: 1, borderColor: '#15803d', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#ecfdf5' },
  miniChipText: { color: '#15803d', fontWeight: '900', fontSize: 12 },
  errBox: { backgroundColor: '#fef2f2', padding: 12, borderRadius: 10, gap: 8, borderWidth: 1, borderColor: '#fca5a5' },
  errText: { color: '#991b1b', fontWeight: '700' },
  retryBtn: { backgroundColor: '#dc2626', minHeight: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center' }
});
