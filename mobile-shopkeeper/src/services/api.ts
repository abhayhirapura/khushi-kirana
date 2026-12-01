import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra?.apiBaseUrl as string) ||
  'http://10.0.2.2:5001/api/v1';

const ShopkeeperAPI = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' }
});

ShopkeeperAPI.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('kk_shopkeeper_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default ShopkeeperAPI;
