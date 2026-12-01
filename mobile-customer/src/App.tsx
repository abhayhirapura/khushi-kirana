import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
  const { strings } = useMobileStore();
  return (
    <ShopStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#15803d' },
        headerTintColor: '#fff'
      }}
    >
      <ShopStack.Screen name="Catalog" component={HomeScreen} options={{ title: strings.brandName }} />
      <ShopStack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ title: 'Product Details' }} />
    </ShopStack.Navigator>
  );
}

function Tabs() {
  const { cart, strings } = useMobileStore();
  const count = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: '#15803d' },
        headerTintColor: '#fff',
        tabBarActiveTintColor: '#15803d',
        tabBarStyle: { height: 64, paddingBottom: 8, paddingTop: 4 },
        tabBarIcon: ({ focused }) => {
          const icons: Record<string, string> = {
            Shop: '🛒',
            Helper: '✨',
            Basket: '🧺',
            Orders: '📦',
            Account: '👤'
          };
          return <Text style={{ fontSize: focused ? 20 : 18 }}>{icons[route.name] || '•'}</Text>;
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
      <Tab.Screen name="Account" component={AccountScreen} options={{ title: 'Account' }} />
    </Tab.Navigator>
  );
}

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
