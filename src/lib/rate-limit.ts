import 'server-only';
import { headers } from 'next/headers';

/**
 * Small in-memory limiter for auth and lookup endpoints. Per server instance; for multi-instance
 * production deployments put a shared limiter (e.g. Upstash, Vercel WAF) in front as well.
 */
const buckets = new Map<string, { n: number; reset: number }>();

export async function rateLimit(scope: string, limit = 10, windowMs = 10 * 60 * 1000): Promise<boolean> {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || 'local';
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  b.n += 1;
  return b.n <= limit;
}
