import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register({ name, phone, email: email || undefined, password, referralCode: referralCode || undefined });
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-100 dark:border-slate-800 p-6 sm:p-8 shadow-lg space-y-5">
        <h1 className="text-2xl font-black text-emerald-700 text-center">Create Customer Account</h1>

        {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm font-bold">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold mb-1">Full Name</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">Mobile Number (10 digits)</label>
            <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">Email (optional)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">Password</label>
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">Referral Code (optional)</label>
            <input type="text" value={referralCode} onChange={(e) => setReferralCode(e.target.value)} className="w-full min-h-[48px] px-4 rounded-xl border-2 border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <button type="submit" disabled={loading} className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">
            {loading ? 'Creating...' : 'Register'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600">
          Already registered? <Link to="/login" className="text-emerald-700 font-black">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
