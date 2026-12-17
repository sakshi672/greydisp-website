import Link from 'next/link';
import { Logo } from './Logo';
import type { SocialSettings } from '@/lib/settings';

const COLS = [
  {
    title: 'Navigate',
    links: [
      ['Home', '/'], ['Explore', '/product#explore'], ['Features', '/#features'], ['Specifications', '/product#specifications'], ['Product', '/product'], ['About', '/about'], ['Contact', '/contact'],
    ],
  },
  { title: 'Support', links: [['FAQs', '/faq'], ['Shipping', '/shipping-policy'], ['Returns', '/returns'], ['Warranty', '/warranty'], ['Order Tracking', '/track']] },
  { title: 'Legal', links: [['Privacy Policy', '/privacy'], ['Terms and Conditions', '/terms']] },
];

const SOCIAL_LABEL: Record<string, string> = { instagram: 'Instagram', x: 'X', linkedin: 'LinkedIn', youtube: 'YouTube', facebook: 'Facebook' };

export function Footer({ social }: { social: SocialSettings | null }) {
  const socials = Object.entries(social ?? {}).filter(([, url]) => typeof url === 'string' && /^https?:\/\//.test(url));
  return (
    <footer className="border-t border-stone bg-ivory print:hidden">
      <div className="container-gd grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:py-20">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs font-display text-lg leading-snug text-charcoal/70">Technology, thoughtfully displayed.</p>
          {socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-4">
              {socials.map(([k, url]) => (
                <li key={k}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-charcoal/60 underline-offset-4 hover:text-charcoal hover:underline">
                    {SOCIAL_LABEL[k] ?? k}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="eyebrow text-charcoal/50">{c.title}</p>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-charcoal/70 transition hover:text-charcoal">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-stone/80">
        <div className="container-gd flex flex-col gap-2 py-6 text-xs text-charcoal/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} GREYDISP. All rights reserved.</p>
          <p>Prices exclude GST. GST and shipping are shown before payment.</p>
        </div>
      </div>
    </footer>
  );
}
