import { z } from 'zod';
import { one, query } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { rateLimit } from '@/lib/rate-limit';
import { RichText } from '@/components/content/RichText';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';

export const metadata = { title: 'Contact Us' };

async function sendMessage(_: { error?: string; ok?: string } | undefined, fd: FormData) {
  'use server';
  if (!(await rateLimit('contact', 5))) return { error: 'Too many messages. Please try again later.' };
  const r = z
    .object({ name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(200), message: z.string().trim().min(5).max(4000) })
    .safeParse({ name: fd.get('name'), email: fd.get('email'), message: fd.get('message') });
  if (!r.success) return { error: 'Please fill in your name, a valid email and a message.' };
  await query(`insert into contact_messages (name, email, message) values ($1, $2, $3)`, [r.data.name, r.data.email, r.data.message]);
  return { ok: 'Thank you. We have received your message and will reply by email.' };
}

export default async function ContactPage() {
  const [page, biz] = await Promise.all([one<{ title: string; body: string }>(`select title, body from pages where slug = 'contact'`), getSetting('business')]);
  return (
    <div className="min-h-screen bg-paper pb-24 pt-28 lg:pt-36">
      <div className="container-gd grid gap-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Support</p>
          <h1 className="h-display mt-4">{page?.title ?? 'Contact Us'}</h1>
          <div className="mt-8">{page && <RichText body={page.body} />}</div>
          <dl className="mt-10 space-y-3 text-sm">
            {biz.email && <div><dt className="text-charcoal/50">Email</dt><dd><a className="text-walnut hover:underline" href={`mailto:${biz.email}`}>{biz.email}</a></dd></div>}
            {biz.phone && <div><dt className="text-charcoal/50">Phone</dt><dd>{biz.phone}</dd></div>}
            {biz.support_hours && <div><dt className="text-charcoal/50">Hours</dt><dd>{biz.support_hours}</dd></div>}
            {biz.address && <div><dt className="text-charcoal/50">Address</dt><dd className="whitespace-pre-line">{biz.address}</dd></div>}
          </dl>
        </div>
        <ActionForm action={sendMessage} className="card space-y-4 self-start p-8">
          <label className="block"><span className="label">Name</span><input name="name" required autoComplete="name" className="field" /></label>
          <label className="block"><span className="label">Email</span><input name="email" type="email" required autoComplete="email" className="field" /></label>
          <label className="block"><span className="label">Message</span><textarea name="message" required rows={6} className="field" /></label>
          <SubmitButton pendingText="Sending…">Send message</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
