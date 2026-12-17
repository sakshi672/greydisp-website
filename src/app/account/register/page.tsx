import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { registerAction } from '../actions';

export const metadata = { title: 'Create account' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '/account' } = await searchParams;
  if (await currentUser()) redirect('/account');
  return (
    <div className="grid min-h-screen place-items-center bg-ivory px-5 pb-16 pt-28">
      <div className="card w-full max-w-md p-8 sm:p-10">
        <h1 className="font-display text-3xl font-medium tracking-tight">Create account</h1>
        <ActionForm action={registerAction} className="mt-8 space-y-4">
          <input type="hidden" name="next" value={next} />
          <label className="block"><span className="label">Full name</span><input name="name" autoComplete="name" required className="field" /></label>
          <label className="block"><span className="label">Email</span><input name="email" type="email" autoComplete="email" required className="field" /></label>
          <label className="block"><span className="label">Password (at least 10 characters)</span><input name="password" type="password" minLength={10} autoComplete="new-password" required className="field" /></label>
          <SubmitButton className="btn-primary w-full" pendingText="Creating…">Create account</SubmitButton>
        </ActionForm>
        <p className="mt-6 text-center text-sm text-charcoal/60">
          Already have an account? <Link href={`/account/login?next=${encodeURIComponent(next)}`} className="text-walnut underline-offset-4 hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
