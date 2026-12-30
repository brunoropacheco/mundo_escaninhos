import type { Metadata, Viewport } from 'next';
import { OfflineProvider } from '@/components/offline-provider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mundo dos Escaninhos',
  description: 'Gestão anual de escaninhos escolares — ciclo 2027',
  applicationName: 'Mundo dos Escaninhos',
  manifest: '/manifest.webmanifest',
  icons: {
    apple: '/icons/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Escaninhos',
  },
};

export const viewport: Viewport = {
  themeColor: '#3730A3',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[var(--surface-base)] text-[var(--ink-primary)] antialiased">
        <OfflineProvider>{children}</OfflineProvider>
      </body>
    </html>
  );
}
