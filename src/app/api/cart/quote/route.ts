import { NextResponse } from 'next/server';
import { z } from 'zod';
import { buildQuote } from '@/lib/pricing';
import { cartItemsSchema } from '@/lib/validation';

const body = z.object({
  items: cartItemsSchema,
  address: z.object({ state: z.string().max(80).optional(), pin: z.string().max(10).optional() }).optional(),
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid bag.' }, { status: 400 });
  const quote = await buildQuote(parsed.data.items, parsed.data.address);
  return NextResponse.json(quote, { headers: { 'Cache-Control': 'no-store' } });
}
