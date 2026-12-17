import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireAdmin } from '@/lib/auth';
import { Logo } from '@/components/layout/Logo';
import { AdminNav } from './AdminNav';
import { logoutAction } from '../account/actions';
import { DEFAULT_PALETTE } from '@/lib/palettes';

export const metadata = { title: { default: 'Admin', template: '%s · Admin · GREYDISP' }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    // Admin always uses the store's default palette (the comparison switcher is for the storefront).
    <div data-palette={DEFAULT_PALETTE} className="min-h-screen bg-ivory text-charcoal lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-stone bg-paper lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-5 lg:block">
          <Link href="/admin" aria-label="Admin home"><Logo /></Link>
          <p className="text-[10px] uppercase tracking-[0.25em] text-walnut lg:mt-2">Admin</p>
        </div>
        <AdminNav />
        <div className="hidden px-5 py-6 text-xs text-charcoal/55 lg:absolute lg:bottom-0 lg:block">
          <p className="truncate">{admin.email}</p>
          <div className="mt-2 flex gap-3">
            <Link href="/" className="hover:text-charcoal">View store</Link>
            <form action={logoutAction}><button className="hover:text-charcoal">Sign out</button></form>
          </div>
        </div>
      </aside>
      <div className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">{children}</div>
    </div>
  );
}
