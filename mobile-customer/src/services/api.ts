import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra || {}) as Record<string, string | undefined>;
const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__;

// Prefer explicit build-time EXPO_PUBLIC_API_URL (set by sync-mobile-lan.mjs or build-production-android.sh).
// Production (-PprodRelease=true) falls back strictly to HTTPS extra.apiBaseUrl.
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  extra.lanApiBaseUrl ||
  extra.apiBaseUrl ||
  (isDevRuntime ? 'http://10.0.2.2:5001/api/v1' : 'https://khushi-kirana-api.onrender.com/api/v1');

export const getApiOrigin = () => API_URL.replace(/\/api(\/v1)?\/?$/, '');

export const resolveMobileImageUri = (uri?: string | null): string => {
  if (!uri) return '';
  let normalized = String(uri).trim();
  // Built-in React Native <Image> does not render SVG natively; use crisp raster PNG mirror served by backend
  if (/^\/?images\/.+\.svg$/i.test(normalized)) {
    normalized = normalized.replace(/\.svg$/i, '.png');
  }
  if (/^https?:\/\//i.test(normalized)) {
    return normalized;
  }
  const pathPart = normalized.startsWith('/') ? normalized : `/${normalized}`;
  return `${getApiOrigin()}${pathPart}`;
};

export const isNetworkFailure = (err: any): boolean => {
  if (!err) return false;
  if (!err.response) return true;
  return err.code === 'ECONNABORTED' || err.code === 'ERR_NETWORK' || err.message === 'Network Error';
};

export const formatApiError = (err: any, fallback = 'Something went wrong'): string => {
  if (err?.response?.data?.message) return String(err.response.data.message);
  if (isNetworkFailure(err)) {
    return `Cannot reach ${getApiOrigin()}. Check Wi-Fi and ensure server is running.`;
  }
  return err?.message ? String(err.message) : fallback;
};

const MobileAPI = axios.create({
  baseURL: API_URL,
  timeout: 65000,
  headers: {
    'Content-Type': 'application/json',
    'X-Khushi-App-Client': 'com.khushikirana.customer'
  }
});

MobileAPI.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('kk_customer_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const probeBackendHealth = async (): Promise<boolean> => {
  try {
    const res = await MobileAPI.get('/health', { timeout: 4500 });
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
};

function rightRotate(value: number, amount: number): number {
  return (value >>> amount) | (value << (32 - amount));
}

/**
 * Pure-JS SHA-256 hex digest compatible with Hermes without native crypto dependencies.
 */
export function sha256Hex(asciiInput: string): string {
  const bytes = unescape(encodeURIComponent(asciiInput));
  const words: number[] = [];
  const asciiBitLength = bytes.length * 8;

  const hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  for (let i = 0; i < bytes.length; i++) {
    words[i >> 2] = (words[i >> 2] || 0) | ((bytes.charCodeAt(i) & 0xff) << ((3 - (i % 4)) * 8));
  }
  words[bytes.length >> 2] = (words[bytes.length >> 2] || 0) | (0x80 << ((3 - (bytes.length % 4)) * 8));
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 16;
  while (words.length < paddedLen) words.push(0);
  words[paddedLen - 2] = Math.floor(asciiBitLength / 0x100000000);
  words[paddedLen - 1] = asciiBitLength >>> 0;

  for (let j = 0; j < words.length; j += 16) {
    const w = words.slice(j, j + 16);
    for (let i = 16; i < 64; i++) {
      const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i++) {
      const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i] + w[i]) | 0;
      const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }
    hash[0] = (hash[0] + a) | 0;
    hash[1] = (hash[1] + b) | 0;
    hash[2] = (hash[2] + c) | 0;
    hash[3] = (hash[3] + d) | 0;
    hash[4] = (hash[4] + e) | 0;
    hash[5] = (hash[5] + f) | 0;
    hash[6] = (hash[6] + g) | 0;
    hash[7] = (hash[7] + h) | 0;
  }

  return hash.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

export async function solveMobileChallenge(
  action: 'register' | 'send_email_verification' | 'forgot_password' | 'checkout'
): Promise<{ challengeToken: string; solution: string }> {
  const { data } = await MobileAPI.post('/auth/client-challenge', { action });
  const prefix = String(data?.prefix || '000');
  const nonce = String(data?.nonce || '');
  let counter = 0;
  while (counter < 200000) {
    const candidate = String(counter);
    if (sha256Hex(`${nonce}:${action}:${candidate}`).startsWith(prefix)) {
      return { challengeToken: data.challengeToken, solution: candidate };
    }
    counter++;
    if (counter % 2000 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  throw new Error('Unable to complete security verification challenge. Please retry.');
}

export default MobileAPI;
