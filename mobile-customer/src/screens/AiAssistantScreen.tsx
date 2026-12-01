import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

export default function AiAssistantScreen() {
  const { addToCart, strings } = useMobileStore();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const askAssistant = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const { data } = await MobileAPI.post('/products/ai-assistant', { query });
      setResult(data);
    } catch {
      Alert.alert('Error', 'Unable to connect to shopping assistant.');
    } finally {
      setLoading(false);
    }
  };

  const confirmAddAll = async () => {
    if (!result?.matchedItems?.length) return;
    for (const it of result.matchedItems) {
      const { data: prod } = await MobileAPI.get(`/products/${it.productId}`);
      const variant = prod.variants?.find((v: any) => v._id === it.variantId) || prod.variants?.[0];
      for (let i = 0; i < (it.quantity || 1); i++) {
        addToCart(prod, variant);
      }
    }
    Alert.alert('Added', 'Matched items added to your basket!');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ gap: 12, paddingBottom: 30 }}>
      <View style={styles.card}>
        <Text style={styles.title}>{strings.aiAssistant}</Text>
        <Text style={styles.hint}>e.g. "5 kilo chawal, 2 kilo arhar dal aur 1 litre sarso ka tel chahiye"</Text>
        <TextInput
          multiline
          numberOfLines={3}
          value={query}
          onChangeText={setQuery}
          placeholder="अपनी किराना लिस्ट यहाँ लिखें..."
          style={styles.input}
        />
        <TouchableOpacity onPress={askAssistant} disabled={loading} style={styles.primaryBtn}>
          <Text style={styles.btnText}>{loading ? 'Searching...' : 'Find Items'}</Text>
        </TouchableOpacity>
      </View>

      {result && (
        <View style={styles.card}>
          <Text style={styles.reply}>{result.reply}</Text>
          {(result.matchedItems || []).map((it: any, i: number) => (
            <View key={i} style={styles.itemRow}>
              <Text style={styles.itemName}>{it.name} ({it.variantLabel} × {it.quantity})</Text>
              <Text style={styles.itemPrice}>₹{(it.lineTotalPaise / 100).toFixed(0)}</Text>
            </View>
          ))}
          {result.matchedItems?.length > 0 && (
            <TouchableOpacity onPress={confirmAddAll} style={styles.primaryBtn}>
              <Text style={styles.btnText}>Confirm & Add All to Basket</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 14 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 14, gap: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  title: { fontSize: 18, fontWeight: '900', color: '#15803d' },
  hint: { fontSize: 12, color: '#475569', fontWeight: '600' },
  input: { borderWidth: 1.5, borderColor: '#bbf7d0', borderRadius: 10, padding: 12, minHeight: 80, fontSize: 15 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  reply: { fontWeight: '700', fontSize: 14, color: '#0f172a' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  itemName: { fontWeight: '700', fontSize: 13, flex: 1 },
  itemPrice: { fontWeight: '900', color: '#15803d' }
});
