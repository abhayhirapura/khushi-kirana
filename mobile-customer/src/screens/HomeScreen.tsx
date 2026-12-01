import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity, Image, StyleSheet, ActivityIndicator
} from 'react-native';
import { ALLOWED_CATEGORIES } from '@khushi/shared';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

const getApiOrigin = () => String(MobileAPI.defaults.baseURL || 'http://127.0.0.1:5001/api/v1').replace(/\/api(\/v1)?\/?$/, '');
const isRasterImage = (uri?: string) => Boolean(uri && !uri.toLowerCase().endsWith('.svg'));
const categoryEmoji = (cat = '', sub = '') => {
  const s = `${cat} ${sub}`.toLowerCase();
  if (/rice|wheat|atta|flour|dal|pulse|grain/.test(s)) return '🌾';
  if (/oil|masala|spice|salt|sugar/.test(s)) return '🫙';
  if (/tea|coffee|snack|namkeen|noodle|dry fruit/.test(s)) return '☕';
  return '🧴';
};

export default function HomeScreen({ navigation }: any) {
  const { strings, addToCart, lowBandwidth, storeConfig } = useMobileStore();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    MobileAPI.get('/products', { params: { search: search || undefined, category: category || undefined, limit: 30 } })
      .then(({ data }) => setProducts(data.items || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [search, category]);

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.heroBadge}>{strings.pickupBadge}</Text>
        <Text style={styles.heroTitle}>{strings.tagline}</Text>
        <Text style={styles.heroSub}>
          {storeConfig?.deliveryConfig?.enabled ? strings.deliveryAvailable : strings.deliveryOff}
        </Text>
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder={strings.searchPlaceholder}
        style={styles.searchInput}
      />

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={['', ...ALLOWED_CATEGORIES]}
        keyExtractor={(item) => item || 'all'}
        style={styles.catBar}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => setCategory(item)}
            style={[styles.catChip, category === item && styles.catChipActive]}
          >
            <Text style={[styles.catText, category === item && styles.catTextActive]}>
              {item || strings.allItems}
            </Text>
          </TouchableOpacity>
        )}
      />

      {loading ? (
        <ActivityIndicator size="large" color="#15803d" style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item }) => {
            const firstVar = item.variants?.[0];
            const price = firstVar ? firstVar.price : item.price;
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation?.navigate('ProductDetail', { productId: item._id })}
                style={styles.card}
              >
                {!lowBandwidth && (
                  isRasterImage(item.image) ? (
                    <Image
                      source={{ uri: item.image.startsWith('http') ? item.image : `${getApiOrigin()}${item.image}` }}
                      style={styles.thumb}
                    />
                  ) : (
                    <View style={[styles.thumb, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#dcfce7' }]}>
                      <Text style={{ fontSize: 28 }}>{categoryEmoji(item.category, item.subcategory)}</Text>
                    </View>
                  )
                )}
                <View style={styles.cardBody}>
                  <Text style={styles.catLabel}>{item.subcategory}</Text>
                  <Text style={styles.prodTitle}>{item.name}</Text>
                  <Text style={styles.variantLabel}>{firstVar?.label || 'Standard'}</Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.price}>₹{price}</Text>
                    <TouchableOpacity
                      onPress={() => addToCart(item, firstVar)}
                      style={styles.addBtn}
                    >
                      <Text style={styles.addBtnText}>+ {strings.addToCart}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 12 },
  hero: { backgroundColor: '#15803d', borderRadius: 16, padding: 14, marginBottom: 12 },
  heroBadge: { color: '#bbf7d0', fontSize: 11, fontWeight: '800', marginBottom: 4 },
  heroTitle: { color: '#fff', fontSize: 18, fontWeight: '900' },
  heroSub: { color: '#dcfce7', fontSize: 12, marginTop: 4, fontWeight: '600' },
  searchInput: {
    backgroundColor: '#fff', borderWidth: 2, borderColor: '#bbf7d0', borderRadius: 12,
    paddingHorizontal: 14, minHeight: 48, fontSize: 15, marginBottom: 10
  },
  catBar: { maxHeight: 48, marginBottom: 10 },
  catChip: {
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#bbf7d0',
    borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center', marginRight: 8, minHeight: 42
  },
  catChipActive: { backgroundColor: '#15803d', borderColor: '#15803d' },
  catText: { fontWeight: '700', color: '#1e293b', fontSize: 13 },
  catTextActive: { color: '#fff' },
  card: {
    flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 12,
    marginBottom: 10, borderWidth: 1.5, borderColor: '#dcfce7', alignItems: 'center'
  },
  thumb: { width: 72, height: 72, borderRadius: 10, marginRight: 12, backgroundColor: '#f8fafc' },
  cardBody: { flex: 1 },
  catLabel: { fontSize: 11, color: '#64748b', fontWeight: '700' },
  prodTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginTop: 2 },
  variantLabel: { fontSize: 12, color: '#15803d', fontWeight: '700', marginTop: 2 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  price: { fontSize: 17, fontWeight: '900', color: '#0f172a' },
  addBtn: { backgroundColor: '#15803d', borderRadius: 10, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 }
});
