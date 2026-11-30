'use client';

import React, { useState, useEffect } from 'react';
import { Sprout, ShoppingCart, Truck, UserPlus, AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck, KeyRound, CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from '../components/NavigationAdapter';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { GHANA_REGIONS } from '../utils/ghanaGeo';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState<'buyer' | 'farmer' | 'transporter' | 'delivery_agent'>('buyer');
  const [selectedRegion, setSelectedRegion] = useState('Western');
  const [location, setLocation] = useState('Sekondi-Takoradi');

  // National ID for trust & compliance (Farmers & Delivery Agents)
  const [nationalId, setNationalId] = useState('');

  // OTP Verification state
  const [otpCode, setOtpCode] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpDeliveryMessage, setOtpDeliveryMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Farmer-specific fields
  const [farmName, setFarmName] = useState('');
  const [farmDescription, setFarmDescription] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Resend cooldown timer effect
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Send OTP directly to user's mobile device via SMS or Email
  const handleSendOtp = async () => {
    const targetIdentifier = email.trim().toLowerCase();
    if (!targetIdentifier || !targetIdentifier.includes('@')) {
      setErrorMsg('Please enter a valid email address first to receive your verification code on your mobile device or email.');
      return;
    }
    setErrorMsg('');
    setIsSendingOtp(true);
    try {
      const res = await apiRequest<{ success: boolean; message: string; channel?: string; masked_identifier?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          identifier: targetIdentifier,
          purpose: 'registration'
        })
      });
      setIsOtpSent(true);
      setOtpDeliveryMessage(res.message);
      setResendCooldown(60);
      toast.success(res.message, 'Code Dispatched');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to dispatch verification code to your device.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Verify OTP received on device
  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.trim().length < 6) {
      setErrorMsg('Please enter the 6-digit verification code received on your mobile device / email.');
      return;
    }
    setErrorMsg('');
    setIsVerifyingOtp(true);
    try {
      await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          identifier: email.trim().toLowerCase(),
          otp_code: otpCode.trim(),
          purpose: 'registration'
        })
      });
      setIsOtpVerified(true);
      toast.success('Your identity has been verified successfully from your device!', 'Device Verified');
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid or expired OTP code.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    // OTP enforcement for all roles
    if (!isOtpVerified) {
      setErrorMsg('Mandatory Verification: Please verify your email with the 6-digit OTP code before completing registration.');
      return;
    }

    // National ID enforcement for farmers and transporters
    if ((role === 'farmer' || role === 'delivery_agent' || role === 'transporter') && (!nationalId || nationalId.trim().length < 6)) {
      setErrorMsg(`National ID (Ghana Card / ID) is required for ${role === 'farmer' ? 'Farmers' : 'Transporters'} to establish verified trust.`);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter carefully.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    const fullLocation = location.toLowerCase().includes('region')
      ? location.trim()
      : `${location.trim()}, ${selectedRegion} Region`;

    try {
      await register({
        full_name: cleanName,
        email: cleanEmail,
        phone_number: phone.trim() || undefined,
        password,
        role,
        location: fullLocation,
        national_id: nationalId.trim() || undefined,
        otp_code: otpCode.trim() || undefined,
        farm_name: role === 'farmer' ? (farmName.trim() || `${cleanName}'s Farm`) : undefined,
        farm_description: role === 'farmer' ? (farmDescription.trim() || undefined) : undefined
      });

      toast.success(`Welcome to AGROCONNECT, ${cleanName}! Account encrypted and verified.`, 'Account Registered');

      // Redirect according to role
      if (role === 'farmer') navigate('/farmer');
      else if (role === 'delivery_agent' || role === 'transporter') navigate('/deliveries');
      else navigate('/');
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200/80 shadow-xl overflow-hidden">
        {/* Header Banner */}
        <div className="bg-emerald-950 text-white p-6 sm:p-8 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"></div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/90 text-emerald-200 text-xs font-semibold mb-3 border border-emerald-700">
            <UserPlus className="w-3.5 h-3.5 text-emerald-300" />
            Takoradi Technical University • AGROCONNECT Trust & Security
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Create Verified Account</h2>
          <p className="text-emerald-100/80 text-xs sm:text-sm mt-1 max-w-sm mx-auto">
            Direct marketplace with OTP verification, National ID citizen vetting, and AES-256 encrypted personal data.
          </p>
        </div>

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Role Selection Tabs */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Select Your Role on the Platform
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setRole('buyer')}
                className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                  role === 'buyer'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <ShoppingCart className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-medium">Buyer</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('farmer')}
                className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                  role === 'farmer'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Sprout className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-medium">Farmer</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('transporter')}
                className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                  role === 'transporter' || role === 'delivery_agent'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Truck className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-medium">Transporter</span>
              </button>
            </div>
          </div>

          {/* Basic Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Kwame Mensah"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                disabled={isOtpVerified}
                placeholder="kwame@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
          </div>

          {/* OTP Verification Section (Mandatory for All Roles) */}
          <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-700" />
                <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                  Mobile Device / Email OTP Verification
                </span>
              </div>
              {isOtpVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>

            {!isOtpVerified ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={isSendingOtp || !email || resendCooldown > 0}
                    className="bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors shrink-0 shadow-xs cursor-pointer"
                  >
                    {isSendingOtp
                      ? 'Dispatching Code...'
                      : resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : isOtpSent
                      ? 'Resend Code'
                      : 'Send Code to My Device'}
                  </button>
                  <span className="text-[11px] text-slate-500">
                    {isOtpSent
                      ? 'Code sent! Please check your mobile device (SMS/email app).'
                      : 'We will send a 6-digit verification code to your device.'}
                  </span>
                </div>

                {/* Delivery Notice */}
                {isOtpSent && otpDeliveryMessage && (
                  <div className="p-3 bg-white border border-emerald-300/80 rounded-xl text-emerald-900 text-xs flex items-start gap-2 shadow-xs">
                    <span className="text-base leading-none">📱</span>
                    <div className="flex-1">
                      <p className="font-semibold text-emerald-950">{otpDeliveryMessage}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">Open your email client or SMS inbox on your phone to retrieve your 6-digit code.</p>
                    </div>
                  </div>
                )}

                {isOtpSent && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Enter 6-digit code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-mono text-center tracking-widest text-sm w-44 focus:outline-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={isVerifyingOtp || otpCode.length < 6}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors cursor-pointer shadow-xs"
                    >
                      {isVerifyingOtp ? 'Verifying...' : 'Verify Code'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-emerald-800 font-medium">
                ✓ Identity verified with one-time code received on your device. Your account is protected.
              </p>
            )}
          </div>

          {/* Phone Number & Address (Encrypted at Rest) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">Phone Number</label>
                <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                  🔒 Encrypted
                </span>
              </div>
              <input
                type="tel"
                required
                placeholder="0241000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">Region (Ghana)</label>
              </div>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600 bg-white cursor-pointer"
              >
                {Object.keys(GHANA_REGIONS).map((r) => (
                  <option key={r} value={r}>
                    {r} Region
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">City / Town Address</label>
                <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                  🔒 Encrypted
                </span>
              </div>
              <input
                type="text"
                required
                placeholder="e.g. Sekondi-Takoradi, Kumasi, Accra"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600"
              />
            </div>
          </div>

          {/* National ID / Ghana Card (Mandatory for Farmers and Transporters to Improve Trust) */}
          {(role === 'farmer' || role === 'delivery_agent' || role === 'transporter') && (
            <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                  <label className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                    National ID / Ghana Card (Required for {role === 'farmer' ? 'Farmers' : 'Transporters'})
                  </label>
                </div>
                <span className="text-[10px] text-amber-800 font-semibold bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                  🔒 AES-256 Encrypted
                </span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                To guarantee marketplace trust, eliminate fraudulent listings, and verify transporters, a valid National ID or Ghana Card PIN is required. This is encrypted at rest and never shared publicly.
              </p>
              <input
                type="text"
                required
                placeholder="e.g. GHA-721000000-1"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-xs font-mono focus:outline-amber-600"
              />
            </div>
          )}

          {/* Conditional Farmer Fields */}
          {role === 'farmer' && (
            <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-100 space-y-3">
              <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sprout className="w-4 h-4 text-emerald-600" />
                Farmer Profile Details
              </h4>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Farm / Enterprise Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mpohor Green Valley Farm"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Business Description</label>
                <textarea
                  rows={2}
                  placeholder="Tell buyers about your agricultural produce and farming practices..."
                  value={farmDescription}
                  onChange={(e) => setFarmDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-emerald-600"
                />
              </div>
            </div>
          )}

          {/* Passwords */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-xs focus:outline-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  tabIndex={-1}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !isOtpVerified}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-md text-sm transition-colors flex items-center justify-center gap-2 disabled:bg-slate-300 cursor-pointer disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Creating Verified Account...' : 'Complete Verified Registration'}
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-center text-xs text-slate-500 pt-2">
            Already have an account?{' '}
            <Link to="/login" className="text-emerald-700 font-bold hover:underline">
              Sign In Here
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
