import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/Navbar';
import { CartDrawer } from '@/components/CartDrawer';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { AgroChatbot } from '@/components/AgroChatbot';
import { Footer } from '@/components/Footer';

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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600..700;1,9..144,600..700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-[#faf9f5] text-slate-900 antialiased min-h-screen flex flex-col pb-safe">
        <Providers>
          <Navbar />
          <main className="flex-1">{children}</main>
          <div className="hidden md:block">
            <Footer />
          </div>
          <CartDrawer />
          <AgroChatbot />
          <MobileBottomNav />
        </Providers>
      </body>
    </html>
  );
}
