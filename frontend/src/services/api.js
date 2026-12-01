import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Attach customer JWT token automatically
API.interceptors.request.use((config) => {
  const userInfo = localStorage.getItem('userInfo');
  if (userInfo) {
    try {
      const { token } = JSON.parse(userInfo);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return config;
}, (error) => Promise.reject(error));

// Retry idempotent GET requests automatically on slow/flaky rural internet
API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const cfg = error.config;
    const isRetryable =
      cfg &&
      String(cfg.method || '').toLowerCase() === 'get' &&
      (!error.response || error.response.status >= 500 || error.code === 'ECONNABORTED');
    if (isRetryable && (cfg.__retryCount || 0) < 2) {
      cfg.__retryCount = (cfg.__retryCount || 0) + 1;
      await new Promise((r) => setTimeout(r, 400 * cfg.__retryCount));
      return API(cfg);
    }
    return Promise.reject(error);
  }
);

export default API;
