import axios from 'axios';

const AdminAPI = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 65000,
  headers: { 'Content-Type': 'application/json' }
});

AdminAPI.interceptors.request.use((config) => {
  const raw = localStorage.getItem('kk_admin_session');
  if (raw) {
    try {
      const { token } = JSON.parse(raw);
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } catch {
      // ignore
    }
  }
  return config;
});

export default AdminAPI;
