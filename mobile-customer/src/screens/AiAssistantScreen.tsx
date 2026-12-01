import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import MobileAPI, { formatApiError } from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

const QUICK_PROMPTS = [
  '1 litre sarso ka tel, 5 kilo chawal aur 2 kilo arhar dal',
  '1 kg aata, haldi masala aur nahane ka sabun'
];

export default function AiAssistantScreen({ navigation }: any) {
  const { addToCart, strings } = useMobileStore();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);

  const askAssistant = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    setLoading(true);
    try {
      const { data } = await MobileAPI.post('/products/ai-assistant', { query: q });
      setResult(data);
    } catch (err: any) {
      Alert.alert('Assistant Error', formatApiError(err, 'Unable to connect to shopping assistant.'));
    } finally {
      setLoading(false);
    }
  };

  const confirmAddAll = async () => {
    if (!result?.matchedItems?.length) return;
    setAdding(true);
    try {
      for (const it of result.matchedItems) {
        const { data: prod } = await MobileAPI.get(`/products/${it.productId}`);
        const variant = prod.variants?.find((v: any) => v._id === it.variantId) || prod.variants?.[0];
        addToCart(prod, variant, it.quantity || 1);
      }
      Alert.alert('Added', 'Matched items added to your basket!');
      navigation?.navigate('Basket');
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to add some items right now.'));
    } finally {
      setAdding(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ gap: 12, paddingBottom: 30 }}>
      <View style={styles.card}>
        <Text style={styles.title}>{strings.aiAssistant}</Text>
        <Text style={styles.hint}>Hindi, Hinglish, English ya Gujarati mein apni list likhein:</Text>
        <View style={{ gap: 6 }}>
          {QUICK_PROMPTS.map((p) => (
            <TouchableOpacity
              key={p}
              onPress={() => {
                setQuery(p);
                askAssistant(p);
              }}
              style={styles.sampleChip}
            >
              <Text style={styles.sampleText}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput
          multiline
          numberOfLines={3}
          value={query}
          onChangeText={setQuery}
          placeholder="अपनी किराना लिस्ट यहाँ लिखें..."
          style={styles.input}
        />
        <TouchableOpacity onPress={() => askAssistant()} disabled={loading} style={styles.primaryBtn}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Find Items</Text>}
        </TouchableOpacity>
      </View>

      {result && (
        <View style={styles.card}>
          <Text style={styles.reply}>{result.reply}</Text>
          {(result.matchedItems || []).map((it: any, i: number) => (
            <View key={i} style={styles.itemRow}>
              <Text style={styles.itemName}>
                {it.name} ({it.variantLabel} × {it.quantity})
              </Text>
              <Text style={styles.itemPrice}>₹{(it.lineTotalPaise / 100).toFixed(0)}</Text>
            </View>
          ))}
          {result.matchedItems?.length > 0 && (
            <TouchableOpacity onPress={confirmAddAll} disabled={adding} style={styles.primaryBtn}>
              <Text style={styles.btnText}>{adding ? 'Adding...' : 'Confirm & Add All to Basket'}</Text>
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
  sampleChip: { backgroundColor: '#ecfdf5', padding: 8, borderRadius: 10, borderWidth: 1, borderColor: '#86efac' },
  sampleText: { fontSize: 12, fontWeight: '700', color: '#065f46' },
  input: { borderWidth: 1.5, borderColor: '#bbf7d0', borderRadius: 10, padding: 12, minHeight: 80, fontSize: 15 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  reply: { fontWeight: '700', fontSize: 14, color: '#0f172a' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  itemName: { fontWeight: '700', fontSize: 13, flex: 1 },
  itemPrice: { fontWeight: '900', color: '#15803d' }
});
