import 'server-only';
import { query } from './db';

/**
 * Transactional email. Uses Resend (https://resend.com) when RESEND_API_KEY and EMAIL_FROM are set.
 * Otherwise messages are recorded in the email_outbox table (visible in Admin → Orders) so nothing is silently lost.
 */
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    await query(`insert into email_outbox (to_email, subject, body, status) values ($1, $2, $3, 'not_sent_unconfigured')`, [to, subject, text]);
    if (process.env.NODE_ENV !== 'production') console.info(`[email:outbox] to=${to} subject="${subject}"`);
    return;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    await query(`insert into email_outbox (to_email, subject, body, status) values ($1, $2, $3, 'sent')`, [to, subject, text]);
  } catch (e) {
    await query(`insert into email_outbox (to_email, subject, body, status, error) values ($1, $2, $3, 'failed', $4)`, [
      to, subject, text, String(e).slice(0, 500),
    ]);
  }
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}
