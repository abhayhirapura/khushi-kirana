import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import GoogleSignInButton from '../components/GoogleSignInButton.jsx';
import TurnstileWidget from '../components/TurnstileWidget.jsx';
import { Smartphone, KeyRound, Mail, ArrowRight, ShieldCheck } from 'lucide-react';

const Login = () => {
  const {
    requestOtp,
    verifyOtp,
    login,
    loginWithGoogle,
    forgotPassword,
    resetPassword,
    sendEmailVerification,
    verifyEmailCode
  } = useAuth();
  const { strings, storeConfig, lang } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const redirect = new URLSearchParams(location.search).get('redirect') || '/';

  const otpSmsEnabled = Boolean(storeConfig?.authCapabilities?.otpSmsEnabled);
  const googleClientId = storeConfig?.authCapabilities?.googleWebClientId || import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || '';
  const turnstileSiteKey = storeConfig?.securityCapabilities?.turnstileSiteKey || import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

  const [mode, setMode] = useState('password'); // 'password' | 'otp' | 'forgot' | 'verify_email'
  const [userPickedMode, setUserPickedMode] = useState(false);

  React.useEffect(() => {
    if (!userPickedMode) {
      setMode(otpSmsEnabled ? 'otp' : 'password');
    }
  }, [otpSmsEnabled, userPickedMode]);

  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [emailVerifyCode, setEmailVerifyCode] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogleCredential = async (idToken) => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle(idToken, lang || 'hi');
      navigate(redirect);
    } catch (err) {
      setError(err.response?.data?.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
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
    setInfoMsg('');
    setLoading(true);
    try {
      const loggedIn = await login(identifier, password);
      if (loggedIn && !loggedIn.contactVerified && loggedIn.email) {
        setMode('verify_email');
        setInfoMsg(strings.unverifiedOrderNotice || 'Please verify your email to place orders.');
        return;
      }
      navigate(redirect);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetCode = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await forgotPassword(identifier, captchaToken);
      setResetSent(true);
      setInfoMsg(res.devResetCode ? `${res.message} (Dev Code: ${res.devResetCode})` : res.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send password reset email');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await resetPassword({ email: identifier, code: resetCode, newPassword });
      setInfoMsg(res.message);
      setMode('password');
      setPassword('');
      setResetSent(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyEmailCode(identifier, emailVerifyCode);
      navigate(redirect);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid verification code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-6 sm:p-8 shadow-lg space-y-5">
        <div className="text-center">
          <h1 className="text-2xl font-black text-emerald-700">{strings.brandName}</h1>
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300 mt-1">{strings.authTitle || 'Sign In / Create Account'}</p>
          <p className="text-xs text-slate-500 mt-0.5">{strings.authSubtitle || 'Google, Email & Password, or Mobile OTP'}</p>
        </div>

        {/* Method 1: Continue with Google */}
        <div className="space-y-2">
          <GoogleSignInButton
            clientId={googleClientId}
            label={strings.continueWithGoogle || 'Continue with Google'}
            onCredential={handleGoogleCredential}
            onError={(msg) => setError(msg)}
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
          <span>OR</span>
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
        </div>

        {/* Method Tabs: Email & Password | Mobile OTP */}
        <div className="grid grid-cols-2 gap-2 bg-emerald-50 dark:bg-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => { setMode('password'); setUserPickedMode(true); setError(''); }}
            className={`min-h-[44px] rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
              mode === 'password' || mode === 'forgot' || mode === 'verify_email'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Mail className="w-4 h-4" /> {strings.emailPasswordTab || 'Email & Password'}
          </button>
          <button
            type="button"
            onClick={() => { setMode('otp'); setUserPickedMode(true); setError(''); }}
            className={`min-h-[44px] rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
              mode === 'otp'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Smartphone className="w-4 h-4" /> {strings.mobileOtpTab || 'Mobile OTP'}
          </button>
        </div>

        {infoMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold">
            {infoMsg}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-red-50 text-red-700 border border-red-200 text-sm font-bold">
            {error}
          </div>
        )}

        {mode === 'otp' && !otpSmsEnabled && (
          <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 text-amber-900 space-y-2 text-xs font-bold">
            <p>{strings.smsUnavailableNotice}</p>
            <button
              type="button"
              onClick={() => { setMode('password'); setUserPickedMode(true); }}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white font-black text-xs"
            >
              {strings.emailPasswordTab || 'Use Email & Password'}
            </button>
          </div>
        )}

        {mode === 'otp' && otpSmsEnabled && (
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
                <label className="block text-sm font-bold mb-1">Your Name (for new users)</label>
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
              <button type="button" onClick={() => setOtpSent(false)} className="w-full text-xs font-bold text-slate-500 underline">
                Change Mobile Number
              </button>
            </form>
          )
        )}

        {mode === 'password' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold mb-1">Email or 10-digit Mobile</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or 98XXXXXXXX"
                className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium"
              />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loading ? 'Signing in...' : strings.loginBtn}</span>
            </button>
            <div className="flex items-center justify-between text-xs font-bold">
              <button
                type="button"
                onClick={() => { setMode('forgot'); setError(''); setInfoMsg(''); }}
                className="text-emerald-700 underline"
              >
                {strings.forgotPassword || 'Forgot Password?'}
              </button>
              <button
                type="button"
                onClick={() => { setMode('verify_email'); setError(''); }}
                className="text-slate-600 underline"
              >
                {strings.verifyEmailBtn || 'Verify Email Code'}
              </button>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={resetSent ? handleConfirmReset : handleSendResetCode} className="space-y-3">
            <div>
              <label className="block text-sm font-bold mb-1">Registered Email Address</label>
              <input
                type="email"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com"
                className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 bg-white font-medium"
              />
            </div>
            {!resetSent && <TurnstileWidget siteKey={turnstileSiteKey} onVerify={setCaptchaToken} />}
            {resetSent && (
              <>
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="6-digit Reset Code"
                  className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-black tracking-widest text-center"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 8 chars)"
                  className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-medium"
                />
              </>
            )}
            <button type="submit" disabled={loading} className="w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-black">
              {loading ? 'Please wait...' : (resetSent ? 'Reset Password' : 'Send Reset Code to Email')}
            </button>
            <button type="button" onClick={() => setMode('password')} className="w-full text-xs font-bold text-slate-500 underline">
              Back to Login
            </button>
          </form>
        )}

        {mode === 'verify_email' && (
          <form onSubmit={handleVerifyEmail} className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 p-3 rounded-xl">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{strings.verifyEmailTitle || 'Verify Your Email Code'}</span>
            </div>
            <input
              type="email"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Your Email Address"
              className="w-full min-h-[46px] px-4 rounded-xl border-2 border-emerald-200"
            />
            <input
              type="text"
              required
              value={emailVerifyCode}
              onChange={(e) => setEmailVerifyCode(e.target.value)}
              placeholder="6-digit Email Code"
              className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 font-black text-center tracking-widest"
            />
            <button type="submit" disabled={loading} className="w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-black">
              {loading ? 'Verifying...' : (strings.verifyEmailBtn || 'Verify Email')}
            </button>
            <button
              type="button"
              onClick={async () => {
                setError('');
                try {
                  const res = await sendEmailVerification(identifier, captchaToken);
                  setInfoMsg(res.devEmailCode ? `${res.message} (Dev Code: ${res.devEmailCode})` : res.message);
                } catch (err) {
                  setError(err.response?.data?.message || 'Unable to resend verification email');
                }
              }}
              className="w-full text-xs font-bold text-emerald-700 underline"
            >
              {strings.resendCodeBtn || 'Resend Code'}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          New customer?{' '}
          <Link to="/register" className="text-emerald-700 font-black underline">
            Create Verified Account
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
