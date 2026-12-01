import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import GoogleSignInButton from '../components/GoogleSignInButton.jsx';
import TurnstileWidget from '../components/TurnstileWidget.jsx';
import { ShieldCheck } from 'lucide-react';

const Register = () => {
  const { register, verifyEmailCode, sendEmailVerification, loginWithGoogle } = useAuth();
  const { storeConfig, strings, lang } = useStore();
  const navigate = useNavigate();

  const googleClientId = storeConfig?.authCapabilities?.googleWebClientId || import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || '';
  const turnstileSiteKey = storeConfig?.securityCapabilities?.turnstileSiteKey || import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [step, setStep] = useState('form'); // 'form' | 'verify'
  const [verifyCode, setVerifyCode] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await register({
        name,
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        referralCode: referralCode || undefined,
        captchaToken
      });
      if (res.requiresEmailVerification || !res.isEmailVerified) {
        setStep('verify');
        setInfoMsg(
          res.devEmailCode
            ? `Verification code sent! (Dev Code: ${res.devEmailCode})`
            : `We sent a 6-digit verification code to ${email.trim()}. Check your inbox/spam folder.`
        );
        return;
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyEmailCode(email.trim(), verifyCode);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-6 sm:p-8 shadow-lg space-y-5">
        <h1 className="text-2xl font-black text-emerald-700 text-center">Create Customer Account</h1>

        {step === 'form' && (
          <>
            <GoogleSignInButton
              clientId={googleClientId}
              label={strings.continueWithGoogle || 'Continue with Google'}
              onCredential={async (idToken) => {
                setError('');
                try {
                  await loginWithGoogle(idToken, lang || 'hi');
                  navigate('/');
                } catch (err) {
                  setError(err.response?.data?.message || 'Google sign-in failed');
                }
              }}
              onError={setError}
            />
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>OR REGISTER WITH EMAIL</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
          </>
        )}

        {infoMsg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold">{infoMsg}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm font-bold">{error}</div>}

        {step === 'form' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold mb-1">Full Name</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">Email Address (Verified via OTP)</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">Mobile Number (10 digits, optional for order call)</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">Password (min 6 chars)</label>
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">Referral Code (optional)</label>
              <input type="text" value={referralCode} onChange={(e) => setReferralCode(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <TurnstileWidget siteKey={turnstileSiteKey} onVerify={setCaptchaToken} />
            <button type="submit" disabled={loading} className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">
              {loading ? 'Creating & Sending Code...' : 'Register & Send Email Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 p-3 rounded-xl">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Enter the 6-digit verification code sent to <strong>{email}</strong>.</span>
            </div>
            <input
              type="text"
              required
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="6-digit Verification Code"
              className="w-full min-h-[50px] px-4 rounded-xl border-2 border-emerald-300 font-black text-xl text-center tracking-widest"
            />
            <button type="submit" disabled={loading} className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">
              {loading ? 'Verifying...' : (strings.verifyEmailBtn || 'Verify Email')}
            </button>
            <button
              type="button"
              onClick={async () => {
                setError('');
                try {
                  const res = await sendEmailVerification(email.trim(), captchaToken);
                  setInfoMsg(res.devEmailCode ? `${res.message} (Dev Code: ${res.devEmailCode})` : res.message);
                } catch (err) {
                  setError(err.response?.data?.message || 'Unable to resend code');
                }
              }}
              className="w-full text-xs font-bold text-emerald-700 underline"
            >
              {strings.resendCodeBtn || 'Resend Code'}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-slate-600">
          Already registered? <Link to="/login" className="text-emerald-700 font-black">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
