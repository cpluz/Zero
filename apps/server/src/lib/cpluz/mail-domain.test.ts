import { isMailDomainEnabled, parseMailbox, PlatformUnavailableError } from './mail-domain';
import { describe, expect, it, vi } from 'vitest';

const platform = { url: 'https://cpluz.com', token: 'secret' };

const respond = (status: number, body?: unknown) =>
  vi.fn(async () =>
    body === undefined
      ? new Response(null, { status })
      : new Response(JSON.stringify(body), { status }),
  ) as unknown as typeof fetch;

describe('parseMailbox', () => {
  it('normalises and splits an address', () => {
    expect(parseMailbox('  Billing@Example.COM ')).toEqual({
      email: 'billing@example.com',
      localPart: 'billing',
      domain: 'example.com',
    });
  });

  it.each(['', 'no-at-sign', 'a@b', 'a b@example.com', 'a@@example.com', 'a@-.'])(
    'rejects %j',
    (input) => expect(parseMailbox(input)).toBeNull(),
  );

  it('rejects overlong addresses', () => {
    expect(parseMailbox(`${'a'.repeat(320)}@example.com`)).toBeNull();
  });
});

describe('isMailDomainEnabled', () => {
  it('sends the token and reads the flag', async () => {
    const fetcher = respond(200, { enabled: true });
    await expect(isMailDomainEnabled('example.com', platform, fetcher)).resolves.toBe(true);
    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(url).toBe('https://cpluz.com/v1/internal/mail/domains/example.com');
    expect(init.headers.Authorization).toBe('Bearer secret');
  });

  it('returns false for a disabled domain', async () => {
    await expect(
      isMailDomainEnabled('example.com', platform, respond(200, { enabled: false })),
    ).resolves.toBe(false);
  });

  it('returns false for an unknown domain', async () => {
    await expect(isMailDomainEnabled('example.com', platform, respond(404))).resolves.toBe(false);
  });

  it.each([
    ['a server error', respond(500)],
    ['a rejected token', respond(401)],
    ['an invalid body', respond(200, { enabled: 'yes' })],
    [
      'a network failure',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }) as unknown as typeof fetch,
    ],
  ])('fails closed on %s', async (_, fetcher) => {
    await expect(isMailDomainEnabled('example.com', platform, fetcher)).rejects.toBeInstanceOf(
      PlatformUnavailableError,
    );
  });
});
