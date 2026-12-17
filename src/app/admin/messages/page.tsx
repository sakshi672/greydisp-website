import { query } from '@/lib/db';
import { formatDateTime } from '@/components/orders/OrderParts';

export const metadata = { title: 'Messages' };

export default async function AdminMessages() {
  const msgs = await query<{ id: string; name: string; email: string; message: string; created_at: string }>(
    `select id, name, email, message, created_at from contact_messages order by created_at desc limit 200`,
  );
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Messages</h1>
      {msgs.length === 0 ? <p className="text-sm text-charcoal/55">No messages yet.</p> : (
        <ul className="space-y-3">
          {msgs.map((m) => (
            <li key={m.id} className="card p-5 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-medium">{m.name} · <a className="text-walnut hover:underline" href={`mailto:${m.email}`}>{m.email}</a></p>
                <p className="text-xs text-charcoal/50">{formatDateTime(m.created_at)}</p>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-charcoal/75">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
