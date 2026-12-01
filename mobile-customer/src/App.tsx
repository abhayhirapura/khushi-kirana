import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MobileStoreProvider, useMobileStore } from './context/MobileStoreContext';
import HomeScreen from './screens/HomeScreen';
import ProductDetailScreen from './screens/ProductDetailScreen';
import CartCheckoutScreen from './screens/CartCheckoutScreen';
import OrdersScreen from './screens/OrdersScreen';
import AiAssistantScreen from './screens/AiAssistantScreen';
import AccountScreen from './screens/AccountScreen';

const Tab = createBottomTabNavigator();
const ShopStack = createNativeStackNavigator();

function ShopNavigator() {
  const { strings, storeConfig, lang } = useMobileStore();
  const title = lang === 'hi'
    ? (storeConfig?.storeNameHi || strings.brandName)
    : (storeConfig?.storeName || strings.brandName);
  return (
    <ShopStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#15803d' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '800' }
      }}
    >
      <ShopStack.Screen name="Catalog" component={HomeScreen} options={{ title }} />
      <ShopStack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ title: strings.productDetails }} />
    </ShopStack.Navigator>
  );
}

function OfflineBanner() {
  const { isOffline, strings, refreshStoreConfig } = useMobileStore();
  if (!isOffline) return null;
  return (
    <View style={styles.offlineBanner}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
        <Ionicons name="cloud-offline-outline" size={16} color="#fff" />
        <Text style={styles.offlineText} numberOfLines={2}>{strings.offlineBanner}</Text>
      </View>
      <TouchableOpacity onPress={refreshStoreConfig} style={styles.offlineBtn}>
        <Text style={styles.offlineBtnText}>{strings.retry}</Text>
      </TouchableOpacity>
    </View>
  );
}

function Tabs() {
  const { cart, strings } = useMobileStore();
  const count = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <View style={{ flex: 1 }}>
      <OfflineBanner />
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerStyle: { backgroundColor: '#15803d' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '800' },
          tabBarActiveTintColor: '#15803d',
          tabBarInactiveTintColor: '#64748b',
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
          tabBarStyle: { height: 64, paddingBottom: 8, paddingTop: 6 },
          tabBarIcon: ({ focused, color }) => {
            const map: Record<string, keyof typeof Ionicons.glyphMap> = {
              Shop: focused ? 'storefront' : 'storefront-outline',
              Helper: focused ? 'sparkles' : 'sparkles-outline',
              Basket: focused ? 'basket' : 'basket-outline',
              Orders: focused ? 'receipt' : 'receipt-outline',
              Account: focused ? 'person' : 'person-outline'
            };
            return <Ionicons name={map[route.name] || 'ellipse-outline'} size={22} color={color} />;
          }
        })}
      >
        <Tab.Screen name="Shop" component={ShopNavigator} options={{ headerShown: false, title: strings.brandName }} />
        <Tab.Screen name="Helper" component={AiAssistantScreen} options={{ title: strings.aiAssistant }} />
        <Tab.Screen
          name="Basket"
          component={CartCheckoutScreen}
          options={{ title: strings.cart, tabBarBadge: count > 0 ? count : undefined }}
        />
        <Tab.Screen name="Orders" component={OrdersScreen} options={{ title: strings.myOrders }} />
        <Tab.Screen name="Account" component={AccountScreen} options={{ title: strings.account }} />
      </Tab.Navigator>
    </View>
  );
}

const styles = StyleSheet.create({
  offlineBanner: {
    backgroundColor: '#b45309',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  offlineText: { color: '#fff', fontSize: 12, fontWeight: '800', flex: 1 },
  offlineBtn: { backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  offlineBtnText: { color: '#b45309', fontWeight: '900', fontSize: 12 }
});

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileStoreProvider>
        <NavigationContainer>
          <Tabs />
        </NavigationContainer>
      </MobileStoreProvider>
    </SafeAreaProvider>
  );
}
