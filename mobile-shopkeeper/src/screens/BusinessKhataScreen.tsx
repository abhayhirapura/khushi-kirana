import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl
} from 'react-native';
import { BUSINESS_CONTACT, isStoreAddressConfigured } from '@khushi/shared';
import ShopkeeperAPI, { formatApiError } from '../services/api';

export default function BusinessKhataScreen({ onLogout }: { onLogout: () => void }) {
  const [stats, setStats] = useState<any>(null);
  const [readiness, setReadiness] = useState<any>(null);
  const [report, setReport] = useState<any>(null);
  const [closing, setClosing] = useState<any>(null);
  const [paySettings, setPaySettings] = useState<any>(null);
  const [khata, setKhata] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [custQuery, setCustQuery] = useState('');
  const [repayMap, setRepayMap] = useState<Record<string, string>>({});
  const [question, setQuestion] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [storeForm, setStoreForm] = useState({
    storeName: 'Khushi Kirana',
    storeNameHi: 'खुशी किराना',
    ownerName: '',
    ownerNameHi: '',
    phone: BUSINESS_CONTACT.phone,
    whatsappNumber: BUSINESS_CONTACT.whatsappNumber,
    customerSupportPhone: BUSINESS_CONTACT.customerSupportPhone,
    street: '',
    addressHi: '',
    villageOrTown: '',
    district: '',
    state: '',
    pincode: '',
    landmark: '',
    googleMapsUrl: '',
    openTime: '07:00',
    closeTime: '21:30',
    weeklyHoliday: '',
    gstin: '',
    pickupInstructions: ''
  });
  const [savingStore, setSavingStore] = useState(false);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const [statsRes, readyRes, khataRes, reportRes, custRes, closeRes, payRes] = await Promise.all([
        ShopkeeperAPI.get('/admin/stats'),
        ShopkeeperAPI.get('/admin/business-readiness'),
        ShopkeeperAPI.get('/admin/khata/accounts'),
        ShopkeeperAPI.get('/admin/accounting/report').catch(() => ({ data: null })),
        ShopkeeperAPI.get('/admin/customers').catch(() => ({ data: [] })),
        ShopkeeperAPI.get('/admin/accounting/daily-closing').catch(() => ({ data: null })),
        ShopkeeperAPI.get('/admin/payment-settings').catch(() => ({ data: null }))
      ]);
      const data = statsRes.data;
      setStats(data);
      setReadiness(readyRes.data);
      setKhata(Array.isArray(khataRes.data) ? khataRes.data : []);
      setReport(reportRes.data);
      setCustomers(Array.isArray(custRes.data) ? custRes.data : custRes.data?.customers || []);
      setClosing(closeRes.data);
      setPaySettings(payRes.data?.paymentSettings || null);
      const s = data?.storeSettings;
      if (s) {
        setStoreForm({
          storeName: s.storeName || 'Khushi Kirana',
          storeNameHi: s.storeNameHi || 'खुशी किराना',
          ownerName: s.ownerName || '',
          ownerNameHi: s.ownerNameHi || '',
          phone: s.phone || BUSINESS_CONTACT.phone,
          whatsappNumber: s.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
          customerSupportPhone: s.customerSupportPhone || s.phone || BUSINESS_CONTACT.customerSupportPhone,
          street: s.address?.street || '',
          addressHi: s.address?.addressHi || '',
          villageOrTown: s.address?.villageOrTown || s.address?.city || '',
          district: s.address?.district || '',
          state: s.address?.state || '',
          pincode: s.address?.pincode || '',
          landmark: s.address?.landmark || '',
          googleMapsUrl: s.address?.googleMapsUrl || '',
          openTime: s.openingHours?.openTime || '07:00',
          closeTime: s.openingHours?.closeTime || '21:30',
          weeklyHoliday: s.openingHours?.weeklyHoliday || '',
          gstin: s.gstin || '',
          pickupInstructions: s.pickupConfig?.instructions || ''
        });
      }
    } catch (err: any) {
      setErrorMsg(formatApiError(err, 'Unable to load business dashboard'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const searchCustomers = async (q: string) => {
    setCustQuery(q);
    try {
      const { data } = await ShopkeeperAPI.get('/admin/customers', { params: { search: q || undefined } });
      setCustomers(Array.isArray(data) ? data : data?.customers || []);
    } catch {}
  };

  const toggleBlockCustomer = async (cust: any) => {
    const nextBlocked = !cust.isBlocked;
    try {
      await ShopkeeperAPI.post(`/admin/customers/${cust._id}/block`, {
        blocked: nextBlocked,
        reason: nextBlocked ? 'Blocked by shopkeeper via mobile app' : ''
      });
      await searchCustomers(custQuery);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to update customer access'));
    }
  };

  const recordRepayment = async (customerId: string) => {
    const rupees = Number(repayMap[customerId] || 0);
    if (!rupees || rupees <= 0) {
      Alert.alert('Enter Amount', 'Enter repayment amount in ₹.');
      return;
    }
    try {
      await ShopkeeperAPI.post(`/admin/khata/${customerId}/repay`, {
        amountPaise: Math.round(rupees * 100),
        method: 'repayment_cash',
        note: 'Shopkeeper mobile repayment'
      });
      setRepayMap((prev) => ({ ...prev, [customerId]: '' }));
      Alert.alert('Updated', `Recorded ₹${rupees} khata payment.`);
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to record repayment'));
    }
  };

  const saveStoreSettings = async () => {
    setSavingStore(true);
    try {
      await ShopkeeperAPI.put('/admin/settings', {
        storeName: storeForm.storeName,
        storeNameHi: storeForm.storeNameHi,
        ownerName: storeForm.ownerName,
        ownerNameHi: storeForm.ownerNameHi,
        phone: storeForm.phone,
        whatsappNumber: storeForm.whatsappNumber,
        customerSupportPhone: storeForm.customerSupportPhone,
        gstin: storeForm.gstin,
        address: {
          street: storeForm.street,
          addressHi: storeForm.addressHi,
          villageOrTown: storeForm.villageOrTown,
          city: storeForm.villageOrTown || storeForm.district,
          district: storeForm.district,
          state: storeForm.state,
          pincode: storeForm.pincode,
          landmark: storeForm.landmark,
          googleMapsUrl: storeForm.googleMapsUrl
        },
        openingHours: {
          openTime: storeForm.openTime,
          closeTime: storeForm.closeTime,
          weeklyHoliday: storeForm.weeklyHoliday
        },
        pickupConfig: {
          ...(stats?.storeSettings?.pickupConfig || {}),
          instructions: storeForm.pickupInstructions
        }
      });
      Alert.alert('Saved', 'Store contact & address synced live to customer website & mobile app.');
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to save store settings'));
    } finally {
      setSavingStore(false);
    }
  };

  const toggleDelivery = async (val: boolean) => {
    try {
      await ShopkeeperAPI.put('/admin/delivery-toggle', { enabled: val });
      load(false);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to update delivery toggle'));
    }
  };

  const askAi = async () => {
    if (!question.trim()) return;
    try {
      const { data } = await ShopkeeperAPI.post('/admin/ai-assistant', { question });
      setAiReply(data.answer);
    } catch (err: any) {
      Alert.alert('AI Error', formatApiError(err, 'Unable to query Business AI'));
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

      {loading && !stats ? <ActivityIndicator color="#064e3b" /> : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>आज की बिक्री (Today's Business)</Text>
        <Text style={styles.bold}>Today Sales: ₹{((stats?.cards?.todaySalesPaise || 0) / 100).toFixed(0)}</Text>
        <Text style={styles.sub}>Pending Pickups: {stats?.cards?.pendingPickupCount || 0}</Text>
        <Text style={styles.sub}>Khata Outstanding: ₹{((stats?.cards?.totalKhataOutstandingPaise || 0) / 100).toFixed(0)}</Text>
        {closing?.breakdown ? (
          <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#e2e8f0', gap: 2 }}>
            <Text style={[styles.sub, { color: '#047857', fontWeight: '700' }]}>
              Confirmed UPI: ₹{((((closing.breakdown.directUpiPaidPaise || 0) + (closing.breakdown.counterUpiPaise || 0))) / 100).toFixed(0)}
              {' • '}Pending UPI: ₹{((closing.breakdown.directUpiPendingPaise || 0) / 100).toFixed(0)}
            </Text>
            <Text style={styles.sub}>
              Cash Sales: ₹{((closing.breakdown.cashPaise || 0) / 100).toFixed(0)} • Expected Drawer: ₹{((closing.breakdown.expectedDrawerCashPaise || 0) / 100).toFixed(0)}
            </Text>
          </View>
        ) : null}
      </View>

      {report ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>लाभ-हानि रिपोर्ट (Business P&amp;L Report)</Text>
          <Text style={styles.sub}>
            Gross Revenue: ₹{(((report.revenue?.grossRevenuePaise ?? report.totalSalesPaise) || 0) / 100).toFixed(0)} • Expenses: ₹
            {(((report.profitability?.totalExpensesPaise ?? report.totalExpensesPaise) || 0) / 100).toFixed(0)}
          </Text>
          <Text style={styles.bold}>
            Net Profit: ₹{(((report.profitability?.netProfitEstimatePaise ?? report.netProfitPaise) ?? 0) / 100).toFixed(0)}
          </Text>
        </View>
      ) : null}

      {readiness ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Business Setup Readiness: {readiness.readinessScore}%</Text>
          <Text style={styles.sub}>
            Configured: {readiness.completedCount}/{readiness.totalCount} • Mode: {readiness.inventoryMode}
          </Text>
        </View>
      ) : null}

      {closing?.breakdown ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>आज का हिसाब मिलान (Daily Closing Summary)</Text>
          <Text style={styles.sub}>
            Cash Sales: ₹{((closing.breakdown.cashPaise || 0) / 100).toFixed(0)} • Verified UPI: ₹
            {(((closing.breakdown.directUpiPaidPaise || 0) + (closing.breakdown.counterUpiPaise || 0)) / 100).toFixed(0)}
          </Text>
          <Text style={styles.sub}>
            Pending Direct UPI: ₹{((closing.breakdown.directUpiPendingPaise || 0) / 100).toFixed(0)} • Expected Drawer Cash: ₹
            {((closing.breakdown.expectedDrawerCashPaise || 0) / 100).toFixed(0)}
          </Text>
        </View>
      ) : null}

      {paySettings ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Owner Payment Settings</Text>
          <Text style={styles.sub}>
            Direct Merchant UPI: {paySettings.directUpiEnabled ? `ON (${paySettings.merchantUpiId})` : 'Not Enabled'}
          </Text>
          <Text style={styles.sub}>
            Razorpay Online: {paySettings.razorpayEnabled ? 'ON' : 'OFF'}
          </Text>
        </View>
      ) : null}

      <View style={[styles.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <View>
          <Text style={styles.bold}>होम डिलीवरी (Home Delivery)</Text>
          <Text style={styles.sub}>{stats?.deliveryEnabled ? 'ON' : 'OFF (Store Pickup Only)'}</Text>
        </View>
        <Switch value={Boolean(stats?.deliveryEnabled)} onValueChange={toggleDelivery} />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>AI Business Assistant</Text>
        <TextInput placeholder="e.g. Aaj kitni sale hui?" value={question} onChangeText={setQuestion} style={styles.input} />
        <TouchableOpacity onPress={askAi} style={styles.actionBtn}>
          <Text style={styles.btnText}>Ask Business AI</Text>
        </TouchableOpacity>
        {aiReply ? <Text style={styles.aiReply}>{aiReply}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>ग्राहकों का उधार खाता ({khata.length})</Text>
        {khata.slice(0, 8).map((c) => (
          <View key={c._id} style={{ gap: 6, paddingVertical: 6, borderBottomWidth: 1, borderColor: '#f1f5f9' }}>
            <View style={styles.khataRow}>
              <Text style={styles.sub}>
                {c.name} ({c.phone})
              </Text>
              <Text style={styles.bold}>₹{((c.khataBalancePaise || 0) / 100).toFixed(0)}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TextInput
                placeholder="Received ₹"
                keyboardType="numeric"
                value={repayMap[c._id] || ''}
                onChangeText={(v) => setRepayMap((prev) => ({ ...prev, [c._id]: v }))}
                style={[styles.input, { flex: 1, minHeight: 38 }]}
              />
              <TouchableOpacity onPress={() => recordRepayment(c._id)} style={[styles.actionBtn, { paddingHorizontal: 12, minHeight: 38 }]}>
                <Text style={[styles.btnText, { fontSize: 12 }]}>Jama</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>ग्राहक सूची (Customer CRM • {customers.length})</Text>
        <TextInput placeholder="Search customer name or phone..." value={custQuery} onChangeText={searchCustomers} style={styles.input} />
        {customers.slice(0, 6).map((c) => (
          <View key={c._id} style={[styles.khataRow, { alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingVertical: 6 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sub}>
                {c.name || 'Customer'} ({c.phone || c.email || 'No contact'})
              </Text>
              <Text style={{ fontSize: 10, fontWeight: '700', color: '#475569' }}>
                {c.customerCode || 'REG'} • {c.isEmailVerified ? 'Email✓' : 'Email✗'} • {c.isPhoneVerified ? 'Mobile✓' : 'Mobile✗'}
                {c.isBlocked ? ' • BLOCKED' : ''}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => toggleBlockCustomer(c)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
                backgroundColor: c.isBlocked ? '#dcfce7' : '#fee2e2'
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: c.isBlocked ? '#15803d' : '#b91c1c' }}>
                {c.isBlocked ? 'Unblock' : 'Block'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>दुकान की सेटिंग्स (Store Settings)</Text>
        {!isStoreAddressConfigured(storeForm) && (
          <Text style={{ color: '#b45309', fontWeight: '800', fontSize: 12 }}>
            Please fill shop address, district, state &amp; PIN so customers see accurate pickup directions.
          </Text>
        )}
        <TextInput placeholder="Shop Name" value={storeForm.storeName} onChangeText={(v) => setStoreForm({ ...storeForm, storeName: v })} style={styles.input} />
        <TextInput placeholder="Shop Name (Hindi)" value={storeForm.storeNameHi} onChangeText={(v) => setStoreForm({ ...storeForm, storeNameHi: v })} style={styles.input} />
        <TextInput placeholder="Owner Name" value={storeForm.ownerName} onChangeText={(v) => setStoreForm({ ...storeForm, ownerName: v })} style={styles.input} />
        <TextInput placeholder="Owner Name (Hindi)" value={storeForm.ownerNameHi} onChangeText={(v) => setStoreForm({ ...storeForm, ownerNameHi: v })} style={styles.input} />
        <TextInput placeholder="Contact Phone (+91 ...)" keyboardType="phone-pad" value={storeForm.phone} onChangeText={(v) => setStoreForm({ ...storeForm, phone: v })} style={styles.input} />
        <TextInput placeholder="WhatsApp Number (+91 ...)" keyboardType="phone-pad" value={storeForm.whatsappNumber} onChangeText={(v) => setStoreForm({ ...storeForm, whatsappNumber: v })} style={styles.input} />
        <TextInput placeholder="Support Phone" keyboardType="phone-pad" value={storeForm.customerSupportPhone} onChangeText={(v) => setStoreForm({ ...storeForm, customerSupportPhone: v })} style={styles.input} />
        <TextInput placeholder="Complete Shop Address (English)" value={storeForm.street} onChangeText={(v) => setStoreForm({ ...storeForm, street: v })} style={styles.input} />
        <TextInput placeholder="Complete Shop Address (Hindi)" value={storeForm.addressHi} onChangeText={(v) => setStoreForm({ ...storeForm, addressHi: v })} style={styles.input} />
        <TextInput placeholder="Village / Town" value={storeForm.villageOrTown} onChangeText={(v) => setStoreForm({ ...storeForm, villageOrTown: v })} style={styles.input} />
        <TextInput placeholder="District" value={storeForm.district} onChangeText={(v) => setStoreForm({ ...storeForm, district: v })} style={styles.input} />
        <TextInput placeholder="State" value={storeForm.state} onChangeText={(v) => setStoreForm({ ...storeForm, state: v })} style={styles.input} />
        <TextInput placeholder="PIN Code" keyboardType="number-pad" maxLength={6} value={storeForm.pincode} onChangeText={(v) => setStoreForm({ ...storeForm, pincode: v })} style={styles.input} />
        <TextInput placeholder="Nearby Landmark" value={storeForm.landmark} onChangeText={(v) => setStoreForm({ ...storeForm, landmark: v })} style={styles.input} />
        <TextInput placeholder="Google Maps URL" value={storeForm.googleMapsUrl} onChangeText={(v) => setStoreForm({ ...storeForm, googleMapsUrl: v })} style={styles.input} />
        <TextInput placeholder="Opening Time (07:00)" value={storeForm.openTime} onChangeText={(v) => setStoreForm({ ...storeForm, openTime: v })} style={styles.input} />
        <TextInput placeholder="Closing Time (21:30)" value={storeForm.closeTime} onChangeText={(v) => setStoreForm({ ...storeForm, closeTime: v })} style={styles.input} />
        <TextInput placeholder="Weekly Holiday" value={storeForm.weeklyHoliday} onChangeText={(v) => setStoreForm({ ...storeForm, weeklyHoliday: v })} style={styles.input} />
        <TextInput placeholder="GSTIN (Optional)" value={storeForm.gstin} onChangeText={(v) => setStoreForm({ ...storeForm, gstin: v })} style={styles.input} />
        <TextInput placeholder="Pickup Instructions" value={storeForm.pickupInstructions} onChangeText={(v) => setStoreForm({ ...storeForm, pickupInstructions: v })} style={styles.input} />
        <TouchableOpacity onPress={saveStoreSettings} disabled={savingStore} style={styles.actionBtn}>
          <Text style={styles.btnText}>{savingStore ? 'Saving...' : 'Save & Sync Live'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => Alert.alert('Logout', 'Sign out?', [{ text: 'Cancel' }, { text: 'Logout', onPress: onLogout }])}
        style={[styles.actionBtn, { backgroundColor: '#dc2626' }]}
      >
        <Text style={styles.btnText}>Logout Private Portal</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc', padding: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#cbd5e1', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  bold: { fontSize: 15, fontWeight: '900' },
  sub: { fontSize: 13, color: '#475569', fontWeight: '600' },
  input: { borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 44 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 46, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' },
  aiReply: { backgroundColor: '#ecfdf5', padding: 10, borderRadius: 8, fontWeight: '700', color: '#065f46' },
  khataRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  errBox: { backgroundColor: '#fef2f2', padding: 12, borderRadius: 10, gap: 8, borderWidth: 1, borderColor: '#fca5a5' },
  errText: { color: '#991b1b', fontWeight: '700' },
  retryBtn: { backgroundColor: '#dc2626', minHeight: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center' }
});
