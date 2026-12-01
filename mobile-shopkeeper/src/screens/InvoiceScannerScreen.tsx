import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import ShopkeeperAPI from '../services/api';

export default function InvoiceScannerScreen() {
  const [billText, setBillText] = useState('');
  const [invoices, setInvoices] = useState<any[]>([]);

  const load = () => {
    ShopkeeperAPI.get('/admin/invoices').then(({ data }) => setInvoices(data || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const scanBill = async () => {
    try {
      const { data } = await ShopkeeperAPI.post('/admin/invoices/scan', {
        documentType: 'kachha_bill',
        rawText: billText
      });
      Alert.alert('Scanned', `Extracted ${data.items?.length || 0} line(s)`);
      setBillText('');
      load();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Scan failed');
    }
  };

  const applyInv = async (id: string) => {
    try {
      await ShopkeeperAPI.post(`/admin/invoices/${id}/apply`, { createMissingProducts: true, applyPricing: true });
      Alert.alert('Applied', 'Stock & prices updated!');
      load();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Apply failed');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ gap: 12, paddingBottom: 30 }}>
      <View style={styles.card}>
        <Text style={styles.title}>पर्ची स्कैन करें (Kachha Bill / Voice)</Text>
        <TextInput
          multiline
          numberOfLines={4}
          placeholder="e.g. Kali Much Rice | 50 | kg | 75 | 3750"
          value={billText}
          onChangeText={setBillText}
          style={styles.input}
        />
        <TouchableOpacity onPress={scanBill} style={styles.actionBtn}>
          <Text style={styles.btnText}>Scan & Validate Bill</Text>
        </TouchableOpacity>
      </View>

      {invoices.slice(0, 10).map((inv) => (
        <View key={inv._id} style={styles.card}>
          <Text style={styles.bold}>{inv.supplierNameRaw} • {inv.invoiceNumber}</Text>
          <Text style={styles.sub}>Status: {inv.status} • ₹{((inv.computedTotalPaise || 0) / 100).toFixed(0)}</Text>
          {inv.status === 'pending_review' && !inv.duplicateOf && (
            <TouchableOpacity onPress={() => applyInv(inv._id)} style={styles.actionBtn}>
              <Text style={styles.btnText}>Approve & Update Stock</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#cbd5e1', gap: 8 },
  title: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  bold: { fontWeight: '900', fontSize: 14 },
  sub: { fontSize: 12, color: '#475569', fontWeight: '700' },
  input: { borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, minHeight: 90 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' }
});
