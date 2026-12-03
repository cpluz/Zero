export type MailServer = { host: string; port: number; security: 'tls' | 'starttls' };

export type MailboxSignInConfig =
  | { enabled: false }
  | {
      enabled: true;
      platformUrl: string;
      platformToken: string;
      imap: MailServer;
      smtp: MailServer;
    };

type Env = Record<string, string | undefined>;

const IMPLICIT_TLS_PORTS = new Set([993, 465]);

const required = (env: Env, key: string) => {
  const value = env[key]?.trim();
  if (!value) throw new Error(`${key} is required when CPLUZ_MAILBOX_SIGN_IN is "true"`);
  return value;
};

const readServer = (env: Env, prefix: string): MailServer => {
  const host = required(env, `${prefix}_HOST`).toLowerCase();
  const rawPort = required(env, `${prefix}_PORT`);
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(`${prefix}_PORT must be a port number, got "${rawPort}"`);
  return { host, port, security: IMPLICIT_TLS_PORTS.has(port) ? 'tls' : 'starttls' };
};

const readUrl = (env: Env, key: string) => {
  const value = required(env, key).replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${key} must be a URL, got "${value}"`);
  }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost')
    throw new Error(`${key} must use https`);
  return value;
};

export const readMailboxSignInConfig = (env: Env): MailboxSignInConfig => {
  const flag = env.CPLUZ_MAILBOX_SIGN_IN?.trim();
  if (!flag || flag === 'false') return { enabled: false };
  if (flag !== 'true')
    throw new Error(`CPLUZ_MAILBOX_SIGN_IN must be "true" or "false", got "${flag}"`);
  if (env.IMAP_ENABLED !== 'true')
    throw new Error('IMAP_ENABLED must be "true" when CPLUZ_MAILBOX_SIGN_IN is "true"');
  required(env, 'CREDENTIALS_ENCRYPTION_KEYS');

  return {
    enabled: true,
    platformUrl: readUrl(env, 'CPLUZ_PLATFORM_URL'),
    platformToken: required(env, 'CPLUZ_PLATFORM_MAIL_TOKEN'),
    imap: readServer(env, 'CPLUZ_MAIL_IMAP'),
    smtp: readServer(env, 'CPLUZ_MAIL_SMTP'),
  };
};
