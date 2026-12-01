import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator
} from 'react-native';
import ShopkeeperAPI, { formatApiError } from '../services/api';
import BarcodeModal from '../components/BarcodeModal';

export default function PosScreen() {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [bill, setBill] = useState<any[]>([]);
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'khata'>('cash');
  const [customerPhone, setCustomerPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data } = await ShopkeeperAPI.get('/admin/products');
      setProducts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(formatApiError(err, 'Unable to load catalog for POS'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const filtered = products
    .filter((p) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return p.name?.toLowerCase().includes(q) || String(p.barcode || '').toLowerCase() === q;
    })
    .slice(0, 12);

  const addLine = (p: any) => {
    const v = p.variants?.[0];
    const vId = String(v?._id || 'default');
    const unitPricePaise = v ? v.sellingPricePaise : p.sellingPricePaise;
    setBill((prev) => {
      const idx = prev.findIndex((b) => b.productId === p._id && String(b.variantId || 'default') === vId);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: p._id,
          name: p.name,
          variantId: v?._id,
          variantLabel: v?.label || 'Standard',
          unitPricePaise,
          quantity: 1
        }
      ];
    });
  };

  const updateBillQty = (idx: number, nextQty: number) => {
    setBill((prev) => (nextQty <= 0 ? prev.filter((_, i) => i !== idx) : prev.map((b, i) => (i === idx ? { ...b, quantity: nextQty } : b))));
  };

  const totalPaise = bill.reduce((s, b) => s + b.unitPricePaise * b.quantity, 0);

  const completeSale = async () => {
    if (!bill.length) return;
    if (payMethod === 'khata' && !customerPhone.trim()) {
      Alert.alert('Khata Requires Mobile', 'Please enter customer 10-digit mobile number for Digital Khata.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await ShopkeeperAPI.post('/pos/sales', {
        items: bill.map((b) => ({ productId: b.productId, variantId: b.variantId, quantity: b.quantity })),
        customerPhone: customerPhone.trim() || undefined,
        paymentMethod: payMethod,
        idempotencyKey: `mpos_${Date.now()}`
      });
      Alert.alert('POS Complete', `Bill ${data.orderNumber} recorded! Total ₹${(totalPaise / 100).toFixed(2)}`);
      setBill([]);
      loadProducts();
    } catch (err: any) {
      Alert.alert('POS Error', formatApiError(err, 'Failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <BarcodeModal
        visible={scanOpen}
        onClose={() => setScanOpen(false)}
        onScanned={(code) => {
          const match = products.find((p) => String(p.barcode || '') === code);
          if (match) {
            addLine(match);
          } else {
            setSearch(code);
          }
        }}
      />

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <TextInput
          placeholder="Search item / Barcode"
          value={search}
          onChangeText={setSearch}
          style={[styles.input, { flex: 1, marginBottom: 0 }]}
        />
        <TouchableOpacity onPress={() => setScanOpen(true)} style={[styles.scanBtn]}>
          <Text style={styles.btnText}>Scan</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{errorMsg}</Text>
          <TouchableOpacity onPress={loadProducts} style={styles.retryBtn}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {loading && products.length === 0 ? (
        <ActivityIndicator color="#15803d" style={{ marginVertical: 16 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(p) => p._id}
          style={{ maxHeight: 190 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => addLine(item)} style={styles.prodRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.bold}>{item.name}</Text>
                <Text style={{ fontSize: 11, color: '#64748b' }}>
                  Stock: {item.baseInventoryQty} {item.baseUnit}
                </Text>
              </View>
              <Text style={styles.price}>+ ₹{((item.variants?.[0]?.sellingPricePaise ?? item.sellingPricePaise ?? 0) / 100).toFixed(0)}</Text>
            </TouchableOpacity>
          )}
        />
      )}

      <View style={styles.billBox}>
        <Text style={styles.bold}>
          Current Bill ({bill.reduce((s, b) => s + b.quantity, 0)} items) — ₹{(totalPaise / 100).toFixed(2)}
        </Text>
        <FlatList
          data={bill}
          keyExtractor={(_, idx) => String(idx)}
          style={{ maxHeight: 120, marginVertical: 6 }}
          renderItem={({ item, index }) => (
            <View style={styles.billLine}>
              <Text style={{ flex: 1, fontSize: 12, fontWeight: '700' }}>
                {item.name} ({item.variantLabel})
              </Text>
              <View style={styles.stepper}>
                <TouchableOpacity onPress={() => updateBillQty(index, item.quantity - 1)} style={styles.stepBtn}>
                  <Text style={styles.stepTxt}>-</Text>
                </TouchableOpacity>
                <Text style={styles.stepQty}>{item.quantity}</Text>
                <TouchableOpacity onPress={() => updateBillQty(index, item.quantity + 1)} style={styles.stepBtn}>
                  <Text style={styles.stepTxt}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
        <TextInput
          placeholder="Customer Mobile (Optional / Required for Khata)"
          keyboardType="phone-pad"
          value={customerPhone}
          onChangeText={setCustomerPhone}
          style={styles.input}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          {(['cash', 'upi', 'khata'] as const).map((m) => (
            <TouchableOpacity key={m} onPress={() => setPayMethod(m)} style={[styles.payChip, payMethod === m && styles.payChipActive]}>
              <Text style={[styles.payText, payMethod === m && { color: '#fff' }]}>{m.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={completeSale} disabled={!bill.length || submitting} style={[styles.actionBtn, (!bill.length || submitting) && { opacity: 0.55 }]}>
          <Text style={styles.btnText}>{submitting ? 'Saving Bill...' : 'Complete Counter Bill'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 44, marginBottom: 8 },
  scanBtn: { backgroundColor: '#0f172a', borderRadius: 10, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  prodRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 10, borderRadius: 10, marginBottom: 6, borderWidth: 1, borderColor: '#e2e8f0' },
  bold: { fontWeight: '800', fontSize: 14 },
  price: { fontWeight: '900', color: '#15803d' },
  billBox: { backgroundColor: '#fff', padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#15803d', marginTop: 8 },
  billLine: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, borderBottomWidth: 1, borderColor: '#f1f5f9', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#15803d', borderRadius: 8 },
  stepBtn: { width: 28, height: 30, justifyContent: 'center', alignItems: 'center' },
  stepTxt: { color: '#fff', fontWeight: '900', fontSize: 15 },
  stepQty: { color: '#fff', fontWeight: '900', paddingHorizontal: 6, fontSize: 12 },
  payChip: { flex: 1, minHeight: 40, borderRadius: 8, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center', alignItems: 'center' },
  payChipActive: { backgroundColor: '#15803d' },
  payText: { fontWeight: '800', fontSize: 12, color: '#15803d' },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' },
  errBox: { backgroundColor: '#fef2f2', padding: 10, borderRadius: 10, marginBottom: 8, gap: 6, borderWidth: 1, borderColor: '#fca5a5' },
  errText: { color: '#991b1b', fontWeight: '700', fontSize: 12 },
  retryBtn: { backgroundColor: '#dc2626', minHeight: 34, borderRadius: 8, justifyContent: 'center', alignItems: 'center' }
});
