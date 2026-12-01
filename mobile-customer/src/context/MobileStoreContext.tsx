import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { getTranslations } from '@khushi/shared';
import MobileAPI, { isNetworkFailure, probeBackendHealth } from '../services/api';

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
  addToCart: (product: any, variant?: any, qtyDelta?: number) => void;
  updateQty: (productId: string, variantId: string, qty: number) => void;
  clearCart: () => void;
  wishlist: any[];
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: any) => Promise<boolean>;
  storeConfig: any;
  refreshStoreConfig: () => Promise<boolean>;
  isOffline: boolean;
  reportNetworkState: (offline: boolean) => void;
  reconnectTick: number;
}

const Ctx = createContext<StoreCtx>({} as StoreCtx);
const CART_KEY = 'kk_mobile_cart_v2';
const WISHLIST_KEY = 'kk_mobile_wishlist_v1';
const LANG_KEY = 'kk_mobile_lang_v1';

export const MobileStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState('hi');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [storeConfig, setStoreConfig] = useState<any>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [reconnectTick, setReconnectTick] = useState(0);

  const setLang = (nextLang: string) => {
    setLangState(nextLang);
    AsyncStorage.setItem(LANG_KEY, nextLang).catch(() => {});
  };

  const reportNetworkState = useCallback((offline: boolean) => {
    setIsOffline((prev) => {
      if (prev && !offline) {
        setReconnectTick((t) => t + 1);
      }
      return offline;
    });
  }, []);

  const refreshStoreConfig = useCallback(async (): Promise<boolean> => {
    try {
      const { data } = await MobileAPI.get('/orders/store-config');
      setStoreConfig(data);
      reportNetworkState(false);
      return true;
    } catch (err) {
      if (isNetworkFailure(err)) reportNetworkState(true);
      return false;
    }
  }, [reportNetworkState]);

  const refreshProfile = useCallback(async () => {
    try {
      const { data } = await MobileAPI.get('/auth/profile');
      setUser((prev: any) => {
        const merged = { ...(prev || {}), ...data };
        SecureStore.setItemAsync('kk_customer_user', JSON.stringify(merged)).catch(() => {});
        return merged;
      });
      reportNetworkState(false);
    } catch {}
  }, [reportNetworkState]);

  const refreshWishlist = useCallback(async (loggedInUser?: any) => {
    const activeUser = loggedInUser ?? user;
    if (!activeUser) return;
    try {
      const { data } = await MobileAPI.get('/wishlist');
      const items = data?.products || [];
      setWishlist(items);
      AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(items)).catch(() => {});
    } catch {}
  }, [user]);

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY).then((savedLang) => {
      if (savedLang) setLangState(savedLang);
    }).catch(() => {});
    AsyncStorage.getItem(CART_KEY).then((raw) => {
      if (raw) {
        try { setCart(JSON.parse(raw)); } catch {}
      }
    }).catch(() => {});
    AsyncStorage.getItem(WISHLIST_KEY).then((raw) => {
      if (raw) {
        try { setWishlist(JSON.parse(raw)); } catch {}
      }
    }).catch(() => {});
    SecureStore.getItemAsync('kk_customer_user').then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          setUser(parsed);
          refreshWishlist(parsed);
        } catch {}
      }
    }).catch(() => {});
    refreshStoreConfig();
  }, []);

  // Reconnection recovery when app returns to foreground or periodic retry when offline
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshStoreConfig();
      }
    });
    return () => sub.remove();
  }, [refreshStoreConfig]);

  useEffect(() => {
    if (!isOffline) return;
    const timer = setInterval(async () => {
      const ok = await probeBackendHealth();
      if (ok) {
        reportNetworkState(false);
        refreshStoreConfig();
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [isOffline, reportNetworkState, refreshStoreConfig]);

  useEffect(() => {
    AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch(() => {});
  }, [cart]);

  const setUserSession = async (data: any) => {
    if (data?.token) {
      await SecureStore.setItemAsync('kk_customer_token', data.token);
    }
    await SecureStore.setItemAsync('kk_customer_user', JSON.stringify(data));
    setUser(data);
    await refreshWishlist(data);
  };

  const logout = async () => {
    try {
      await MobileAPI.post('/auth/logout');
    } catch {}
    await SecureStore.deleteItemAsync('kk_customer_token');
    await SecureStore.deleteItemAsync('kk_customer_user');
    setUser(null);
  };

  const addToCart = (product: any, variant?: any, qtyDelta = 1) => {
    const v = variant || product.variants?.[0];
    const variantId = String(v?._id || 'default');
    const variantLabel = v?.label || 'Standard';
    const unitPricePaise =
      v?.sellingPricePaise ??
      product.sellingPricePaise ??
      Math.round(Number(v?.price ?? product.price ?? 0) * 100);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.product._id === product._id && c.variantId === variantId);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.max(1, next[idx].quantity + qtyDelta) };
        return next;
      }
      return [...prev, { product, variantId, variantLabel, unitPricePaise, quantity: Math.max(1, qtyDelta) }];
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

  const isWishlisted = useCallback(
    (productId: string) => wishlist.some((p) => String(p._id) === String(productId)),
    [wishlist]
  );

  const toggleWishlist = async (product: any): Promise<boolean> => {
    const exists = isWishlisted(product._id);
    if (user) {
      try {
        const { data } = exists
          ? await MobileAPI.delete(`/wishlist/${product._id}`)
          : await MobileAPI.post('/wishlist', { productId: product._id });
        const nextList = data?.products || [];
        setWishlist(nextList);
        AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(nextList)).catch(() => {});
        return !exists;
      } catch {}
    }
    const nextList = exists
      ? wishlist.filter((p) => String(p._id) !== String(product._id))
      : [product, ...wishlist];
    setWishlist(nextList);
    AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(nextList)).catch(() => {});
    return !exists;
  };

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
        wishlist,
        isWishlisted,
        toggleWishlist,
        storeConfig,
        refreshStoreConfig,
        isOffline,
        reportNetworkState,
        reconnectTick
      }}
    >
      {children}
    </Ctx.Provider>
  );
};

export const useMobileStore = () => useContext(Ctx);
