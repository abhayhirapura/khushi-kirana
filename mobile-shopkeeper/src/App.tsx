import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import ShopkeeperAPI, { API_URL, formatApiError, probeBackendHealth } from './services/api';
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
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState(true);

  const checkHealth = async () => {
    const ok = await probeBackendHealth();
    setBackendOnline(ok);
  };

  useEffect(() => {
    SecureStore.getItemAsync('kk_shopkeeper_token').then((t) => setToken(t));
    checkHealth();
  }, []);

  const login = async () => {
    if (!email.trim() || !password) {
      setLoginError('Please enter staff email and password.');
      return;
    }
    setLoggingIn(true);
    setLoginError(null);
    try {
      const trimmed = email.trim();
      const loginPayload = trimmed.includes('@')
        ? { email: trimmed, password, totpCode: totpCode.trim() || undefined }
        : { phone: trimmed.replace(/\D/g, '').slice(-10), password, totpCode: totpCode.trim() || undefined };
      const { data } = await ShopkeeperAPI.post('/admin/auth/login', loginPayload);
      if (data.requires2FA) {
        setNeeds2FA(true);
        setLoggingIn(false);
        return;
      }
      await SecureStore.setItemAsync('kk_shopkeeper_token', data.token);
      setToken(data.token);
      setBackendOnline(true);
    } catch (err: any) {
      const msg = formatApiError(err, 'Unauthorized');
      setLoginError(msg);
      Alert.alert('Login Error', msg);
    } finally {
      setLoggingIn(false);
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
          <Text style={styles.loginSub}>Lahar Private Staff Portal</Text>
          {!backendOnline && (
            <View style={styles.offlineCard}>
              <Text style={styles.offlineText}>Server unreachable at {API_URL}</Text>
              <TouchableOpacity onPress={checkHealth} style={styles.retryChip}>
                <Text style={styles.retryChipText}>Retry Connection</Text>
              </TouchableOpacity>
            </View>
          )}
          <TextInput
            placeholder="Staff Email or Mobile"
            value={email}
            onChangeText={setEmail}
            style={styles.input}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            style={styles.input}
          />
          {needs2FA && (
            <TextInput
              placeholder="2FA Code"
              value={totpCode}
              onChangeText={setTotpCode}
              keyboardType="number-pad"
              style={styles.input}
            />
          )}
          {loginError ? <Text style={styles.errMsg}>{loginError}</Text> : null}
          <TouchableOpacity onPress={login} disabled={loggingIn} style={styles.actionBtn}>
            {loggingIn ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Private Login</Text>}
          </TouchableOpacity>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      {!backendOnline && (
        <View style={styles.banner}>
          <Text style={styles.offlineText}>Offline / Server unreachable ({API_URL})</Text>
          <TouchableOpacity onPress={checkHealth} style={styles.retryChip}>
            <Text style={styles.retryChipText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerStyle: { backgroundColor: '#064e3b' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '800' },
            tabBarActiveTintColor: '#065f46',
            tabBarInactiveTintColor: '#64748b',
            tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
            tabBarStyle: { height: 64, paddingBottom: 8, paddingTop: 6 },
            tabBarIcon: ({ focused, color }) => {
              const map: Record<string, keyof typeof Ionicons.glyphMap> = {
                Orders: focused ? 'clipboard' : 'clipboard-outline',
                POS: focused ? 'calculator' : 'calculator-outline',
                Stock: focused ? 'cube' : 'cube-outline',
                Scan: focused ? 'scan' : 'scan-outline',
                Business: focused ? 'briefcase' : 'briefcase-outline'
              };
              return <Ionicons name={map[route.name] || 'ellipse-outline'} size={22} color={color} />;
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
  loginTitle: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  loginSub: { color: '#bbf7d0', fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  input: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, minHeight: 46 },
  actionBtn: { backgroundColor: '#15803d', borderRadius: 10, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900' },
  errMsg: { color: '#fecaca', fontWeight: '700', textAlign: 'center', fontSize: 13 },
  banner: {
    backgroundColor: '#b45309',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  offlineCard: {
    backgroundColor: '#991b1b',
    padding: 12,
    borderRadius: 10,
    gap: 8,
    alignItems: 'center'
  },
  offlineText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  retryChip: { backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  retryChipText: { color: '#064e3b', fontWeight: '900', fontSize: 12 }
});
