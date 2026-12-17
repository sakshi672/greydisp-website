import type { Metadata, Viewport } from 'next';
import { Inter, Inter_Tight, Cormorant_Garamond, Outfit } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { HideOnAdmin } from '@/components/layout/HideOnAdmin';
import { CartProvider } from '@/components/cart/CartProvider';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { Nav } from '@/components/layout/Nav';
import { Footer } from '@/components/layout/Footer';
import { PaletteSwitcher } from '@/components/layout/PaletteSwitcher';
import { getPublicProduct, type PublicProduct } from '@/lib/products';
import { getSetting, type SocialSettings } from '@/lib/settings';
import { paletteBootScript, paletteCss, paletteSwitcherEnabled } from '@/lib/palettes';

const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const display = Inter_Tight({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500'], style: ['italic', 'normal'], variable: '--font-serif', display: 'swap' });
/** Geometric sans matching the logo's wordmark. */
const brand = Outfit({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-brand', display: 'swap' });

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'GREYDISP — Technology, thoughtfully displayed.', template: '%s · GREYDISP' },
  description:
    'The GREYDISP E-Ink Display: world clock, flip clock, scores, photographs, wallpapers, personal messages, weather and markets on one beautifully crafted, non-touchscreen display.',
  openGraph: { title: 'GREYDISP', description: 'Technology, thoughtfully displayed.', type: 'website' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let product: PublicProduct | null = null;
  let social: SocialSettings | null = null;
  try {
    [product, social] = await Promise.all([getPublicProduct(), getSetting('social')]);
  } catch (e) {
    console.error('[layout] database unavailable', e);
  }
  return (
    <html lang="en-IN" className={`${body.variable} ${display.variable} ${serif.variable} ${brand.variable}`} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: paletteCss() }} />
        <Script id="palette-boot" strategy="beforeInteractive">{paletteBootScript}</Script>
        {/* Homepage opening: keep the navigation hidden from first paint until the film's opening has played (once per visit). */}
        <Script id="intro-boot" strategy="beforeInteractive">{`(function(){try{if(location.pathname==='/'&&!location.hash&&sessionStorage.getItem('gd.introSeen')!=='1'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){var d=document.documentElement;d.setAttribute('data-intro','playing');setTimeout(function(){if(!sessionStorage.getItem('gd.introSeen'))d.removeAttribute('data-intro');},15000);}}catch(e){}})();`}</Script>
      </head>
      <body className="min-h-screen font-sans">
        <CartProvider product={product}>
          <Nav />
          <main id="main">{children}</main>
          <HideOnAdmin>
            <Footer social={social} />
            {paletteSwitcherEnabled() && <PaletteSwitcher />}
          </HideOnAdmin>
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
