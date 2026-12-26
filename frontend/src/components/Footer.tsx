'use client';

import React from 'react';
import { Sprout, ShieldCheck, CreditCard, Truck, BrainCircuit, Headphones } from 'lucide-react';
import { Link } from './NavigationAdapter';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-20 border-t border-slate-800 text-xs">
      {/* Feature Highlights Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-2 md:grid-cols-4 gap-6 border-b border-slate-800">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-white">Direct Farm Sourcing</h4>
            <p className="text-slate-400 text-[11px] mt-0.5">Connecting Western Region farmers with urban wholesale and retail buyers.</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-white">Paystack Split Settlement</h4>
            <p className="text-slate-400 text-[11px] mt-0.5">Real-money split payouts direct to farmer subaccounts with platform commission.</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-white">Logistics & Tracking</h4>
            <p className="text-slate-400 text-[11px] mt-0.5">End-to-end delivery dispatch lifecycle with status milestones and GPS breadcrumbs.</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-white">AI Recommendations</h4>
            <p className="text-slate-400 text-[11px] mt-0.5">Scikit-learn content & popularity filtering pipeline with cold-start resolution.</p>
          </div>
        </div>
      </div>

      {/* University Metadata */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-slate-400">
        <div>
          <p className="font-medium text-slate-200">
            TAKORADI TECHNICAL UNIVERSITY — DEPARTMENT OF COMPUTER SCIENCE
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Design and Implementation of AGROCONNECT: An Agricultural Marketplace for Connecting Farmers with Buyers
          </p>
        </div>
        <div className="text-center md:text-right text-[11px] text-slate-500">
          <div>Built with FastAPI, React, PostgreSQL/SQLite, Scikit-learn & Paystack</div>
          <div className="text-emerald-400 font-semibold mt-1">© 2026 AGROCONNECT • All Rights Reserved</div>
          <div className="mt-2">
            <Link
              to="/support"
              className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-white font-semibold transition-colors"
            >
              <Headphones className="w-3.5 h-3.5" />
              System Support: agroconnect55@gmail.com • 0595934551
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

