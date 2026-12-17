'use client';
import { useActionState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

type State = { error?: string; ok?: string } | undefined;

export function SubmitButton({ children, className = 'btn-primary', pendingText }: { children: ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingText ?? 'Saving…' : children}
    </button>
  );
}

/** Form bound to a server action with inline success / error feedback. */
export function ActionForm({
  action, children, className = '',
}: {
  action: (s: State, fd: FormData) => Promise<State>;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error && <p className="mt-3 text-sm text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="mt-3 text-sm text-emerald-700" role="status">{state.ok}</p>}
    </form>
  );
}
