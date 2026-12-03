import { signInWithMailbox } from '@/lib/mailbox-sign-in';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { $fetch } from '@/lib/auth-client';

const inputClass =
  'h-12 w-full rounded-lg border border-[#2A2A2A] bg-[#0F0F0F] px-3 text-base text-white placeholder:text-[#6B6B6B] focus:border-[#28ACE2] focus:outline-none';

export function MailboxSignInForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await signInWithMailbox($fetch, email, password);
    setPending(false);
    if (result.ok) onSignedIn();
    else setError(result.message);
  };

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-3" noValidate>
      <label className="flex flex-col gap-1 text-sm text-[#B7B7B7]">
        Email
        <input
          type="email"
          name="email"
          autoComplete="username"
          placeholder="you@yourdomain.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          required
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-[#B7B7B7]">
        Password
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
          required
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-orange-400">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-lg bg-white text-base font-medium text-black hover:bg-white/90"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
