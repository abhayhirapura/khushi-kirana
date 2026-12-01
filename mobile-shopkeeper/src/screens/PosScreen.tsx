import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert } from 'react-native';
import ShopkeeperAPI from '../services/api';

export default function PosScreen() {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [bill, setBill] = useState<any[]>([]);
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'khata'>('cash');
  const [customerPhone, setCustomerPhone] = useState('');

  useEffect(() => {
    ShopkeeperAPI.get('/admin/products').then(({ data }) => setProducts(data || [])).catch(() => {});
  }, []);

  const filtered = products
    .filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode === search)
    .slice(0, 10);

  const addLine = (p: any) => {
    const v = p.variants?.[0];
    setBill((prev) => [
      ...prev,
      {
        productId: p._id,
        name: p.name,
        variantId: v?._id,
        variantLabel: v?.label || 'Standard',
        unitPricePaise: v ? v.sellingPricePaise : p.sellingPricePaise,
        quantity: 1
      }
    ]);
  };

  const totalPaise = bill.reduce((s, b) => s + b.unitPricePaise * b.quantity, 0);

  const completeSale = async () => {
    try {
      const { data } = await ShopkeeperAPI.post('/pos/sales', {
        items: bill.map((b) => ({ productId: b.productId, variantId: b.variantId, quantity: b.quantity })),
        customerPhone: customerPhone || undefined,
        paymentMethod: payMethod,
        idempotencyKey: `mpos_${Date.now()}`
      });
      Alert.alert('POS Complete', `Bill ${data.orderNumber} recorded!`);
      setBill([]);
    } catch (err: any) {
      Alert.alert('POS Error', err?.response?.data?.message || 'Failed');
    }
  };

  return (
    <View style={styles.screen}>
      <TextInput placeholder="Search / Barcode" value={search} onChangeText={setSearch} style={styles.input} />
      <FlatList
        data={filtered}
        keyExtractor={(p) => p._id}
        style={{ maxHeight: 220 }}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => addLine(item)} style={styles.prodRow}>
            <Text style={styles.bold}>{item.name}</Text>
            <Text style={styles.price}>+ ₹{((item.sellingPricePaise || 0) / 100).toFixed(0)}</Text>
          </TouchableOpacity>
        )}
      />

      <View style={styles.billBox}>
        <Text style={styles.bold}>Current Bill ({bill.length} items) — ₹{(totalPaise / 100).toFixed(2)}</Text>
        <TextInput placeholder="Customer Mobile (Optional/Khata)" value={customerPhone} onChangeText={setCustomerPhone} style={styles.input} />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          {(['cash', 'upi', 'khata'] as const).map((m) => (
            <TouchableOpacity key={m} onPress={() => setPayMethod(m)} style={[styles.payChip, payMethod === m && styles.payChipActive]}>
              <Text style={[styles.payText, payMethod === m && { color: '#fff' }]}>{m.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={completeSale} disabled={!bill.length} style={styles.actionBtn}>
          <Text style={styles.btnText}>Complete Counter Bill</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 44, marginBottom: 8 },
  prodRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#fff', padding: 10, borderRadius: 10, marginBottom: 6, borderWidth: 1, borderColor: '#e2e8f0' },
  bold: { fontWeight: '800', fontSize: 14 },
  price: { fontWeight: '900', color: '#15803d' },
  billBox: { backgroundColor: '#fff', padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#15803d', marginTop: 10 },
  payChip: { flex: 1, minHeight: 40, borderRadius: 8, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center', alignItems: 'center' },
  payChipActive: { backgroundColor: '#15803d' },
  payText: { fontWeight: '800', fontSize: 12, color: '#15803d' },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' }
});
