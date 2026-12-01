import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { getTranslations } from '@khushi/shared';
import MobileAPI from '../services/api';

export interface CartEntry {
  product: any;
  variantId: string;
  variantLabel: string;
  unitPricePaise: number;
  quantity: number;
}

interface StoreCtx {
  lang: string;
  setLang: (l: string) => void;
  strings: any;
  lowBandwidth: boolean;
  setLowBandwidth: (v: boolean) => void;
  user: any;
  setUserSession: (data: any) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
  cart: CartEntry[];
  addToCart: (product: any, variant?: any) => void;
  updateQty: (productId: string, variantId: string, qty: number) => void;
  clearCart: () => void;
  storeConfig: any;
  refreshStoreConfig: () => Promise<void>;
}

const Ctx = createContext<StoreCtx>({} as StoreCtx);
const CART_KEY = 'kk_mobile_cart_v2';

export const MobileStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState('hi');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [storeConfig, setStoreConfig] = useState<any>(null);

  const refreshStoreConfig = async () => {
    try {
      const { data } = await MobileAPI.get('/orders/store-config');
      setStoreConfig(data);
    } catch {}
  };

  const refreshProfile = async () => {
    try {
      const { data } = await MobileAPI.get('/auth/profile');
      const merged = { ...(user || {}), ...data };
      await SecureStore.setItemAsync('kk_customer_user', JSON.stringify(merged));
      setUser(merged);
    } catch {}
  };

  useEffect(() => {
    AsyncStorage.getItem(CART_KEY).then((raw) => {
      if (raw) {
        try { setCart(JSON.parse(raw)); } catch {}
      }
    });
    SecureStore.getItemAsync('kk_customer_user').then((raw) => {
      if (raw) {
        try { setUser(JSON.parse(raw)); } catch {}
      }
    });
    refreshStoreConfig();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch(() => {});
  }, [cart]);

  const setUserSession = async (data: any) => {
    if (data?.token) {
      await SecureStore.setItemAsync('kk_customer_token', data.token);
    }
    await SecureStore.setItemAsync('kk_customer_user', JSON.stringify(data));
    setUser(data);
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync('kk_customer_token');
    await SecureStore.deleteItemAsync('kk_customer_user');
    setUser(null);
  };

  const addToCart = (product: any, variant?: any) => {
    const v = variant || product.variants?.[0];
    const variantId = String(v?._id || 'default');
    const variantLabel = v?.label || 'Standard';
    const unitPricePaise = v?.sellingPricePaise ?? product.sellingPricePaise;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.product._id === product._id && c.variantId === variantId);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { product, variantId, variantLabel, unitPricePaise, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, variantId: string, qty: number) => {
    setCart((prev) =>
      qty <= 0
        ? prev.filter((c) => !(c.product._id === productId && c.variantId === variantId))
        : prev.map((c) => (c.product._id === productId && c.variantId === variantId ? { ...c, quantity: qty } : c))
    );
  };

  const clearCart = () => setCart([]);

  return (
    <Ctx.Provider
      value={{
        lang,
        setLang,
        strings: getTranslations(lang),
        lowBandwidth,
        setLowBandwidth,
        user,
        setUserSession,
        refreshProfile,
        logout,
        cart,
        addToCart,
        updateQty,
        clearCart,
        storeConfig,
        refreshStoreConfig
      }}
    >
      {children}
    </Ctx.Provider>
  );
};

export const useMobileStore = () => useContext(Ctx);
