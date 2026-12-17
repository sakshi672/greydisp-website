'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  ['/admin', 'Dashboard'],
  ['/admin/orders', 'Orders'],
  ['/admin/product', 'Product'],
  ['/admin/inventory', 'Inventory'],
  ['/admin/customers', 'Customers'],
  ['/admin/settings', 'Settings'],
  ['/admin/pages', 'Pages'],
  ['/admin/messages', 'Messages'],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 lg:block lg:space-y-0.5 lg:px-3">
      {ITEMS.map(([href, label]) => {
        const active = href === '/admin' ? path === '/admin' : path?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`block shrink-0 rounded-xl px-3 py-2 text-sm transition ${active ? 'bg-charcoal text-paper' : 'text-charcoal/70 hover:bg-ivory hover:text-charcoal'}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
