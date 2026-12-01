import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import ShopkeeperAPI from './services/api';
import OrdersScreen from './screens/OrdersScreen';
import PosScreen from './screens/PosScreen';
import ProductsInventoryScreen from './screens/ProductsInventoryScreen';
import InvoiceScannerScreen from './screens/InvoiceScannerScreen';
import BusinessKhataScreen from './screens/BusinessKhataScreen';

const Tab = createBottomTabNavigator();

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync('kk_shopkeeper_token').then((t) => setToken(t));
  }, []);

  const login = async () => {
    try {
      const { data } = await ShopkeeperAPI.post('/admin/auth/login', {
        email,
        password,
        totpCode: totpCode || undefined
      });
      if (data.requires2FA) {
        setNeeds2FA(true);
        return;
      }
      await SecureStore.setItemAsync('kk_shopkeeper_token', data.token);
      setToken(data.token);
    } catch (err: any) {
      Alert.alert('Login Error', err?.response?.data?.message || 'Unauthorized');
    }
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync('kk_shopkeeper_token');
    setToken(null);
  };

  if (!token) {
    return (
      <SafeAreaProvider>
        <View style={styles.loginWrap}>
          <Text style={styles.loginTitle}>Khushi Kirana Shopkeeper</Text>
          <TextInput placeholder="Staff Email" value={email} onChangeText={setEmail} style={styles.input} autoCapitalize="none" />
          <TextInput placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry style={styles.input} />
          {needs2FA && <TextInput placeholder="2FA Code" value={totpCode} onChangeText={setTotpCode} style={styles.input} />}
          <TouchableOpacity onPress={login} style={styles.actionBtn}>
            <Text style={styles.btnText}>Private Login</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerStyle: { backgroundColor: '#064e3b' },
            headerTintColor: '#fff',
            tabBarActiveTintColor: '#065f46',
            tabBarStyle: { height: 64, paddingBottom: 8, paddingTop: 4 },
            tabBarIcon: ({ focused }) => {
              const icons: Record<string, string> = {
                Orders: '📦',
                POS: '🧾',
                Stock: '🏪',
                Scan: '📷',
                Business: '💼'
              };
              return <Text style={{ fontSize: focused ? 20 : 18 }}>{icons[route.name] || '•'}</Text>;
            }
          })}
        >
          <Tab.Screen name="Orders" component={OrdersScreen} options={{ title: 'नए ऑर्डर' }} />
          <Tab.Screen name="POS" component={PosScreen} options={{ title: 'POS बिल' }} />
          <Tab.Screen name="Stock" component={ProductsInventoryScreen} options={{ title: 'सामान' }} />
          <Tab.Screen name="Scan" component={InvoiceScannerScreen} options={{ title: 'पर्ची' }} />
          <Tab.Screen name="Business" options={{ title: 'व्यापार' }}>
            {() => <BusinessKhataScreen onLogout={logout} />}
          </Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loginWrap: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#064e3b', gap: 12 },
  loginTitle: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 8 },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 46 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' }
});
