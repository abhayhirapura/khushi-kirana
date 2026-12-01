import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext.jsx';
import API from '../services/api.js';

const CartContext = createContext();
const LOCAL_CART_KEY = 'kk_offline_cart_v2';

function readLocalCart() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_CART_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeLocalCart(items) {
  try {
    localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState(() => readLocalCart());
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    writeLocalCart(cartItems);
  }, [cartItems]);

  // Sync guest local cart into server cart on login, then fetch authoritative server cart
  useEffect(() => {
    if (user) {
      syncLocalAndFetch();
      fetchWishlist();
    }
  }, [user?._id]);

  const syncLocalAndFetch = async () => {
    try {
      setLoading(true);
      const localItems = readLocalCart();
      if (localItems.length > 0 && navigator.onLine) {
        const { data: serverCart } = await API.get('/cart');
        if (!serverCart?.items?.length) {
          for (const it of localItems) {
            if (it.product?._id) {
              await API.post('/cart', {
                productId: it.product._id,
                variantId: it.variantId,
                quantity: it.quantity
              });
            }
          }
        }
      }
      await fetchCart();
    } catch {
      // keep local cart safely on network failure
    } finally {
      setLoading(false);
    }
  };

  const fetchCart = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data } = await API.get('/cart');
      setCartItems(data.items || []);
    } catch {
      // retain cached local cart on slow/offline network
    } finally {
      setLoading(false);
    }
  };

  const fetchWishlist = async () => {
    if (!user) return;
    try {
      const { data } = await API.get('/wishlist');
      setWishlist(data.products || []);
    } catch {
      // ignore offline
    }
  };

  const addToCart = async (product, quantity = 1, variant = null) => {
    const chosenVariant = variant || product.variants?.[0] || null;
    const variantId = chosenVariant?._id || 'default';
    const variantLabel = chosenVariant?.label || 'Standard';
    const unitPricePaise = chosenVariant?.sellingPricePaise ?? product.sellingPricePaise;
    const mrpPaise = chosenVariant?.mrpPaise ?? product.mrpPaise;
    const baseUnitQtyPerItem = chosenVariant?.baseUnitQty ?? 1;

    // Optimistic synchronous local persistence (safe against instant reload or offline)
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (it) => it.product?._id === product._id && (it.variantId || 'default') === String(variantId)
      );
      let next;
      if (idx > -1) {
        next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
      } else {
        next = [
          ...prev,
          {
            product,
            variantId,
            variantLabel,
            unitPricePaise,
            mrpPaise,
            baseUnitQtyPerItem,
            quantity
          }
        ];
      }
      writeLocalCart(next);
      return next;
    });

    if (user && navigator.onLine) {
      try {
        const { data } = await API.post('/cart', {
          productId: product._id,
          variantId,
          quantity
        });
        setCartItems(data.items || []);
      } catch {
        // local cart preserved
      }
    }
    return true;
  };

  const updateCartItem = async (productId, quantity, variantId = 'default') => {
    if (quantity < 1) return removeFromCart(productId, variantId);
    setCartItems((prev) =>
      prev.map((it) =>
        it.product?._id === productId && (it.variantId || 'default') === String(variantId)
          ? { ...it, quantity }
          : it
      )
    );
    if (user && navigator.onLine) {
      try {
        const { data } = await API.put(`/cart/${productId}?variantId=${variantId}`, { quantity, variantId });
        setCartItems(data.items || []);
      } catch {
        // preserve local state
      }
    }
  };

  const removeFromCart = async (productId, variantId = 'default') => {
    setCartItems((prev) =>
      prev.filter(
        (it) => !(it.product?._id === productId && (it.variantId || 'default') === String(variantId))
      )
    );
    if (user && navigator.onLine) {
      try {
        const { data } = await API.delete(`/cart/${productId}?variantId=${variantId}`);
        setCartItems(data.items || []);
      } catch {
        // preserve local state
      }
    }
  };

  const clearCart = async () => {
    setCartItems([]);
    writeLocalCart([]);
    if (user && navigator.onLine) {
      try {
        await API.post('/cart/clear');
      } catch {
        // ignore
      }
    }
  };

  const toggleWishlist = async (product) => {
    if (!user) return false;
    const isFav = wishlist.some((item) => item._id === product._id);
    try {
      if (isFav) {
        const { data } = await API.delete(`/wishlist/${product._id}`);
        setWishlist(data.products || []);
      } else {
        const { data } = await API.post('/wishlist', { productId: product._id });
        setWishlist(data.products || []);
      }
      return true;
    } catch {
      return false;
    }
  };

  const isInWishlist = (productId) => wishlist.some((item) => item._id === productId);

  const getSubtotalPaise = () =>
    cartItems.reduce((total, item) => {
      if (!item.product) return total;
      const unitPaise = item.unitPricePaise ?? item.product.sellingPricePaise ?? Math.round((item.product.price || 0) * 100);
      return total + unitPaise * item.quantity;
    }, 0);

  const getMrpSavingsPaise = () =>
    cartItems.reduce((total, item) => {
      if (!item.product) return total;
      const mrp = item.mrpPaise ?? item.product.mrpPaise ?? 0;
      const sell = item.unitPricePaise ?? item.product.sellingPricePaise ?? 0;
      return mrp > sell ? total + (mrp - sell) * item.quantity : total;
    }, 0);

  const cartCount = cartItems.reduce((count, item) => count + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        wishlist,
        loading,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearCart,
        toggleWishlist,
        isInWishlist,
        cartCount,
        getSubtotalPaise,
        getMrpSavingsPaise,
        getSubtotal: () => getSubtotalPaise() / 100,
        refreshCart: fetchCart
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
