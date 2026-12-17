import Link from 'next/link';
import { query } from '@/lib/db';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { savePageAction } from '../actions';

export const metadata = { title: 'Pages' };

export default async function AdminPages({ searchParams }: { searchParams: Promise<{ slug?: string }> }) {
  const { slug } = await searchParams;
  const pages = await query<{ slug: string; title: string; body: string }>(`select slug, title, body from pages order by slug`);
  const cur = pages.find((p) => p.slug === slug) ?? pages[0];
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Pages</h1>
      <div className="flex flex-wrap gap-2">
        {pages.map((p) => (
          <Link key={p.slug} href={`/admin/pages?slug=${p.slug}`} className={`chip ${cur?.slug === p.slug ? 'chip-active' : 'bg-paper'}`}>
            {p.title}{p.body.includes('[[') && <span className="ml-1.5 text-amber-600" title="Has placeholders">•</span>}
          </Link>
        ))}
      </div>
      {cur && (
        <section className="card p-6">
          <ActionForm key={cur.slug} action={savePageAction} className="space-y-4">
            <input type="hidden" name="slug" value={cur.slug} />
            <label className="block"><span className="label">Title</span><input name="title" defaultValue={cur.title} className="field" /></label>
            <label className="block">
              <span className="label">Content — “## ” starts a heading, “- ” a list item, blank line between paragraphs. Text in [[double brackets]] is highlighted as a placeholder.</span>
              <textarea name="body" defaultValue={cur.body} rows={22} className="field font-mono text-xs leading-relaxed" />
            </label>
            <div className="flex items-center gap-3">
              <SubmitButton>Publish</SubmitButton>
              <Link href={cur.slug === 'contact' ? '/contact' : `/${cur.slug}`} target="_blank" className="text-sm text-walnut hover:underline">View page ↗</Link>
            </div>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
