import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const DEFAULT_DEV_API = 'http://10.0.2.2:5001/api/v1';
const DEFAULT_PROD_API = (Constants.expoConfig?.extra?.apiBaseUrl as string) || 'https://api.khushikirana.in/api/v1';
const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__;

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (isDevRuntime ? DEFAULT_DEV_API : DEFAULT_PROD_API);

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
