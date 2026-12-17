import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { one } from '@/lib/db';
import { RichText } from '@/components/content/RichText';

const SLUGS = ['about', 'faq', 'shipping-policy', 'returns', 'warranty', 'privacy', 'terms'] as const;

async function load(slug: string) {
  if (!(SLUGS as readonly string[]).includes(slug)) return null;
  return one<{ title: string; body: string; updated_at: string }>(`select title, body, updated_at from pages where slug = $1`, [slug]);
}

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const p = await load((await params).page);
  return { title: p?.title ?? 'Not found' };
}

export default async function InfoPage({ params }: { params: Promise<{ page: string }> }) {
  const p = await load((await params).page);
  if (!p) notFound();
  return (
    <div className="min-h-screen bg-paper pb-24 pt-28 lg:pt-36">
      <article className="container-gd max-w-3xl">
        <p className="eyebrow">GREYDISP</p>
        <h1 className="h-display mt-4">{p.title}</h1>
        <p className="mt-4 text-xs text-charcoal/45">Last updated {new Intl.DateTimeFormat('en-IN', { dateStyle: 'long' }).format(new Date(p.updated_at))}</p>
        <div className="mt-12">
          <RichText body={p.body} />
        </div>
      </article>
    </div>
  );
}
