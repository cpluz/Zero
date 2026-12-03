import { signInWithMailbox } from './mailbox-sign-in';
import { describe, expect, it, vi } from 'vitest';

describe('signInWithMailbox', () => {
  it('posts trimmed credentials and reports success', async () => {
    const authFetch = vi.fn(async () => ({ error: null }));
    await expect(signInWithMailbox(authFetch, ' a@example.com ', 'pw')).resolves.toEqual({
      ok: true,
    });
    expect(authFetch).toHaveBeenCalledWith('/sign-in/mailbox', {
      method: 'POST',
      body: { email: 'a@example.com', password: 'pw' },
    });
  });

  it('does not call the server without both fields', async () => {
    const authFetch = vi.fn();
    expect(await signInWithMailbox(authFetch, ' ', 'pw')).toMatchObject({ ok: false });
    expect(await signInWithMailbox(authFetch, 'a@example.com', '')).toMatchObject({ ok: false });
    expect(authFetch).not.toHaveBeenCalled();
  });

  it('shows the server message', async () => {
    const authFetch = vi.fn(async () => ({
      error: { status: 401, message: 'Wrong email or password.' },
    }));
    expect(await signInWithMailbox(authFetch, 'a@example.com', 'pw')).toEqual({
      ok: false,
      message: 'Wrong email or password.',
    });
  });

  it('falls back to a generic message', async () => {
    const authFetch = vi.fn(async () => ({ error: { status: 500 } }));
    expect(await signInWithMailbox(authFetch, 'a@example.com', 'pw')).toEqual({
      ok: false,
      message: 'Sign-in failed. Try again.',
    });
  });

  it('reports a network failure', async () => {
    const authFetch = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    expect(await signInWithMailbox(authFetch, 'a@example.com', 'pw')).toMatchObject({
      ok: false,
      message: expect.stringContaining('connection'),
    });
  });
});
