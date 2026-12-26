'use client';

import React, { useState } from 'react';
import {
  Phone,
  MessageCircle,
  Mail,
  Copy,
  Check,
  Clock,
  ShieldCheck,
  HelpCircle,
  Headphones,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';

const SUPPORT_EMAIL = 'agroconnect55@gmail.com';
const SUPPORT_PHONE_LOCAL = '0595934551';
const SUPPORT_PHONE_INTL = '+233595934551';
const WHATSAPP_URL =
  'https://wa.me/233595934551?text=Hello%20AGROCONNECT%20Support%2C%20I%20need%20help%20with%20my%20account.';

const FAQS = [
  {
    q: 'How do I receive my verification OTP code?',
    a: 'Enter your email address on the registration page and click Send Verification Code. Check both your inbox and Spam/Junk folder — codes expire after 10 minutes.',
  },
  {
    q: 'Who can purchase products on AGROCONNECT?',
    a: 'Buyers and System Administrators can purchase products. Farmers list and manage harvests, and Transporters accept and fulfill paid deliveries.',
  },
  {
    q: 'How do I accept or decline a delivery request as a Transporter?',
    a: 'Once a buyer completes payment, you receive an email and in-app notification. Open Notifications or your Transporter Hub to review farmer and buyer contacts and choose Accept or Decline.',
  },
  {
    q: 'Why can’t I see my camera when going live on my phone?',
    a: 'Always open the live HTTPS mobile app link and tap Allow when Chrome or Safari asks for Camera and Microphone permissions. Use the Flip button to switch between front and back cameras.',
  },
  {
    q: 'How can I change my account role (Buyer, Farmer, Transporter)?',
    a: 'Account roles are permanently locked for platform security. If you need a different role, contact System Support or register a separate account for that role.',
  },
];

export const SupportPage: React.FC = () => {
  const toast = useToast();
  const [copiedField, setCopiedField] = useState<'email' | 'phone' | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleCopy = async (value: string, field: 'email' | 'phone') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success(
        field === 'email' ? 'Support email copied!' : 'Support phone number copied!'
      );
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Could not copy automatically. Please select and copy manually.');
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f5] pb-24">
      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-[#041f18] via-[#073327] to-emerald-900 text-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-emerald-200 text-xs font-bold">
            <Headphones className="w-4 h-4" />
            <span>AGROCONNECT System Support</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
            How can we help you today?
          </h1>
          <p className="text-emerald-100/80 text-sm sm:text-base max-w-2xl mx-auto">
            Reach our support team directly by phone call, WhatsApp, or email for account help,
            orders, Paystack payments, deliveries, or live streaming assistance.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 space-y-8">
        {/* Direct Contact Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* WhatsApp */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <MessageCircle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">WhatsApp Support</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Fastest way to reach us with screenshots or quick questions.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-sm text-slate-900">
                  {SUPPORT_PHONE_LOCAL}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(SUPPORT_PHONE_LOCAL, 'phone')}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                  title="Copy phone number"
                >
                  {copiedField === 'phone' ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors shadow-xs"
            >
              <MessageCircle className="w-4 h-4" />
              Chat on WhatsApp
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Phone Call */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Phone className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Call Support</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Speak directly with our team for urgent order or delivery issues.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-sm text-slate-900">
                  {SUPPORT_PHONE_LOCAL}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(SUPPORT_PHONE_LOCAL, 'phone')}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                  title="Copy phone number"
                >
                  {copiedField === 'phone' ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <a
              href={`tel:${SUPPORT_PHONE_INTL}`}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors shadow-xs"
            >
              <Phone className="w-4 h-4" />
              Call {SUPPORT_PHONE_LOCAL}
            </a>
          </div>

          {/* Email */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Mail className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Email Support</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Send detailed inquiries, disputes, or partnership requests.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                <span className="font-semibold text-xs text-slate-900 truncate">
                  {SUPPORT_EMAIL}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(SUPPORT_EMAIL, 'email')}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer shrink-0"
                  title="Copy email address"
                >
                  {copiedField === 'email' ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=AGROCONNECT%20Support%20Request`}
              className="w-full py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors shadow-xs"
            >
              <Mail className="w-4 h-4" />
              Send Email
            </a>
          </div>
        </div>

        {/* Hours & Trust Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Support Availability</h3>
              <p className="text-xs text-slate-600 mt-1">
                Monday – Saturday: 8:00 AM – 6:00 PM (GMT)
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                WhatsApp and email messages sent after hours are answered first thing next business day.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Security Reminder</h3>
              <p className="text-xs text-slate-600 mt-1">
                AGROCONNECT support will never ask for your password, OTP code, or Mobile Money PIN.
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Only share your order number when asking about a purchase or delivery.
              </p>
            </div>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-extrabold text-slate-900">Frequently Asked Questions</h2>
          </div>

          <div className="divide-y divide-slate-100">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm font-bold text-slate-900">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-emerald-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed pr-6">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
