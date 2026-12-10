import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { Providers } from '@/components/Providers';
import { SkipLink } from '@/components/ui/Landmarks';
import { GTM_ENABLED, GTM_ID, gtmBootstrap, gtmNoscriptUrl } from '@/lib/analytics';
import { SITE_DESCRIPTION, SITE_LANGUAGE, SITE_NAME, SITE_TITLE, SITE_URL, siteVerification, socialMetadata } from '@/lib/site';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  ...socialMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION }),
  verification: siteVerification(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION, process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION),
};

export const viewport: Viewport = {
  themeColor: '#F7F6F2',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={SITE_LANGUAGE} className={jakarta.variable}>
      <body className="min-h-dvh font-sans antialiased" suppressHydrationWarning>
        {GTM_ENABLED ? (
          <noscript>
            <iframe
              src={gtmNoscriptUrl(GTM_ID)}
              title="Google Tag Manager"
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
            />
          </noscript>
        ) : null}
        <SkipLink />
        <Providers>{children}</Providers>
        {GTM_ENABLED ? (
          <Script id="gtm-bootstrap" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: gtmBootstrap(GTM_ID) }} />
        ) : null}
      </body>
    </html>
  );
}
