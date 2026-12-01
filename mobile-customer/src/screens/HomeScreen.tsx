import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Linking
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ALLOWED_CATEGORIES,
  ALLOWED_SUBCATEGORIES,
  BUSINESS_CONTACT,
  buildTelUrl,
  buildWhatsAppUrl
} from '@khushi/shared';
import MobileAPI, { API_URL, formatApiError, isNetworkFailure } from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';
import ProductThumb from '../components/ProductThumb';

const QUICK_SEARCH_CHIPS = [
  { label: 'Oil / तेल', query: 'Oil' },
  { label: 'Rice / चावल', query: 'Rice' },
  { label: 'Dal / दाल', query: 'Dal' },
  { label: 'Atta / आटा', query: 'Atta' },
  { label: 'Masala', query: 'Masala' },
  { label: 'Tea / चाय', query: 'Tea' }
];

export default function HomeScreen({ navigation }: any) {
  const {
    lang,
    strings,
    cart,
    addToCart,
    updateQty,
    lowBandwidth,
    storeConfig,
    isWishlisted,
    toggleWishlist,
    reportNetworkState,
    reconnectTick
  } = useMobileStore();

  const [products, setProducts] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [selectedVarMap, setSelectedVarMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setSubcategory('');
  }, [category]);

  const subcategoryOptions = useMemo(() => {
    if (!category) return [];
    return ALLOWED_SUBCATEGORIES[category as keyof typeof ALLOWED_SUBCATEGORIES] || [];
  }, [category]);

  const fetchProducts = useCallback(
    async ({ targetPage = 1, append = false, isPull = false } = {}) => {
      if (append) {
        setLoadingMore(true);
      } else if (isPull) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      if (!append) setErrorMsg(null);

      try {
        const { data } = await MobileAPI.get('/products', {
          params: {
            search: debouncedSearch || undefined,
            category: category || undefined,
            subcategory: subcategory || undefined,
            inStockOnly: inStockOnly ? 'true' : undefined,
            page: targetPage,
            limit: 24
          }
        });
        const nextItems = Array.isArray(data?.items) ? data.items : [];
        setProducts((prev) => (append ? [...prev, ...nextItems] : nextItems));
        setTotalCount(data?.pagination?.total ?? nextItems.length);
        setTotalPages(data?.pagination?.totalPages ?? 1);
        setPage(targetPage);
        setErrorMsg(null);
        reportNetworkState(false);
      } catch (err: any) {
        if (isNetworkFailure(err)) reportNetworkState(true);
        setErrorMsg(formatApiError(err, strings.networkErrorTitle));
        if (!append && products.length === 0) {
          setProducts([]);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, category, subcategory, inStockOnly, reportNetworkState, strings.networkErrorTitle]
  );

  useEffect(() => {
    fetchProducts({ targetPage: 1, append: false });
  }, [fetchProducts, reconnectTick]);

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('');
    setSubcategory('');
    setInStockOnly(false);
  };

  const getCartEntry = (productId: string, variantId?: string) => {
    const vId = String(variantId || 'default');
    return cart.find((c) => c.product._id === productId && c.variantId === vId);
  };

  const catLabel = (cat: string) => (cat ? strings.categoryNames?.[cat] || cat : strings.allItems);
  const subLabel = (sub: string) => (sub ? strings.subcategoryNames?.[sub] || sub : strings.allSubcategories);

  const listHeader = (
    <View>
      <View style={styles.hero}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroBadge}>{strings.pickupBadge}</Text>
          {storeConfig?.inventoryMode === 'demo_preview' && (
            <View style={styles.demoTag}>
              <Text style={styles.demoTagText}>{strings.sampleCatalogBadge}</Text>
            </View>
          )}
        </View>
        <Text style={styles.heroTitle}>{strings.tagline}</Text>
        <Text style={styles.heroSub}>
          {storeConfig?.deliveryConfig?.enabled ? strings.deliveryAvailable : strings.deliveryOff} • {strings.expressPickupLabel}
        </Text>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={20} color="#15803d" style={{ marginRight: 8 }} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={strings.searchPlaceholder}
          placeholderTextColor="#64748b"
          returnKeyType="search"
          style={styles.searchInput}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn} accessibilityLabel={strings.clearSearch}>
            <Ionicons name="close-circle" size={22} color="#64748b" />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={QUICK_SEARCH_CHIPS}
        keyExtractor={(q) => q.query}
        style={{ marginBottom: 8 }}
        renderItem={({ item }) => {
          const active = search.trim().toLowerCase() === item.query.toLowerCase();
          return (
            <TouchableOpacity
              onPress={() => setSearch(active ? '' : item.query)}
              style={[styles.quickChip, active && styles.quickChipActive]}
            >
              <Text style={[styles.quickChipText, active && { color: '#fff' }]}>{item.label}</Text>
            </TouchableOpacity>
          );
        }}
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
            <Text style={[styles.catText, category === item && styles.catTextActive]}>{catLabel(item)}</Text>
          </TouchableOpacity>
        )}
      />

      {subcategoryOptions.length > 0 && (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={['', ...subcategoryOptions]}
          keyExtractor={(item) => item || 'all-sub'}
          style={styles.subBar}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setSubcategory(item)}
              style={[styles.subChip, subcategory === item && styles.subChipActive]}
            >
              <Text style={[styles.subText, subcategory === item && { color: '#fff' }]}>{subLabel(item)}</Text>
            </TouchableOpacity>
          )}
        />
      )}

      <View style={styles.metaRow}>
        <Text style={styles.countText}>
          {totalCount} {strings.itemsAvailable}
        </Text>
        <TouchableOpacity
          onPress={() => setInStockOnly((v) => !v)}
          style={[styles.stockFilterBtn, inStockOnly && styles.stockFilterBtnActive]}
        >
          <Ionicons name={inStockOnly ? 'checkbox' : 'square-outline'} size={16} color={inStockOnly ? '#fff' : '#15803d'} />
          <Text style={[styles.stockFilterText, inStockOnly && { color: '#fff' }]}>{strings.inStockOnly}</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? (
        <View style={styles.errorBox}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="warning-outline" size={22} color="#b91c1c" />
            <Text style={styles.errorTitle}>{strings.networkErrorTitle}</Text>
          </View>
          <Text style={styles.errorSub}>{errorMsg}</Text>
          <Text style={styles.errorApi}>API: {API_URL}</Text>
          <View style={styles.errorActions}>
            <TouchableOpacity onPress={() => fetchProducts({ targetPage: 1 })} style={styles.retryBtn}>
              <Ionicons name="refresh" size={16} color="#fff" />
              <Text style={styles.retryBtnText}>{strings.retry}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                Linking.openURL(
                  buildWhatsAppUrl(
                    storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
                    `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, app mein saman check karne ke liye sampark.`
                  )
                )
              }
              style={styles.waHelpBtn}
            >
              <Text style={styles.waHelpText}>{strings.chatOnWhatsapp}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );

  if (loading && products.length === 0) {
    return (
      <View style={styles.container}>
        {listHeader}
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#15803d" />
          <Text style={styles.loadingText}>{strings.loadingProducts}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={products}
        keyExtractor={(item) => item._id}
        ListHeaderComponent={listHeader}
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchProducts({ targetPage: 1, isPull: true })}
            colors={['#15803d']}
          />
        }
        ListEmptyComponent={
          errorMsg ? null : (
            <View style={styles.emptyBox}>
              <Ionicons name="basket-outline" size={42} color="#15803d" />
              <Text style={styles.emptyTitle}>{strings.noItemsFound}</Text>
              {(search || category || subcategory || inStockOnly) && (
                <TouchableOpacity onPress={clearFilters} style={styles.resetFilterBtn}>
                  <Text style={styles.resetFilterText}>{strings.viewAllItems}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => Linking.openURL(buildTelUrl(storeConfig?.phone || BUSINESS_CONTACT.phone))}
                style={{ marginTop: 10 }}
              >
                <Text style={{ color: '#15803d', fontWeight: '800', fontSize: 13 }}>{strings.callShopkeeper}</Text>
              </TouchableOpacity>
            </View>
          )
        }
        ListFooterComponent={
          page < totalPages ? (
            <TouchableOpacity
              onPress={() => fetchProducts({ targetPage: page + 1, append: true })}
              disabled={loadingMore}
              style={styles.loadMoreBtn}
            >
              {loadingMore ? (
                <ActivityIndicator color="#15803d" />
              ) : (
                <Text style={styles.loadMoreText}>{strings.loadMore}</Text>
              )}
            </TouchableOpacity>
          ) : null
        }
        renderItem={({ item }) => {
          const variants = item.variants || [];
          const chosenIdx = selectedVarMap[item._id] ?? 0;
          const activeVar = variants[chosenIdx] || variants[0] || null;
          const price = activeVar ? activeVar.price : item.price;
          const mrp = activeVar ? activeVar.mrp : item.mrp;
          const inStock = activeVar ? activeVar.inStock : item.inStock;
          const cartEntry = getCartEntry(item._id, activeVar?._id);
          const wished = isWishlisted(item._id);
          const discountPct = mrp && price && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

          return (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => navigation?.navigate('ProductDetail', { productId: item._id })}
              style={styles.card}
            >
              {!lowBandwidth && (
                <ProductThumb image={item.image} category={item.category} subcategory={item.subcategory} size={84} />
              )}

              <View style={styles.cardBody}>
                <View style={styles.cardTopRow}>
                  <Text style={styles.catLabel} numberOfLines={1}>
                    {subLabel(item.subcategory)}{item.brand ? ` • ${item.brand}` : ''}
                  </Text>
                  <TouchableOpacity
                    onPress={() => toggleWishlist(item)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={wished ? 'heart' : 'heart-outline'}
                      size={20}
                      color={wished ? '#dc2626' : '#64748b'}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={styles.prodTitle} numberOfLines={2}>
                  {item.name}
                </Text>
                {item.localNames?.[0] ? (
                  <Text style={styles.localHint} numberOfLines={1}>
                    {lang === 'hi' || lang === 'hi-Latn' ? item.localNames[0] : item.qualityGrade}
                  </Text>
                ) : null}

                {variants.length > 0 && (
                  <View style={styles.varWrap}>
                    {variants.slice(0, 4).map((v: any, idx: number) => (
                      <TouchableOpacity
                        key={v._id || v.label}
                        onPress={() => setSelectedVarMap((prev) => ({ ...prev, [item._id]: idx }))}
                        style={[styles.varChip, idx === chosenIdx && styles.varChipActive]}
                      >
                        <Text style={[styles.varChipText, idx === chosenIdx && { color: '#fff' }]}>{v.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <View style={styles.priceRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.price}>₹{price}</Text>
                    {discountPct > 0 && (
                      <>
                        <Text style={styles.mrp}>₹{mrp}</Text>
                        <Text style={styles.discount}>{discountPct}% OFF</Text>
                      </>
                    )}
                  </View>

                  {!inStock ? (
                    <View style={styles.oosBadge}>
                      <Text style={styles.oosText}>{strings.outOfStock}</Text>
                    </View>
                  ) : cartEntry ? (
                    <View style={styles.stepper}>
                      <TouchableOpacity
                        onPress={() => updateQty(item._id, cartEntry.variantId, cartEntry.quantity - 1)}
                        style={styles.stepBtn}
                      >
                        <Text style={styles.stepText}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.stepQty}>{cartEntry.quantity}</Text>
                      <TouchableOpacity
                        onPress={() => updateQty(item._id, cartEntry.variantId, cartEntry.quantity + 1)}
                        style={styles.stepBtn}
                      >
                        <Text style={styles.stepText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity onPress={() => addToCart(item, activeVar)} style={styles.addBtn}>
                      <Text style={styles.addBtnText}>+ {strings.addToCart}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', paddingHorizontal: 12, paddingTop: 10 },
  hero: { backgroundColor: '#15803d', borderRadius: 16, padding: 14, marginBottom: 10 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 },
  heroBadge: { color: '#bbf7d0', fontSize: 11, fontWeight: '800', flex: 1 },
  demoTag: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  demoTagText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  heroTitle: { color: '#fff', fontSize: 17, fontWeight: '900' },
  heroSub: { color: '#dcfce7', fontSize: 12, marginTop: 4, fontWeight: '600' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 48,
    marginBottom: 8
  },
  searchInput: { flex: 1, fontSize: 15, color: '#0f172a', paddingVertical: 8 },
  clearBtn: { paddingLeft: 6, justifyContent: 'center', alignItems: 'center' },
  quickChip: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6
  },
  quickChipActive: { backgroundColor: '#15803d', borderColor: '#15803d' },
  quickChipText: { fontSize: 12, fontWeight: '700', color: '#166534' },
  catBar: { maxHeight: 46, marginBottom: 8 },
  catChip: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    marginRight: 8,
    minHeight: 40
  },
  catChipActive: { backgroundColor: '#15803d', borderColor: '#15803d' },
  catText: { fontWeight: '800', color: '#1e293b', fontSize: 13 },
  catTextActive: { color: '#fff' },
  subBar: { maxHeight: 40, marginBottom: 8 },
  subChip: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    justifyContent: 'center',
    marginRight: 6,
    minHeight: 34
  },
  subChipActive: { backgroundColor: '#065f46', borderColor: '#065f46' },
  subText: { fontWeight: '700', color: '#334155', fontSize: 12 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  countText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  stockFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#bbf7d0'
  },
  stockFilterBtnActive: { backgroundColor: '#15803d', borderColor: '#15803d' },
  stockFilterText: { fontSize: 12, fontWeight: '800', color: '#15803d' },
  centerBox: { paddingVertical: 48, alignItems: 'center', gap: 12 },
  loadingText: { fontWeight: '800', color: '#15803d', fontSize: 14 },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    gap: 6
  },
  errorTitle: { fontSize: 15, fontWeight: '900', color: '#991b1b', flex: 1 },
  errorSub: { fontSize: 13, fontWeight: '600', color: '#7f1d1d' },
  errorApi: { fontSize: 11, color: '#94a3b8', fontWeight: '600' },
  errorActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dc2626',
    paddingHorizontal: 16,
    minHeight: 42,
    borderRadius: 10
  },
  retryBtnText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  waHelpBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 14,
    minHeight: 42,
    borderRadius: 10,
    justifyContent: 'center'
  },
  waHelpText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  emptyBox: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: '#dcfce7',
    gap: 8
  },
  emptyTitle: { fontWeight: '800', fontSize: 15, color: '#334155', textAlign: 'center' },
  resetFilterBtn: {
    backgroundColor: '#15803d',
    paddingHorizontal: 18,
    minHeight: 44,
    borderRadius: 10,
    justifyContent: 'center',
    marginTop: 4
  },
  resetFilterText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  loadMoreBtn: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#15803d',
    borderRadius: 12,
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4
  },
  loadMoreText: { color: '#15803d', fontWeight: '900', fontSize: 14 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#dcfce7',
    alignItems: 'center',
    gap: 12
  },
  cardBody: { flex: 1 },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  catLabel: { fontSize: 11, color: '#64748b', fontWeight: '700', flex: 1 },
  prodTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a', marginTop: 2 },
  localHint: { fontSize: 12, color: '#15803d', fontWeight: '700', marginTop: 2 },
  varWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  varChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc'
  },
  varChipActive: { backgroundColor: '#15803d', borderColor: '#15803d' },
  varChipText: { fontSize: 11, fontWeight: '800', color: '#334155' },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 8 },
  price: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  mrp: { fontSize: 12, color: '#94a3b8', textDecorationLine: 'line-through', fontWeight: '700' },
  discount: { fontSize: 11, color: '#16a34a', fontWeight: '900', backgroundColor: '#dcfce7', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
  addBtn: {
    backgroundColor: '#15803d',
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center'
  },
  addBtnText: { color: '#fff', fontWeight: '900', fontSize: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#15803d', borderRadius: 10 },
  stepBtn: { width: 34, height: 42, justifyContent: 'center', alignItems: 'center' },
  stepText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  stepQty: { color: '#fff', fontWeight: '900', fontSize: 14, paddingHorizontal: 6 },
  oosBadge: { backgroundColor: '#fef2f2', paddingHorizontal: 10, py: 6, borderRadius: 8, borderWidth: 1, borderColor: '#fecaca', minHeight: 36, justifyContent: 'center' } as any,
  oosText: { color: '#dc2626', fontWeight: '800', fontSize: 11 }
});
