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
import ShopkeeperAPI, { formatApiError } from '../services/api';

export default function InvoiceScannerScreen() {
  const [billText, setBillText] = useState('');
  const [docType, setDocType] = useState<'kachha_bill' | 'gst_invoice' | 'handwritten'>('kachha_bill');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [scanningPhoto, setScanningPhoto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const { data } = await ShopkeeperAPI.get('/admin/invoices');
      setInvoices(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(formatApiError(err, 'Unable to load supplier bills'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const scanBill = async () => {
    if (!billText.trim()) {
      Alert.alert('Bill Text Required', 'Please paste or type supplier bill lines.');
      return;
    }
    setScanningPhoto(true);
    try {
      const { data } = await ShopkeeperAPI.post('/admin/invoices/scan', {
        documentType: docType,
        rawText: billText
      });
      Alert.alert('Scanned', `Extracted ${data.items?.length || 0} line(s) via ${data.aiProviderUsed}`);
      setBillText('');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Scan failed'));
    } finally {
      setScanningPhoto(false);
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
      form.append('documentType', docType);
      form.append('file', {
        uri: res.assets[0].uri,
        name: 'bill.jpg',
        type: res.assets[0].mimeType || 'image/jpeg'
      } as any);
      const { data } = await ShopkeeperAPI.post('/admin/invoices/scan', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      Alert.alert('Bill Photo Scanned', `Extracted ${data.items?.length || 0} line(s)`);
      load(false);
    } catch (err: any) {
      Alert.alert('Scan Failed', formatApiError(err, 'Unable to scan image'));
    } finally {
      setScanningPhoto(false);
    }
  };

  const applyInv = async (id: string) => {
    try {
      await ShopkeeperAPI.post(`/admin/invoices/${id}/apply`, { createMissingProducts: true, applyPricing: true });
      Alert.alert('Applied', 'Stock & prices updated!');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Apply failed'));
    }
  };

  const rollbackInv = async (id: string) => {
    try {
      await ShopkeeperAPI.post(`/admin/invoices/${id}/rollback`);
      Alert.alert('Rolled Back', 'Invoice stock update reversed.');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Rollback failed'));
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ gap: 12, paddingBottom: 30 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#064e3b']} />}
    >
      {errorMsg ? (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => load(false)} style={styles.retryBtn}>
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>पर्ची स्कैन करें (Kachha / Pakka Bill OCR)</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(
            [
              ['kachha_bill', 'Kachha Bill'],
              ['gst_invoice', 'Pakka GST'],
              ['handwritten', 'Handwritten']
            ] as const
          ).map(([val, lbl]) => (
            <TouchableOpacity
              key={val}
              onPress={() => setDocType(val)}
              style={[styles.typeChip, docType === val && styles.typeChipActive]}
            >
              <Text style={[styles.typeText, docType === val && { color: '#fff' }]}>{lbl}</Text>
            </TouchableOpacity>
          ))}
        </View>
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
        <TouchableOpacity onPress={scanBill} disabled={scanningPhoto} style={styles.actionBtn}>
          <Text style={styles.btnText}>Scan & Validate Bill</Text>
        </TouchableOpacity>
      </View>

      {loading && invoices.length === 0 ? <ActivityIndicator color="#15803d" /> : null}

      {invoices.slice(0, 12).map((inv) => (
        <View key={inv._id} style={styles.card}>
          <Text style={styles.bold}>
            {inv.supplierNameRaw} • {inv.invoiceNumber}
          </Text>
          <Text style={styles.sub}>
            Type: {inv.documentType} • Status: {inv.status} • ₹{((inv.computedTotalPaise || 0) / 100).toFixed(0)} ({inv.aiProviderUsed})
          </Text>
          {inv.status === 'pending_review' && !inv.duplicateOf && (
            <TouchableOpacity onPress={() => applyInv(inv._id)} style={styles.actionBtn}>
              <Text style={styles.btnText}>Approve & Update Stock</Text>
            </TouchableOpacity>
          )}
          {['applied', 'approved_applied'].includes(inv.status) && (
            <TouchableOpacity onPress={() => rollbackInv(inv._id)} style={[styles.actionBtn, { backgroundColor: '#b45309' }]}>
              <Text style={styles.btnText}>Rollback Applied Bill</Text>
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
  typeChip: { flex: 1, borderWidth: 1.5, borderColor: '#15803d', borderRadius: 8, minHeight: 36, justifyContent: 'center', alignItems: 'center' },
  typeChipActive: { backgroundColor: '#15803d' },
  typeText: { fontSize: 11, fontWeight: '800', color: '#15803d' },
  input: { borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, minHeight: 90 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' },
  errBox: { backgroundColor: '#fef2f2', padding: 12, borderRadius: 10, gap: 8, borderWidth: 1, borderColor: '#fca5a5' },
  errText: { color: '#991b1b', fontWeight: '700' },
  retryBtn: { backgroundColor: '#dc2626', minHeight: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center' }
});
