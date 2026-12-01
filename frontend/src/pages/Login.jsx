import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { Smartphone, KeyRound, ArrowRight } from 'lucide-react';

const Login = () => {
  const { requestOtp, verifyOtp, login } = useAuth();
  const { strings, storeConfig } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const redirect = new URLSearchParams(location.search).get('redirect') || '/';

  const [mode, setMode] = useState('otp'); // 'otp' | 'password'
  const [userPickedMode, setUserPickedMode] = useState(false);

  React.useEffect(() => {
    if (!userPickedMode && storeConfig?.authCapabilities && !storeConfig.authCapabilities.otpSmsEnabled) {
      setMode('password');
    }
  }, [storeConfig?.authCapabilities?.otpSmsEnabled, userPickedMode]);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await requestOtp(phone, name);
      setOtpSent(true);
      if (data.devOtp) setDevOtpHint(`Dev OTP: ${data.devOtp}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyOtp(phone, otp, name);
      navigate(redirect);
    } catch (err) {
      setError(err.response?.data?.message || 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(identifier, password);
      navigate(redirect);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-6 sm:p-8 shadow-lg space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-black text-emerald-700">{strings.brandName}</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            {storeConfig?.authCapabilities?.otpSmsEnabled ? strings.loginWithMobile : 'Sign In with Mobile & Password'}
          </p>
        </div>

        {storeConfig?.authCapabilities?.otpSmsEnabled ? (
          <div className="grid grid-cols-2 gap-2 bg-emerald-50 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => { setMode('otp'); setUserPickedMode(true); }}
              className={`min-h-[44px] rounded-lg font-bold text-sm flex items-center justify-center gap-1.5 ${
                mode === 'otp' ? 'bg-emerald-600 text-white shadow' : 'text-slate-600'
              }`}
            >
              <Smartphone className="w-4 h-4" /> Mobile OTP
            </button>
            <button
              type="button"
              onClick={() => { setMode('password'); setUserPickedMode(true); }}
              className={`min-h-[44px] rounded-lg font-bold text-sm flex items-center justify-center gap-1.5 ${
                mode === 'password' ? 'bg-emerald-600 text-white shadow' : 'text-slate-600'
              }`}
            >
              <KeyRound className="w-4 h-4" /> Password
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-emerald-50 dark:bg-slate-800 px-4 py-2.5 text-center text-xs font-bold text-emerald-800 dark:text-emerald-300">
            Secure Mobile & Password Sign-In
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 text-red-700 border border-red-200 text-sm font-bold">
            {error}
          </div>
        )}

        {mode === 'otp' ? (
          !otpSent ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">10-Digit Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter 10-digit mobile number"
                  className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Your Name (optional for returning users)</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="आपका नाम"
                  className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Sending...' : strings.sendOtp}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {devOtpHint && (
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-sm font-bold">
                  {devOtpHint}
                </div>
              )}
              <div>
                <label className="block text-sm font-bold mb-1">Enter 6-digit OTP sent to {phone}</label>
                <input
                  type="text"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-black text-xl tracking-widest text-center"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black"
              >
                {loading ? 'Verifying...' : strings.verifyOtp}
              </button>
              <button type="button" onClick={() => setOtpSent(false)} className="w-full text-sm font-bold text-emerald-700">
                Change Mobile Number
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold mb-1">Mobile or Email</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black"
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        )}

        <div className="text-center text-sm text-slate-600 pt-2 border-t">
          New customer?{' '}
          <Link to="/register" className="text-emerald-700 font-black hover:underline">
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
