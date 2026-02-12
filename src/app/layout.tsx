import type { Metadata } from 'next';
import { Space_Grotesk, IBM_Plex_Sans } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display' });
const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'ClauseGuard — Contract risk in plain English',
  description: 'Upload a contract. Get a risk score, flagged clauses, and negotiation bullets. Not legal advice.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-screen antialiased app-body">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
