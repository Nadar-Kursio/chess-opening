import type { Metadata, Viewport } from 'next';
import { Figtree, Gabarito } from 'next/font/google';
import { cookies } from 'next/headers';
import { AppearanceProvider } from '@/components/Appearance';
import { APPEARANCE_SCRIPT, readAppearance } from '@/lib/appearance';
import './tokens.css';
import './globals.css';

const gabarito = Gabarito({
  subsets: ['latin'],
  variable: '--font-gabarito',
  weight: ['500', '600', '700', '800'],
});
const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-figtree',
  weight: ['400', '500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: { default: 'ChessLab', template: '%s · ChessLab' },
  description: 'Learn your openings move by move: lessons, drills, quizzes and free practice.',
  robots: { index: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

// The learner's timezone, for streaks and the day's plan: read server-side from this cookie.
const TZ_COOKIE = `try{document.cookie='tz='+encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)+';path=/;max-age=31536000;samesite=lax'}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const appearance = readAppearance((name) => store.get(name)?.value);
  // The head script sets data-theme and data-board before paint, so React never renders them.
  return (
    <html lang="en" className={`${gabarito.variable} ${figtree.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: TZ_COOKIE }} />
        <AppearanceProvider initial={appearance}>{children}</AppearanceProvider>
      </body>
    </html>
  );
}
