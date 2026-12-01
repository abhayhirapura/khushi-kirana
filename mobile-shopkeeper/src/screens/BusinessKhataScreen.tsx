import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Switch, ScrollView, StyleSheet, Alert } from 'react-native';
import { BUSINESS_CONTACT, isStoreAddressConfigured } from '@khushi/shared';
import ShopkeeperAPI from '../services/api';

export default function BusinessKhataScreen({ onLogout }: { onLogout: () => void }) {
  const [stats, setStats] = useState<any>(null);
  const [readiness, setReadiness] = useState<any>(null);
  const [khata, setKhata] = useState<any[]>([]);
  const [question, setQuestion] = useState('');
  const [aiReply, setAiReply] = useState('');

  const [storeForm, setStoreForm] = useState({
    storeName: 'Khushi Kirana',
    ownerName: '',
    phone: BUSINESS_CONTACT.phone,
    whatsappNumber: BUSINESS_CONTACT.whatsappNumber,
    customerSupportPhone: BUSINESS_CONTACT.customerSupportPhone,
    street: '',
    villageOrTown: '',
    district: '',
    state: '',
    pincode: '',
    landmark: '',
    googleMapsUrl: '',
    openTime: '07:00',
    closeTime: '21:30',
    weeklyHoliday: '',
    pickupInstructions: ''
  });
  const [savingStore, setSavingStore] = useState(false);

  const load = () => {
    ShopkeeperAPI.get('/admin/stats').then(({ data }) => {
      setStats(data);
      const s = data?.storeSettings;
      if (s) {
        setStoreForm({
          storeName: s.storeName || 'Khushi Kirana',
          ownerName: s.ownerName || '',
          phone: s.phone || BUSINESS_CONTACT.phone,
          whatsappNumber: s.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
          customerSupportPhone: s.customerSupportPhone || s.phone || BUSINESS_CONTACT.customerSupportPhone,
          street: s.address?.street || '',
          villageOrTown: s.address?.villageOrTown || s.address?.city || '',
          district: s.address?.district || '',
          state: s.address?.state || '',
          pincode: s.address?.pincode || '',
          landmark: s.address?.landmark || '',
          googleMapsUrl: s.address?.googleMapsUrl || '',
          openTime: s.openingHours?.openTime || '07:00',
          closeTime: s.openingHours?.closeTime || '21:30',
          weeklyHoliday: s.openingHours?.weeklyHoliday || '',
          pickupInstructions: s.pickupConfig?.instructions || ''
        });
      }
    }).catch(() => {});
    ShopkeeperAPI.get('/admin/business-readiness').then(({ data }) => setReadiness(data)).catch(() => {});
    ShopkeeperAPI.get('/admin/khata/accounts').then(({ data }) => setKhata(data || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const saveStoreSettings = async () => {
    setSavingStore(true);
    try {
      await ShopkeeperAPI.put('/admin/settings', {
        storeName: storeForm.storeName,
        ownerName: storeForm.ownerName,
        phone: storeForm.phone,
        whatsappNumber: storeForm.whatsappNumber,
        customerSupportPhone: storeForm.customerSupportPhone,
        address: {
          street: storeForm.street,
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
      load();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Unable to save store settings');
    } finally {
      setSavingStore(false);
    }
  };

  const toggleDelivery = async (val: boolean) => {
    await ShopkeeperAPI.put('/admin/delivery-toggle', { enabled: val });
    load();
  };

  const askAi = async () => {
    if (!question.trim()) return;
    const { data } = await ShopkeeperAPI.post('/admin/ai-assistant', { question });
    setAiReply(data.answer);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ gap: 12, paddingBottom: 30 }}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>आज की बिक्री (Today's Business)</Text>
        <Text style={styles.bold}>Today Sales: ₹{((stats?.cards?.todaySalesPaise || 0) / 100).toFixed(0)}</Text>
        <Text style={styles.sub}>Pending Pickups: {stats?.cards?.pendingPickupCount || 0}</Text>
        <Text style={styles.sub}>Khata Outstanding: ₹{((stats?.cards?.totalKhataOutstandingPaise || 0) / 100).toFixed(0)}</Text>
      </View>

      {readiness ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Business Setup Readiness: {readiness.readinessScore}%</Text>
          <Text style={styles.sub}>
            Configured: {readiness.completedCount}/{readiness.totalCount} • Mode: {readiness.inventoryMode}
          </Text>
          {(readiness.checklist || []).filter((c: any) => !c.configured).slice(0, 4).map((c: any) => (
            <Text key={c.key} style={{ fontSize: 12, color: '#b45309', fontWeight: '700' }}>
              • Missing: {c.label}
            </Text>
          ))}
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
        <Text style={styles.sectionTitle}>ग्राहकों का हिसाब ({khata.length})</Text>
        {khata.slice(0, 8).map((c) => (
          <View key={c._id} style={styles.khataRow}>
            <Text style={styles.sub}>{c.name} ({c.phone})</Text>
            <Text style={styles.bold}>₹{((c.khataBalancePaise || 0) / 100).toFixed(0)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>दुकान की सेटिंग्स (Store Settings)</Text>
        {!isStoreAddressConfigured(storeForm) && (
          <Text style={{ color: '#b45309', fontWeight: '800', fontSize: 12 }}>
            Please fill shop address, district, state, PIN & Google Maps link so customers see accurate pickup directions.
          </Text>
        )}
        <TextInput placeholder="Shop Name" value={storeForm.storeName} onChangeText={(v) => setStoreForm({ ...storeForm, storeName: v })} style={styles.input} />
        <TextInput placeholder="Owner Name" value={storeForm.ownerName} onChangeText={(v) => setStoreForm({ ...storeForm, ownerName: v })} style={styles.input} />
        <TextInput placeholder="Contact Phone (+91 ...)" keyboardType="phone-pad" value={storeForm.phone} onChangeText={(v) => setStoreForm({ ...storeForm, phone: v })} style={styles.input} />
        <TextInput placeholder="WhatsApp Number (+91 ...)" keyboardType="phone-pad" value={storeForm.whatsappNumber} onChangeText={(v) => setStoreForm({ ...storeForm, whatsappNumber: v })} style={styles.input} />
        <TextInput placeholder="Support Phone" keyboardType="phone-pad" value={storeForm.customerSupportPhone} onChangeText={(v) => setStoreForm({ ...storeForm, customerSupportPhone: v })} style={styles.input} />
        <TextInput placeholder="Complete Shop Address" value={storeForm.street} onChangeText={(v) => setStoreForm({ ...storeForm, street: v })} style={styles.input} />
        <TextInput placeholder="Village / Town" value={storeForm.villageOrTown} onChangeText={(v) => setStoreForm({ ...storeForm, villageOrTown: v })} style={styles.input} />
        <TextInput placeholder="District" value={storeForm.district} onChangeText={(v) => setStoreForm({ ...storeForm, district: v })} style={styles.input} />
        <TextInput placeholder="State" value={storeForm.state} onChangeText={(v) => setStoreForm({ ...storeForm, state: v })} style={styles.input} />
        <TextInput placeholder="PIN Code" keyboardType="number-pad" maxLength={6} value={storeForm.pincode} onChangeText={(v) => setStoreForm({ ...storeForm, pincode: v })} style={styles.input} />
        <TextInput placeholder="Nearby Landmark" value={storeForm.landmark} onChangeText={(v) => setStoreForm({ ...storeForm, landmark: v })} style={styles.input} />
        <TextInput placeholder="Google Maps URL" value={storeForm.googleMapsUrl} onChangeText={(v) => setStoreForm({ ...storeForm, googleMapsUrl: v })} style={styles.input} />
        <TextInput placeholder="Opening Time (07:00)" value={storeForm.openTime} onChangeText={(v) => setStoreForm({ ...storeForm, openTime: v })} style={styles.input} />
        <TextInput placeholder="Closing Time (21:30)" value={storeForm.closeTime} onChangeText={(v) => setStoreForm({ ...storeForm, closeTime: v })} style={styles.input} />
        <TextInput placeholder="Weekly Holiday" value={storeForm.weeklyHoliday} onChangeText={(v) => setStoreForm({ ...storeForm, weeklyHoliday: v })} style={styles.input} />
        <TextInput placeholder="Pickup Instructions" value={storeForm.pickupInstructions} onChangeText={(v) => setStoreForm({ ...storeForm, pickupInstructions: v })} style={styles.input} />
        <TouchableOpacity onPress={saveStoreSettings} disabled={savingStore} style={styles.actionBtn}>
          <Text style={styles.btnText}>{savingStore ? 'Saving...' : 'Save & Sync Live'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={() => Alert.alert('Logout', 'Sign out?', [{ text: 'Cancel' }, { text: 'Logout', onPress: onLogout }])} style={[styles.actionBtn, { backgroundColor: '#dc2626' }]}>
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
  khataRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderColor: '#f1f5f9' }
});
