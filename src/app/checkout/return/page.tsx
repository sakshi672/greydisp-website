import { ReturnVerifier } from '@/components/checkout/ReturnVerifier';

export const metadata = { title: 'Confirming payment', robots: { index: false } };

/** Redirect-based gateways (Cashfree) return here; the server then verifies status with the gateway. */
export default async function ReturnPage({ searchParams }: { searchParams: Promise<{ order?: string; t?: string }> }) {
  const { order, t } = await searchParams;
  return (
    <div className="grid min-h-[70vh] place-items-center bg-paper pt-24">
      <ReturnVerifier orderNumber={order ?? ''} token={t ?? ''} />
    </div>
  );
}
