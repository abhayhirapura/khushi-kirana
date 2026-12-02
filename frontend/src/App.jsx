import React, { useState, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { Home as HomeIcon, ShoppingBasket, Sparkles, Package, Phone } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { CartProvider, useCart } from './context/CartContext.jsx';
import { StoreProvider, useStore } from './context/StoreContext.jsx';
import { BUSINESS_CONTACT, buildTelUrl } from '@khushi/shared';

import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AiShoppingAssistantDrawer from './components/AiShoppingAssistantDrawer.jsx';
import Home from './pages/Home.jsx';

import './App.css';

const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ProductDetail = lazy(() => import('./pages/ProductDetail.jsx'));
const Cart = lazy(() => import('./pages/Cart.jsx'));
const Checkout = lazy(() => import('./pages/Checkout.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const OrderTracking = lazy(() => import('./pages/OrderTracking.jsx'));
const PrivacyPolicyPage = lazy(() => import('./pages/LegalPages.jsx').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsOfServicePage = lazy(() => import('./pages/LegalPages.jsx').then((m) => ({ default: m.TermsOfServicePage })));

function MobileBottomNav({ onOpenAssistant }) {
  const { cartCount, getSubtotalPaise } = useCart();
  const { user } = useAuth();
  const { strings, storeConfig } = useStore();
  const location = useLocation();
  const subtotalPaise = getSubtotalPaise();

  return (
    <>
      {cartCount > 0 && !['/cart', '/checkout'].includes(location.pathname) && (
        <div className="md:hidden fixed bottom-16 left-3 right-3 z-30">
          <Link
            to="/cart"
            className="flex items-center justify-between bg-emerald-700 text-white px-4 py-3 rounded-2xl shadow-lg font-black text-sm min-h-[48px]"
          >
            <span>{cartCount} {strings.cart} • ₹{(subtotalPaise / 100).toFixed(0)}</span>
            <span className="bg-white text-emerald-800 px-3 py-1 rounded-xl text-xs">{strings.checkout} →</span>
          </Link>
        </div>
      )}

      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-slate-950 border-t-2 border-emerald-100 dark:border-slate-800 grid grid-cols-5 h-16 text-[11px] font-bold"
      >
        <Link to="/" className={`flex flex-col items-center justify-center gap-0.5 ${location.pathname === '/' ? 'text-emerald-700' : 'text-slate-600'}`}>
          <HomeIcon className="w-5 h-5" />
          <span className="truncate max-w-[64px]">{strings.allItems}</span>
        </Link>
        <button type="button" onClick={onOpenAssistant} className="flex flex-col items-center justify-center gap-0.5 text-slate-600">
          <Sparkles className="w-5 h-5 text-emerald-600" />
          <span className="truncate max-w-[64px]">{strings.aiAssistant}</span>
        </button>
        <Link to="/cart" className={`relative flex flex-col items-center justify-center gap-0.5 ${location.pathname === '/cart' ? 'text-emerald-700' : 'text-slate-600'}`}>
          <ShoppingBasket className="w-5 h-5" />
          <span className="truncate max-w-[64px]">{strings.cart} ({cartCount})</span>
        </Link>
        <Link to={user ? '/profile?tab=orders' : '/login'} className={`flex flex-col items-center justify-center gap-0.5 ${location.pathname.startsWith('/orders') || location.pathname === '/profile' ? 'text-emerald-700' : 'text-slate-600'}`}>
          <Package className="w-5 h-5" />
          <span className="truncate max-w-[64px]">{strings.myOrders}</span>
        </Link>
        <a
          href={buildTelUrl(storeConfig?.phone || BUSINESS_CONTACT.phone)}
          className="flex flex-col items-center justify-center gap-0.5 text-emerald-700"
        >
          <Phone className="w-5 h-5" />
          <span>Call</span>
        </a>
      </nav>
    </>
  );
}

function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [assistantOpen, setAssistantOpen] = useState(false);

  return (
    <ThemeProvider>
      <StoreProvider>
        <AuthProvider>
          <CartProvider>
            <Router>
              <div className="flex flex-col min-h-screen overflow-x-hidden pb-16 md:pb-0 bg-emerald-50/25 dark:bg-darkBg text-slate-900 dark:text-slate-100">
                <Navbar setSearchQuery={setSearchQuery} onOpenAssistant={() => setAssistantOpen(true)} />

                <main className="flex-grow">
                  <Suspense fallback={<div className="p-10 text-center font-bold text-emerald-700">लोड हो रहा है... (Loading)</div>}>
                    <Routes>
                      <Route path="/" element={<Home searchQuery={searchQuery} onOpenAssistant={() => setAssistantOpen(true)} />} />
                      <Route path="/login" element={<Login />} />
                      <Route path="/register" element={<Register />} />
                      <Route path="/products/:id" element={<ProductDetail />} />
                      <Route path="/cart" element={<Cart />} />
                      <Route path="/checkout" element={<Checkout />} />
                      <Route path="/privacy" element={<PrivacyPolicyPage />} />
                      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                      <Route path="/terms" element={<TermsOfServicePage />} />
                      <Route path="/terms-of-service" element={<TermsOfServicePage />} />

                      <Route
                        path="/profile"
                        element={
                          <ProtectedRoute>
                            <Profile />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/orders/:id/tracking"
                        element={
                          <ProtectedRoute>
                            <OrderTracking />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                </main>

                <Footer />
                <MobileBottomNav onOpenAssistant={() => setAssistantOpen(true)} />
                <AiShoppingAssistantDrawer open={assistantOpen} onClose={() => setAssistantOpen(false)} />
              </div>
            </Router>
          </CartProvider>
        </AuthProvider>
      </StoreProvider>
    </ThemeProvider>
  );
}

export default App;
