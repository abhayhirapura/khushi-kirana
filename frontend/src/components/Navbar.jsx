import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import API from '../services/api.js';
import { BUSINESS_CONTACT, buildTelUrl } from '@khushi/shared';
import {
  ShoppingBasket,
  Search,
  User,
  LogOut,
  History,
  Heart,
  Mic,
  MicOff,
  Sparkles,
  Phone,
  WifiOff,
  Type,
  Zap,
  Globe
} from 'lucide-react';

const Navbar = ({ setSearchQuery, onOpenAssistant }) => {
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const {
    lang,
    setLang,
    languages,
    strings,
    largeText,
    setLargeText,
    lowBandwidth,
    setLowBandwidth,
    isOnline,
    storeConfig
  } = useStore();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setSuggestions([]);
  }, [location.pathname]);

  useEffect(() => {
    if (!searchVal.trim() || searchVal.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await API.get('/products/suggestions', { params: { q: searchVal } });
        setSuggestions(data || []);
      } catch {
        setSuggestions([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchVal]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSuggestions([]);
    if (setSearchQuery) {
      setSearchQuery(searchVal);
      navigate('/');
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setSearchVal(val);
    if (setSearchQuery) setSearchQuery(val);
  };

  const toggleVoiceSearch = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice search is not supported in this browser. You can type in Hindi, Gujarati, Hinglish, or English.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = lang === 'gu' ? 'gu-IN' : lang === 'en' ? 'en-IN' : 'hi-IN';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript || '';
      setSearchVal(spoken);
      if (setSearchQuery) setSearchQuery(spoken);
      setListening(false);
      navigate('/');
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b-2 border-emerald-100 dark:border-slate-800 shadow-sm">
      {!isOnline && (
        <div className="bg-amber-600 text-white text-center py-2 px-4 text-sm font-bold flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4" />
          <span>{strings.offlineNotice}</span>
        </div>
      )}

      {/* Top Accessibility & Language Bar */}
      <div className="bg-emerald-700 text-white text-xs py-1.5 px-3 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold">
            <span className="bg-white/15 px-2.5 py-0.5 rounded-full">{strings.pickupBadge}</span>
            <span className="hidden sm:inline text-emerald-100">
              {storeConfig?.deliveryConfig?.enabled ? `• ${strings.deliveryAvailable}` : `• ${strings.deliveryOff}`}
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Language Switcher */}
            <div className="flex items-center gap-1 bg-emerald-800/80 rounded-lg px-2 py-1">
              <Globe className="w-3.5 h-3.5 text-emerald-200" />
              <select
                aria-label={strings.language}
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setLargeText(!largeText)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition min-h-[32px] ${
                largeText ? 'bg-white text-emerald-800' : 'bg-emerald-800/80 text-white hover:bg-emerald-600'
              }`}
              title={strings.largeText}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{strings.largeText}</span>
            </button>

            <button
              type="button"
              onClick={() => setLowBandwidth(!lowBandwidth)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition min-h-[32px] ${
                lowBandwidth ? 'bg-amber-300 text-slate-900' : 'bg-emerald-800/80 text-white hover:bg-emerald-600'
              }`}
              title={strings.lowBandwidth}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{strings.lowBandwidth}</span>
            </button>

            <a
              href={buildTelUrl(storeConfig?.phone || BUSINESS_CONTACT.phone)}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-800/80 hover:bg-emerald-600 font-bold"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{storeConfig?.phone || BUSINESS_CONTACT.phone}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 shrink-0 min-h-[48px]">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xl shadow">
              ख
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-black text-emerald-700 dark:text-emerald-400 block leading-none">
                {storeConfig?.storeName || strings.brandName}
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {[storeConfig?.address?.villageOrTown || storeConfig?.address?.city, storeConfig?.address?.district].filter(Boolean).join(', ') || 'Direct Kirana Store'}
              </span>
            </div>
          </Link>

          {/* Search Bar + Voice Button */}
          <form onSubmit={handleSearchSubmit} className="order-3 md:order-2 w-full md:flex-1 md:max-w-xl relative">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  aria-label={strings.searchPlaceholder}
                  placeholder={strings.searchPlaceholder}
                  value={searchVal}
                  onChange={handleInputChange}
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-emerald-50/40 dark:bg-slate-900 text-slate-900 dark:text-white font-medium focus:outline-none focus:border-emerald-600"
                />
                <Search className="w-5 h-5 absolute left-3.5 top-3.5 text-emerald-600" />
              </div>
              <button
                type="button"
                onClick={toggleVoiceSearch}
                aria-label={strings.voiceSearch}
                title={strings.voiceSearch}
                className={`min-h-[48px] min-w-[48px] px-3 rounded-xl font-bold flex items-center justify-center gap-1.5 border-2 transition ${
                  listening
                    ? 'bg-red-600 text-white border-red-600 animate-pulse'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                <span className="hidden lg:inline text-sm">{listening ? strings.listening : strings.voiceSearch}</span>
              </button>
            </div>

            {suggestions.length > 0 && (
              <div className="absolute left-0 right-14 mt-1 bg-white dark:bg-slate-900 border-2 border-emerald-100 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                {suggestions.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => {
                      setSuggestions([]);
                      navigate(`/products/${s._id}`);
                    }}
                    className="w-full px-4 py-3 text-left flex items-center justify-between hover:bg-emerald-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-b-0 min-h-[48px]"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-100">{s.name}</span>
                    <span className="font-black text-emerald-700">₹{s.price}</span>
                  </button>
                ))}
              </div>
            )}
          </form>

          {/* Actions */}
          <div className="order-2 md:order-3 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAssistant}
              className="min-h-[48px] px-3 sm:px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-2 border-emerald-200 font-bold text-sm flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span className="hidden sm:inline">{strings.aiAssistant}</span>
            </button>

            <ThemeToggle />

            <Link
              to="/cart"
              className="relative min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-2 shadow-sm"
            >
              <ShoppingBasket className="w-5 h-5" />
              <span className="hidden sm:inline text-sm">{strings.cart}</span>
              {cartCount > 0 && (
                <span className="px-2 py-0.5 text-xs font-black bg-amber-400 text-slate-900 rounded-full">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="min-h-[48px] px-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 flex items-center gap-2 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <User className="w-5 h-5 text-emerald-600" />
                  <span className="hidden sm:inline">{user.name?.split(' ')[0]}</span>
                </button>
                {dropdownOpen && (
                  <>
                    <div onClick={() => setDropdownOpen(false)} className="fixed inset-0 z-10" />
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl shadow-xl py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 z-20">
                      <Link
                        to="/profile"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center px-4 py-3 text-sm font-bold hover:bg-emerald-50 dark:hover:bg-slate-800"
                      >
                        <User className="w-4 h-4 mr-3 text-emerald-600" />
                        {strings.profileLink}
                      </Link>
                      <Link
                        to="/profile?tab=orders"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center px-4 py-3 text-sm font-bold hover:bg-emerald-50 dark:hover:bg-slate-800"
                      >
                        <History className="w-4 h-4 mr-3 text-emerald-600" />
                        {strings.myOrders}
                      </Link>
                      <Link
                        to="/profile?tab=wishlist"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center px-4 py-3 text-sm font-bold hover:bg-emerald-50 dark:hover:bg-slate-800"
                      >
                        <Heart className="w-4 h-4 mr-3 text-red-500" />
                        {strings.wishlistLink}
                      </Link>
                      <hr className="my-1 border-slate-100 dark:border-slate-800" />
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setDropdownOpen(false);
                          navigate('/');
                        }}
                        className="flex w-full items-center px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 dark:hover:bg-slate-800"
                      >
                        <LogOut className="w-4 h-4 mr-3" />
                        {strings.logoutBtn}
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="min-h-[48px] px-4 rounded-xl border-2 border-emerald-600 text-emerald-700 dark:text-emerald-400 font-bold text-sm flex items-center"
              >
                {strings.loginBtn}
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
