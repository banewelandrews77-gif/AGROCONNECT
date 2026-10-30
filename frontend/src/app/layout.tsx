import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { CartDrawer } from '@/components/CartDrawer';
import { MobileBottomNav } from '@/components/MobileBottomNav';

export const metadata: Metadata = {
  title: 'AGROCONNECT • Farm Gate to Table Marketplace',
  description:
    'Takoradi Technical University Computer Science Final Year Project. Connecting local farmers directly with buyers with automated payouts, AI recommendations, and GPS delivery tracking.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#064e3b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased min-h-screen flex flex-col pb-safe">
        <Providers>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <CartDrawer />
          <MobileBottomNav />
        </Providers>
      </body>
    </html>
  );
}
