import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { loginAction } from '../actions';

export const metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '/account' } = await searchParams;
  const u = await currentUser();
  if (u) redirect(u.role === 'admin' && next.startsWith('/admin') ? next : next.startsWith('/admin') ? '/account' : next);
  return (
    <div className="grid min-h-screen place-items-center bg-ivory px-5 pb-16 pt-28">
      <div className="card w-full max-w-md p-8 sm:p-10">
        <h1 className="font-display text-3xl font-medium tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm text-charcoal/60">View orders, track deliveries and save addresses.</p>
        <ActionForm action={loginAction} className="mt-8 space-y-4">
          <input type="hidden" name="next" value={next} />
          <label className="block"><span className="label">Email</span><input name="email" type="email" autoComplete="email" required className="field" /></label>
          <label className="block"><span className="label">Password</span><input name="password" type="password" autoComplete="current-password" required className="field" /></label>
          <SubmitButton className="btn-primary w-full" pendingText="Signing in…">Sign in</SubmitButton>
        </ActionForm>
        <p className="mt-6 text-center text-sm text-charcoal/60">
          New to Greydisp? <Link href={`/account/register?next=${encodeURIComponent(next)}`} className="text-walnut underline-offset-4 hover:underline">Create an account</Link>
        </p>
        <p className="mt-2 text-center text-xs text-charcoal/50">You can also check out as a guest.</p>
      </div>
    </div>
  );
}
