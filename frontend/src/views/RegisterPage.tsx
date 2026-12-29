'use client';

import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from '../components/NavigationAdapter';
import {
  Sprout,
  Mail,
  Lock,
  User,
  Phone,
  MapPin,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Truck,
  ShoppingBag,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkles,
  KeyRound,
  Wallet
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { GHANA_REGIONS_LIST } from '../utils/ghanaGeo';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [role, setRole] = useState<'buyer' | 'farmer' | 'transporter'>('buyer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [location, setLocation] = useState('Accra, Greater Accra');
  const [ghanaCard, setGhanaCard] = useState('');
  const [farmName, setFarmName] = useState('');
  const [farmSize, setFarmSize] = useState('3.5 acres');
  const [farmingType, setFarmingType] = useState('Organic Crops');

  const [isLoading, setIsLoading] = useState(false);

  // OTP Verification States
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [isOtpLoading, setIsOtpLoading] = useState(false);

  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: 'Enter a password', color: 'bg-slate-200', width: '0%' };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500', width: '25%' };
    if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500', width: '50%' };
    if (score === 3) return { score: 3, label: 'Strong', color: 'bg-emerald-500', width: '75%' };
    return { score: 4, label: 'Excellent', color: 'bg-emerald-600', width: '100%' };
  }, [password]);

  const activeStep = useMemo(() => {
    if (otpVerified || (ghanaCard.trim().length > 4 && password.length >= 6)) return 3;
    if (fullName.trim() && email.trim() && phone.trim()) return 2;
    return 1;
  }, [otpVerified, ghanaCard, password, fullName, email, phone]);

  const handleSendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      toast.error('Please enter your Email Address first.');
      return;
    }
    setIsOtpLoading(true);
    try {
      const res = await apiRequest<any>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ identifier: cleanEmail, purpose: 'registration' })
      });
      setOtpSent(true);
      setOtpVerified(false);
      if (res.dev_otp) {
        setDevOtpHint(res.dev_otp);
        setOtpCode(res.dev_otp);
      }
      toast.success(res.message || 'Verification code sent to your email inbox.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to send verification code.');
    } finally {
      setIsOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!otpCode.trim()) {
      toast.error('Please enter the verification code.');
      return;
    }
    setIsOtpLoading(true);
    try {
      await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          identifier: cleanEmail,
          otp_code: otpCode.trim(),
          purpose: 'registration'
        })
      });
      setOtpVerified(true);
      toast.success('Email verified successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Invalid verification code.');
    } finally {
      setIsOtpLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters and include letters and numbers.');
      return;
    }
    if (confirmPassword && password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    if (!otpCode.trim()) {
      toast.error('Please request and enter the OTP verification code sent to your email.');
      return;
    }
    setIsLoading(true);

    const apiRole = role === 'transporter' ? 'delivery_agent' : role;
    const cleanEmail = email.trim().toLowerCase();

    try {
      await register({
        full_name: fullName.trim(),
        email: cleanEmail,
        phone_number: phone.trim(),
        password,
        role: apiRole,
        location: location.trim(),
        otp_code: otpCode.trim(),
        national_id:
          role === 'farmer' || role === 'transporter'
            ? ghanaCard.trim() || undefined
            : undefined,
        farm_name: role === 'farmer' ? farmName.trim() || `${fullName.trim()}'s Farm` : undefined,
      });
      toast.success(
        role === 'farmer'
          ? 'Farm account verified and created!'
          : role === 'transporter'
          ? 'Transporter account verified and created!'
          : 'Buyer account verified and created!'
      );
      navigate(role === 'farmer' ? '/farmer' : role === 'transporter' ? '/deliveries' : '/');
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  const roleConfig = {
    buyer: {
      title: 'Shop Verified Harvests Across Ghana',
      subtitle: 'Source fresh crops directly from vetted farms with instant Paystack escrow protection and email receipts.',
      perks: [
        'Instant Paystack MoMo & card checkout protection',
        'Live farm streaming & direct farmer messaging + email',
        'Real-time dispatch tracking from farm gate to your door'
      ]
    },
    farmer: {
      title: 'Sell Direct & Receive Automatic Payouts',
      subtitle: 'List fresh harvests, broadcast live farm tours, and receive instant Paystack subaccount payouts.',
      perks: [
        'Automated Paystack bank & MoMo settlement splits',
        'Broadcast live farm streams to verified Ghanaian buyers',
        'Instant email notifications for orders, approvals & buyer chats'
      ]
    },
    transporter: {
      title: 'Deliver Produce & Earn Per Trip',
      subtitle: 'Accept farm-to-city dispatch routes across all 16 regions of Ghana with tracked delivery milestones.',
      perks: [
        'Smart regional route assignments across Ghana',
        'Verified transporter badge & proof-of-delivery tracking',
        'Direct buyer/farmer contact & email dispatch alerts'
      ]
    }
  }[role];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-teal-50/50 pt-6 pb-28 md:pb-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white/95 backdrop-blur-xl rounded-[2rem] border border-slate-200/80 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* ── LEFT PREMIUM SHOWCASE PANEL ─────────────────────────── */}
          <div className="lg:col-span-5 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white p-7 sm:p-10 flex flex-col justify-between relative overflow-hidden">
            {/* Ambient Orbs */}
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />

            <div className="relative z-10 space-y-6">
              <Link href="/" className="inline-flex items-center gap-2.5 group">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-emerald-950 flex items-center justify-center shadow-lg shadow-emerald-950/40 group-hover:scale-105 transition-transform">
                  <Sprout className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-lg font-extrabold tracking-tight block leading-none">
                    AgroConnect
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300/90">
                    Ghana Agritech Network
                  </span>
                </div>
              </Link>

              <div className="space-y-3 pt-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-emerald-200">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                  <span>{role.toUpperCase()} ONBOARDING</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
                  {roleConfig.title}
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
                  {roleConfig.subtitle}
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {roleConfig.perks.map((perk, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xs"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="text-xs text-emerald-50/90 leading-relaxed font-medium">
                      {perk}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Trust Cards */}
            <div className="relative z-10 pt-8 mt-8 border-t border-white/10 grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white/8 border border-white/10">
                <div className="flex items-center gap-2 text-emerald-300 text-[11px] font-bold mb-1">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Paystack Escrow</span>
                </div>
                <p className="text-[11px] text-emerald-100/75 leading-snug">
                  MTN MoMo, Telecel & Visa protected settlements
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/8 border border-white/10">
                <div className="flex items-center gap-2 text-emerald-300 text-[11px] font-bold mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>AES-256 Vault</span>
                </div>
                <p className="text-[11px] text-emerald-100/75 leading-snug">
                  Ghana Card & OTP verified marketplace trust
                </p>
              </div>
            </div>
          </div>

          {/* ── RIGHT FORM STUDIO PANEL ─────────────────────────────── */}
          <div className="lg:col-span-7 p-6 sm:p-10 space-y-6">
            {/* Step Progress Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Create Your Verified Account
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Complete onboarding in under 2 minutes with instant OTP & email alerts.
                </p>
              </div>

              {/* 3-Step Indicator */}
              <div className="flex items-center gap-1.5 text-[10px] font-bold">
                {[
                  { num: 1, label: 'Role' },
                  { num: 2, label: 'Verify' },
                  { num: 3, label: 'Finish' }
                ].map((s, idx) => (
                  <React.Fragment key={s.num}>
                    <div
                      className={`px-2.5 py-1 rounded-full flex items-center gap-1 transition-all ${
                        activeStep >= s.num
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <span>{s.num}.</span>
                      <span>{s.label}</span>
                    </div>
                    {idx < 2 && <div className="w-2 h-0.5 bg-slate-200 rounded-full" />}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 text-xs">
              {/* Role Selector Cards */}
              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-2 block">
                  1. Choose Your Platform Role
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'buyer',
                      label: 'Buyer',
                      desc: 'Order produce',
                      icon: ShoppingBag
                    },
                    {
                      id: 'farmer',
                      label: 'Farmer',
                      desc: 'Sell harvests',
                      icon: Sprout
                    },
                    {
                      id: 'transporter',
                      label: 'Transporter',
                      desc: 'Deliver goods',
                      icon: Truck
                    }
                  ].map((item) => {
                    const Icon = item.icon;
                    const selected = role === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setRole(item.id as 'buyer' | 'farmer' | 'transporter')}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                          selected
                            ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs'
                            : 'bg-slate-50/60 border-slate-200 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div
                            className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                              selected ? 'bg-emerald-600 text-white' : 'bg-white text-slate-500 border border-slate-200'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          {selected && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        </div>
                        <div className={`font-extrabold text-xs mt-1 ${selected ? 'text-emerald-950' : 'text-slate-800'}`}>
                          {item.label}
                        </div>
                        <div className="text-[10px] text-slate-500 leading-tight">{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Personal & Contact Details */}
              <div className="space-y-3.5">
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block">
                  2. Profile & Contact Verification
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="font-bold text-slate-700 mb-1 block">Full Legal Name</label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={
                          role === 'farmer'
                            ? 'Amina Mensah'
                            : role === 'transporter'
                            ? 'Kwame Boateng'
                            : 'Kofi Asante'
                        }
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:bg-white focus:outline-emerald-600 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 mb-1 block">Region & Primary City</label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:bg-white focus:outline-emerald-600 transition-colors"
                      >
                        {GHANA_REGIONS_LIST.map((r) => {
                          const label = `${r.capital}, ${r.name}`;
                          return (
                            <option key={r.name} value={label}>
                              {label}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="font-bold text-slate-700 mb-1 block">Email Address</label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setOtpVerified(false);
                        }}
                        placeholder="you@example.com"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:bg-white focus:outline-emerald-600 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 mb-1 block">Mobile Phone (MoMo / SMS)</label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          setOtpVerified(false);
                        }}
                        placeholder="+233 24 000 0000"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:bg-white focus:outline-emerald-600 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* OTP Verification Card */}
                <div
                  className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                    otpVerified
                      ? 'bg-emerald-50/80 border-emerald-300'
                      : 'bg-slate-50/80 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <KeyRound className={`w-4 h-4 ${otpVerified ? 'text-emerald-600' : 'text-slate-500'}`} />
                      <span className="font-bold text-slate-800">
                        {otpVerified ? 'Contact Verified via OTP' : 'Instant Email & SMS OTP Check'}
                      </span>
                    </div>

                    {otpVerified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                        <CheckCircle2 className="w-3 h-3" /> VERIFIED
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={isOtpLoading}
                        className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isOtpLoading ? 'Sending...' : otpSent ? 'Resend Code' : 'Send Verification Code'}
                      </button>
                    )}
                  </div>

                  {otpSent && !otpVerified && (
                    <div className="space-y-2 pt-1">
                      {devOtpHint && (
                        <div className="text-[11px] bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-xl font-medium">
                          Verification code sent to your email. Preview code:{' '}
                          <span className="font-extrabold font-mono">{devOtpHint}</span>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="Enter 6-digit verification code"
                          maxLength={6}
                          className="flex-1 px-3.5 py-2 bg-white border border-slate-200 rounded-xl font-mono text-center tracking-widest font-bold text-slate-900 focus:outline-emerald-600"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={isOtpLoading}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
                        >
                          Verify
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Farmer-specific fields */}
              {role === 'farmer' && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
                  <div className="text-[11px] font-extrabold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Sprout className="w-3.5 h-3.5 text-emerald-600" />
                    Farm Profile Details
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-1">
                      <label className="font-bold text-emerald-950 mb-1 block">Farm Name</label>
                      <input
                        type="text"
                        required
                        value={farmName}
                        onChange={(e) => setFarmName(e.target.value)}
                        placeholder="Kumasi Green Farm"
                        className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl font-medium focus:outline-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-emerald-950 mb-1 block">Acreage</label>
                      <input
                        type="text"
                        value={farmSize}
                        onChange={(e) => setFarmSize(e.target.value)}
                        placeholder="3.5 acres"
                        className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl font-medium focus:outline-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-emerald-950 mb-1 block">Specialty</label>
                      <select
                        value={farmingType}
                        onChange={(e) => setFarmingType(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl font-medium focus:outline-emerald-600"
                      >
                        <option value="Organic Crops">Organic Crops</option>
                        <option value="Commercial Horticulture">Commercial Horticulture</option>
                        <option value="Root & Tuber Farming">Root & Tuber Farming</option>
                        <option value="Mixed Livestock & Produce">Mixed Livestock & Produce</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Identity & Security Section */}
              <div className="space-y-3.5">
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block">
                  3. Identity Vault & Security
                </label>

                <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-200/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-purple-950 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-purple-700" />
                      Ghana Card / National ID Number
                    </label>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-extrabold">
                      <ShieldCheck className="w-3 h-3" /> AES-256 Encrypted
                    </span>
                  </div>
                  <input
                    type="text"
                    required={role === 'farmer' || role === 'transporter'}
                    value={ghanaCard}
                    onChange={(e) => setGhanaCard(e.target.value)}
                    placeholder="GHA-XXXXXXXXX-X"
                    className="w-full px-3.5 py-2.5 bg-white border border-purple-200 rounded-xl font-mono text-xs focus:outline-purple-600"
                  />
                  <p className="text-[11px] text-purple-900/70 leading-snug">
                    {role === 'farmer' || role === 'transporter'
                      ? 'Required for farmer payout subaccounts and verified transporter KYC approval.'
                      : 'Optional for buyers. Increases marketplace trust & express order limits.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="font-bold text-slate-700 mb-1 block">Create Password</label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 chars (letters + numbers)"
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:bg-white focus:outline-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 mb-1 block">Confirm Password</label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:bg-white focus:outline-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Password Strength Meter */}
                {password && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                        style={{ width: passwordStrength.width }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-bold text-slate-500">
                      <span>Password Strength: {passwordStrength.label}</span>
                      {confirmPassword && (
                        <span
                          className={
                            password === confirmPassword ? 'text-emerald-600' : 'text-rose-600'
                          }
                        >
                          {password === confirmPassword ? 'Passwords match' : 'Passwords do not match'}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading || (!otpVerified && !otpCode.trim())}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold rounded-2xl text-sm shadow-md shadow-emerald-600/20 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>
                  {isLoading
                    ? 'Creating Your Verified Account...'
                    : `Create Verified ${
                        role === 'farmer' ? 'Farmer' : role === 'transporter' ? 'Transporter' : 'Buyer'
                      } Account`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Already registered on AgroConnect?{' '}
                <Link href="/login" className="text-emerald-700 font-extrabold hover:underline">
                  Sign in here
                </Link>
              </span>
              <span className="text-[11px] text-slate-400">
                Protected by Paystack & AES-256 Ghana KYC
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
