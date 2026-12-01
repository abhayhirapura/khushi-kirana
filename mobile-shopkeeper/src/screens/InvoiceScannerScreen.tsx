import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import ShopkeeperAPI from '../services/api';

export default function InvoiceScannerScreen() {
  const [billText, setBillText] = useState('');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [scanningPhoto, setScanningPhoto] = useState(false);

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
      Alert.alert('Scanned', `Extracted ${data.items?.length || 0} line(s) via ${data.aiProviderUsed}`);
      setBillText('');
      load();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Scan failed');
    }
  };

  const scanBillPhoto = async (fromCamera: boolean) => {
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    setScanningPhoto(true);
    try {
      const form = new FormData();
      form.append('documentType', 'handwritten');
      form.append('file', {
        uri: res.assets[0].uri,
        name: 'bill.jpg',
        type: res.assets[0].mimeType || 'image/jpeg'
      } as any);
      const { data } = await ShopkeeperAPI.post('/admin/invoices/scan', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      Alert.alert('Bill Photo Scanned', `Extracted ${data.items?.length || 0} line(s)`);
      load();
    } catch (err: any) {
      Alert.alert('Scan Failed', err?.response?.data?.message || 'Unable to scan image');
    } finally {
      setScanningPhoto(false);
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
        <Text style={styles.title}>पर्ची स्कैन करें (Kachha Bill / Photo / Voice)</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={() => scanBillPhoto(true)} disabled={scanningPhoto} style={[styles.actionBtn, { flex: 1, backgroundColor: '#0f172a' }]}>
            <Text style={styles.btnText}>{scanningPhoto ? 'Scanning...' : 'Capture Bill Photo'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => scanBillPhoto(false)} disabled={scanningPhoto} style={[styles.actionBtn, { flex: 1, backgroundColor: '#334155' }]}>
            <Text style={styles.btnText}>Pick Bill Image</Text>
          </TouchableOpacity>
        </View>
        <TextInput
          multiline
          numberOfLines={4}
          placeholder="Or type/paste bill text: Kali Much Rice | 50 | kg | 75 | 3750"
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
          <Text style={styles.sub}>Status: {inv.status} • ₹{((inv.computedTotalPaise || 0) / 100).toFixed(0)} ({inv.aiProviderUsed})</Text>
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
