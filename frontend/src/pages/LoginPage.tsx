import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, AlertCircle, ArrowRight, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const loggedInUser = await login(email, password);
      toast.success(`Welcome back, ${loggedInUser.full_name}!`, 'Authentication Successful');
      // Route intelligently based on role
      if (loggedInUser.role === 'admin') navigate('/admin');
      else if (loggedInUser.role === 'farmer') navigate('/farmer');
      else if (loggedInUser.role === 'delivery_agent') navigate('/deliveries');
      else navigate('/');
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/80 shadow-xl overflow-hidden">
        {/* Header Banner */}
        <div className="bg-emerald-900 text-white p-6 sm:p-8 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"></div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-600/50 flex items-center justify-center text-white mx-auto mb-3 border border-emerald-500/40 shadow-xs">
            <Sprout className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Welcome to AGROCONNECT</h2>
          <p className="text-emerald-100/80 text-xs mt-1">
            Sign in to manage your marketplace account
          </p>
        </div>

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl shadow-md text-sm transition-colors flex items-center justify-center gap-2 disabled:bg-slate-300 mt-2"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Secure Admin Note */}
          <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-600 text-xs">
            <span className="font-bold text-slate-800">Master Admin:</span> For defense & administration, log in with <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[11px] text-slate-800">admin@agroconnect.com</code> / <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[11px] text-slate-800">admin123</code>.
          </div>

          <p className="text-center text-xs text-slate-500 pt-3 border-t border-slate-100">
            Don't have an account yet?{' '}
            <Link to="/register" className="text-emerald-700 font-bold hover:underline">
              Create an Account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
