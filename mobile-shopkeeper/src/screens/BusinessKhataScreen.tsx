import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Switch, ScrollView, StyleSheet, Alert } from 'react-native';
import ShopkeeperAPI from '../services/api';

export default function BusinessKhataScreen({ onLogout }: { onLogout: () => void }) {
  const [stats, setStats] = useState<any>(null);
  const [khata, setKhata] = useState<any[]>([]);
  const [question, setQuestion] = useState('');
  const [aiReply, setAiReply] = useState('');

  const load = () => {
    ShopkeeperAPI.get('/admin/stats').then(({ data }) => setStats(data)).catch(() => {});
    ShopkeeperAPI.get('/admin/khata/accounts').then(({ data }) => setKhata(data || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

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
