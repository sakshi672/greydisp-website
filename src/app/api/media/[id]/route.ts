import { one } from '@/lib/db';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });
  const m = await one<{ content_type: string; data: Uint8Array }>(`select content_type, data from media where id = $1`, [id]);
  if (!m) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(m.data), {
    headers: { 'Content-Type': m.content_type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
