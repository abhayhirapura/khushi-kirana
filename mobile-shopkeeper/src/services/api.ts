import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra || {}) as Record<string, string | undefined>;
const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__;

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  extra.lanApiBaseUrl ||
  extra.apiBaseUrl ||
  (isDevRuntime ? 'http://10.0.2.2:5001/api/v1' : 'https://khushi-kirana-api.onrender.com/api/v1');

export const getApiOrigin = () => API_URL.replace(/\/api(\/v1)?\/?$/, '');

export const isNetworkFailure = (err: any): boolean => {
  if (!err) return false;
  if (!err.response) return true;
  return err.code === 'ECONNABORTED' || err.code === 'ERR_NETWORK' || err.message === 'Network Error';
};

export const formatApiError = (err: any, fallback = 'Request failed'): string => {
  if (err?.response?.data?.message) return String(err.response.data.message);
  if (isNetworkFailure(err)) {
    return `Cannot reach ${getApiOrigin()}. Check Wi-Fi and ensure server is running.`;
  }
  return err?.message ? String(err.message) : fallback;
};

const ShopkeeperAPI = axios.create({
  baseURL: API_URL,
  timeout: 65000,
  headers: {
    'Content-Type': 'application/json',
    'X-Khushi-App-Client': 'com.khushikirana.shopkeeper'
  }
});

ShopkeeperAPI.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('kk_shopkeeper_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const probeBackendHealth = async (): Promise<boolean> => {
  try {
    const res = await ShopkeeperAPI.get('/health', { timeout: 4500 });
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
};

export default ShopkeeperAPI;
