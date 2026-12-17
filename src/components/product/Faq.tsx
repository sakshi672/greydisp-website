import Link from 'next/link';
import { inline } from '../content/RichText';

/** The FAQ page content (Admin → Pages → FAQ) as an accordion. Questions are the "## " headings. */
export function Faq({ body }: { body: string }) {
  const items = body
    .replace(/\r\n/g, '\n')
    .split(/^## /m)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [q, ...rest] = s.split('\n');
      return { q: q.trim(), a: rest.join('\n').trim() };
    })
    .filter((x) => x.q && x.a);
  if (!items.length) return null;
  return (
    <section id="faq" className="scroll-mt-24 bg-paper py-20 lg:py-28" aria-labelledby="faq-title">
      <div className="container-gd grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <p className="eyebrow">Questions</p>
          <h2 id="faq-title" className="h-section mt-4">Good to know.</h2>
          <p className="lead mt-4">
            Anything else? <Link href="/contact" className="underline decoration-stone underline-offset-4 hover:decoration-charcoal">Get in touch</Link>.
          </p>
        </div>
        <div className="divide-y divide-stone border-y border-stone">
          {items.map((it) => (
            <details key={it.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 font-medium text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walnut [&::-webkit-details-marker]:hidden">
                {inline(it.q)}
                <span className="relative h-3 w-3 shrink-0 text-charcoal/50" aria-hidden>
                  <span className="absolute left-0 top-1/2 h-px w-3 bg-current" />
                  <span className="absolute left-1/2 top-0 h-3 w-px bg-current transition-transform duration-300 group-open:scale-y-0" />
                </span>
              </summary>
              <div className="pb-5 pr-8 text-sm leading-relaxed text-charcoal/70">
                {it.a.split(/\n{2,}/).map((p, i) => <p key={i} className={i ? 'mt-3' : ''}>{inline(p.replace(/\n/g, ' '))}</p>)}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
