import React, { createContext, useContext, useEffect, useState } from 'react';
import { getTranslations, SUPPORTED_LANGUAGES } from '@khushi/shared';
import API from '../services/api.js';

const StoreContext = createContext();

export const StoreProvider = ({ children }) => {
  const [lang, setLang] = useState(() => localStorage.getItem('kk_lang') || 'hi');
  const [largeText, setLargeText] = useState(() => localStorage.getItem('kk_large_text') === 'true');
  const [lowBandwidth, setLowBandwidth] = useState(() => localStorage.getItem('kk_low_bw') === 'true');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [storeConfig, setStoreConfig] = useState(null);
  const [compareIds, setCompareIds] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('kk_recent') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('kk_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('kk_large_text', String(largeText));
    document.documentElement.style.fontSize = largeText ? '18px' : '16px';
  }, [largeText]);

  useEffect(() => {
    localStorage.setItem('kk_low_bw', String(lowBandwidth));
  }, [lowBandwidth]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshStoreConfig = async () => {
    try {
      const { data } = await API.get('/orders/store-config');
      setStoreConfig(data);
      localStorage.setItem('kk_store_config', JSON.stringify(data));
    } catch {
      const cached = localStorage.getItem('kk_store_config');
      if (cached) {
        try {
          setStoreConfig(JSON.parse(cached));
        } catch {
          // ignore
        }
      }
    }
  };

  useEffect(() => {
    refreshStoreConfig();
    const apiBase = import.meta.env.VITE_API_URL || '/api';
    let es;
    try {
      es = new EventSource(`${apiBase}/events/stream?role=customer`);
      es.addEventListener('store:config', () => refreshStoreConfig());
      es.addEventListener('price:updated', () => window.dispatchEvent(new CustomEvent('kk:catalog-sync')));
      es.addEventListener('product:updated', () => window.dispatchEvent(new CustomEvent('kk:catalog-sync')));
    } catch {
      // ignore SSE failures in restricted environments
    }
    return () => {
      if (es) es.close();
    };
  }, []);

  const speakText = (text) => {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'gu' ? 'gu-IN' : lang === 'en' ? 'en-IN' : 'hi-IN';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore unsupported TTS
    }
  };

  const addRecentlyViewed = (product) => {
    if (!product?._id) return;
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((p) => p._id !== product._id);
      const next = [product, ...filtered].slice(0, 8);
      localStorage.setItem('kk_recent', JSON.stringify(next));
      return next;
    });
  };

  const toggleCompare = (productId) => {
    setCompareIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId].slice(-3)
    );
  };

  const strings = getTranslations(lang);

  return (
    <StoreContext.Provider
      value={{
        lang,
        setLang,
        languages: SUPPORTED_LANGUAGES,
        strings,
        largeText,
        setLargeText,
        lowBandwidth,
        setLowBandwidth,
        isOnline,
        storeConfig,
        refreshStoreConfig,
        recentlyViewed,
        addRecentlyViewed,
        compareIds,
        toggleCompare,
        clearCompare: () => setCompareIds([]),
        speakText
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => useContext(StoreContext);
