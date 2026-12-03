const MAX_EMAIL_LENGTH = 320;
const PLATFORM_TIMEOUT_MS = 5000;
const EMAIL_PATTERN = /^[^\s@]+@([a-z0-9-]+(\.[a-z0-9-]+)+)$/;

export type Mailbox = { email: string; localPart: string; domain: string };

export const parseMailbox = (input: string): Mailbox | null => {
  const email = input.trim().toLowerCase();
  if (email.length > MAX_EMAIL_LENGTH) return null;
  const match = EMAIL_PATTERN.exec(email);
  if (!match) return null;
  const domain = match[1]!;
  return { email, localPart: email.slice(0, email.length - domain.length - 1), domain };
};

export class PlatformUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'PlatformUnavailableError';
  }
}

/**
 * Asks the cpluz platform whether `domain` has Cpluz Mail turned on.
 * Contract: GET {platformUrl}/v1/internal/mail/domain-status?domain={domain}, Bearer token;
 * 200 `{ "enabled": boolean }` (false for an unknown domain). Anything else is unavailable.
 */
export const isMailDomainEnabled = async (
  domain: string,
  platform: { url: string; token: string },
  fetcher: typeof fetch = fetch,
): Promise<boolean> => {
  const url = `${platform.url}/v1/internal/mail/domain-status?domain=${encodeURIComponent(domain)}`;
  let response: Response;
  try {
    response = await fetcher(url, {
      headers: { Authorization: `Bearer ${platform.token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(PLATFORM_TIMEOUT_MS),
    });
  } catch (error) {
    throw new PlatformUnavailableError('Could not reach the cpluz platform', { cause: error });
  }

  if (!response.ok)
    throw new PlatformUnavailableError(`cpluz platform answered ${response.status}`);

  const body: unknown = await response.json().catch(() => null);
  if (!body || typeof (body as { enabled?: unknown }).enabled !== 'boolean')
    throw new PlatformUnavailableError('cpluz platform sent an invalid domain response');
  return (body as { enabled: boolean }).enabled;
};
