import { z } from 'zod';

export const cartItemsSchema = z
  .array(z.object({ productId: z.string().min(1).max(64), quantity: z.number().int().min(1).max(99) }))
  .max(20);

export const customerSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email').max(200),
  phone: z
    .string()
    .trim()
    .transform((s) => s.replace(/[\s-]/g, ''))
    .refine((s) => /^(\+91)?[6-9]\d{9}$/.test(s), 'Please enter a valid 10-digit Indian mobile number'),
});

export const addressSchema = z.object({
  house: z.string().trim().min(1, 'Required').max(120),
  street: z.string().trim().min(1, 'Required').max(160),
  locality: z.string().trim().max(120).default(''),
  city: z.string().trim().min(2, 'Required').max(80),
  state: z.string().trim().min(2, 'Required').max(80),
  pin: z.string().trim().regex(/^[1-9]\d{5}$/, 'Please enter a valid 6-digit PIN code'),
  country: z.literal('India', { errorMap: () => ({ message: 'We currently ship within India only' }) }),
});

export const checkoutSchema = z.object({
  items: cartItemsSchema.min(1),
  customer: customerSchema,
  address: addressSchema,
  saveAddress: z.boolean().optional(),
});

export function firstError(e: z.ZodError) {
  const i = e.issues[0];
  return i ? `${i.path.join('.')}: ${i.message}` : 'Invalid input';
}
