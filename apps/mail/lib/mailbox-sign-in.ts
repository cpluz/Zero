export type MailboxSignInResult = { ok: true } | { ok: false; message: string };

type AuthFetch = (
  path: string,
  options: { method: 'POST'; body: { email: string; password: string } },
) => Promise<{ error?: { message?: string; status?: number } | null }>;

const FALLBACK_MESSAGE = 'Sign-in failed. Try again.';

export const signInWithMailbox = async (
  authFetch: AuthFetch,
  email: string,
  password: string,
): Promise<MailboxSignInResult> => {
  const trimmed = email.trim();
  if (!trimmed || !password) return { ok: false, message: 'Enter your email and password.' };
  try {
    const { error } = await authFetch('/sign-in/mailbox', {
      method: 'POST',
      body: { email: trimmed, password },
    });
    if (!error) return { ok: true };
    return { ok: false, message: error.message || FALLBACK_MESSAGE };
  } catch (error) {
    console.error('[mailbox-sign-in] request failed', error);
    return { ok: false, message: 'Could not reach the server. Check your connection.' };
  }
};
