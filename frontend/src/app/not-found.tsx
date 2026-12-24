'use client';

import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center space-y-4">
      <div className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
        404 • Page Not Found
      </div>
      <h1 className="text-2xl font-extrabold text-slate-900">We could not find that page</h1>
      <p className="text-xs text-slate-500 max-w-sm">
        The AgroConnect page you requested may have moved or does not exist.
      </p>
      <Link
        href="/"
        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
      >
        Return to Marketplace
      </Link>
    </div>
  );
}
