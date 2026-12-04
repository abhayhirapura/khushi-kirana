import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../services/api.js';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeAuth = async () => {
      const userInfo = localStorage.getItem('userInfo');
      if (userInfo) {
        try {
          const parsed = JSON.parse(userInfo);
          const { data } = await API.get('/auth/profile');
          setUser({ ...data, token: parsed.token });
        } catch {
          // If offline, keep cached user info gracefully; if 401, clear
          if (navigator.onLine) {
            localStorage.removeItem('userInfo');
            setUser(null);
          } else {
            try {
              setUser(JSON.parse(userInfo));
            } catch {
              setUser(null);
            }
          }
        }
      }
      setLoading(false);
    };
    initializeAuth();
  }, []);

  const persistUser = (data) => {
    setUser(data);
    localStorage.setItem('userInfo', JSON.stringify(data));
    return data;
  };

  const requestOtp = async (phone, name) => {
    const { data } = await API.post('/auth/otp/request', { phone, name });
    return data;
  };

  const verifyOtp = async (phone, otp, name) => {
    const { data } = await API.post('/auth/otp/verify', { phone, otp, name });
    return persistUser(data);
  };

  const login = async (identifier, password) => {
    const payload = identifier.includes('@') ? { email: identifier, password } : { phone: identifier, password };
    const { data } = await API.post('/auth/login', payload);
    return persistUser(data);
  };

  const register = async ({ name, email, phone, password, referralCode, captchaToken }) => {
    const { data } = await API.post('/auth/register', {
      name,
      email,
      phone,
      password,
      referralCode,
      captchaToken,
      source: 'web'
    });
    return persistUser(data);
  };

  const loginWithGoogle = async (idToken, preferredLanguage = 'hi') => {
    const { data } = await API.post('/auth/google', { idToken, preferredLanguage });
    return persistUser(data);
  };

  const sendEmailVerification = async (email, captchaToken = '') => {
    const { data } = await API.post('/auth/email/send-verification', { email, captchaToken, source: 'web' });
    return data;
  };

  const verifyEmailCode = async (email, code) => {
    const { data } = await API.post('/auth/email/verify', { email, code });
    return persistUser(data);
  };

  const forgotPassword = async (email, captchaToken = '') => {
    const { data } = await API.post('/auth/password/forgot', { email, captchaToken, source: 'web' });
    return data;
  };

  const resetPassword = async ({ email, code, newPassword }) => {
    const { data } = await API.post('/auth/password/reset', { email, code, newPassword });
    return data;
  };

  const logout = async () => {
    try {
      if (user?.token) await API.post('/auth/logout');
    } catch { /* the session is cleared locally even if logout is offline */ }
    localStorage.removeItem('userInfo');
    setUser(null);
  };

  const refreshProfile = async () => {
    const { data } = await API.get('/auth/profile');
    const updated = { ...data, token: user?.token };
    return persistUser(updated);
  };

  const updateProfile = async (profileData) => {
    const { data } = await API.put('/auth/profile', profileData);
    return persistUser(data);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        requestOtp,
        verifyOtp,
        login,
        register,
        loginWithGoogle,
        sendEmailVerification,
        verifyEmailCode,
        forgotPassword,
        resetPassword,
        logout,
        refreshProfile,
        updateProfile,
        setUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
