import {
  isMailDomainEnabled,
  parseMailbox,
  PlatformUnavailableError,
  type Mailbox,
} from './mail-domain';
import { readMailboxSignInConfig, type MailboxSignInConfig } from './mailbox-config';
import { cloudflareSocketFactory } from '../mail-transport/cloudflare-socket';
import { imapConnectionsRouter } from '../../trpc/routes/imap';
import { APIError, createAuthEndpoint } from 'better-auth/api';
import type { HonoContext, SessionUser } from '../../ctx';
import { CredentialCipher } from '../crypto/credentials';
import { setSessionCookie } from 'better-auth/cookies';
import { testImapSmtpSettings } from '../driver/imap';
import type { BetterAuthPlugin } from 'better-auth';
import { getContext } from 'hono/context-storage';
import { getBrowserTimezone } from '../timezones';
import { defaultUserSettings } from '../schemas';
import { Ratelimit } from '@upstash/ratelimit';
import { getZeroDB } from '../server-utils';
import { redis } from '../services';
import { env } from '../../env';

type EnabledConfig = Extract<MailboxSignInConfig, { enabled: true }>;

const LOG = '[cpluz.mailbox-sign-in]';

const limiter = (key: string, limit: number) =>
  new Ratelimit({
    redis: redis(),
    limiter: Ratelimit.slidingWindow(limit, '10m'),
    prefix: `ratelimit:cpluz-mailbox-sign-in-${key}`,
  });

const assertNotRateLimited = async (email: string, ip: string) => {
  const [byEmail, byIp] = await Promise.all([
    limiter('email', 10).limit(email),
    limiter('ip', 30).limit(ip),
  ]);
  if (!byEmail.success || !byIp.success) {
    console.warn(LOG, 'rate limited', { email, ip });
    throw new APIError('TOO_MANY_REQUESTS', {
      message: 'Too many sign-in attempts. Try again in a few minutes.',
    });
  }
};

const assertDomainEnabled = async (mailbox: Mailbox, config: EnabledConfig) => {
  let enabled: boolean;
  try {
    enabled = await isMailDomainEnabled(mailbox.domain, {
      url: config.platformUrl,
      token: config.platformToken,
    });
  } catch (error) {
    if (!(error instanceof PlatformUnavailableError)) throw error;
    console.error(LOG, 'platform check failed', { domain: mailbox.domain, error: String(error) });
    throw new APIError('SERVICE_UNAVAILABLE', {
      message: 'Sign-in is temporarily unavailable. Try again shortly.',
    });
  }
  if (!enabled) {
    console.warn(LOG, 'domain not enabled', { domain: mailbox.domain });
    throw new APIError('FORBIDDEN', { message: 'This domain is not set up for Cpluz Mail.' });
  }
};

const serverSettings = (mailbox: Mailbox, config: EnabledConfig) => ({
  imap: { ...config.imap, username: mailbox.email },
  smtp: { ...config.smtp, username: mailbox.email },
});

const assertPasswordValid = async (mailbox: Mailbox, password: string, config: EnabledConfig) => {
  const result = await testImapSmtpSettings(
    { ...serverSettings(mailbox, config), auth: { method: 'password', password } },
    cloudflareSocketFactory,
  );
  if (result.imap.ok && result.smtp.ok) return;
  const failed = !result.imap.ok ? result.imap : result.smtp;
  if (failed.kind === 'auth') {
    console.warn(LOG, 'wrong password', { email: mailbox.email });
    throw new APIError('UNAUTHORIZED', { message: 'Wrong email or password.' });
  }
  console.error(LOG, 'mail server check failed', { email: mailbox.email, error: failed.error });
  throw new APIError('SERVICE_UNAVAILABLE', {
    message: 'The mail server is not responding. Try again shortly.',
  });
};

const storedPasswordMatches = async (userId: string, connectionId: string, password: string) => {
  const settings = await (await getZeroDB(userId)).findImapSettings(connectionId);
  if (!settings || settings.status !== 'active') return false;
  const stored = await new CredentialCipher(env.CREDENTIALS_ENCRYPTION_KEYS).decrypt(
    { ciphertext: settings.encryptedSecret, iv: settings.iv, keyVersion: settings.keyVersion },
    connectionId,
  );
  return stored === password;
};

const ensureMailboxConnection = async (
  user: SessionUser,
  mailbox: Mailbox,
  password: string,
  config: EnabledConfig,
) => {
  const db = await getZeroDB(user.id);
  const existing = (await db.findManyConnections()).find((c) => c.email === mailbox.email);
  if (existing && (await storedPasswordMatches(user.id, existing.id, password))) return;

  const c = getContext<HonoContext>();
  const caller = imapConnectionsRouter.createCaller({
    c,
    auth: c.var.auth,
    autumn: c.var.autumn,
    sessionUser: user,
  });
  const result = await caller.create({
    email: mailbox.email,
    password,
    ...serverSettings(mailbox, config),
    serverSavesSent: false,
  });
  console.log(LOG, result.created ? 'connection created' : 'connection updated', {
    email: mailbox.email,
  });
};

export const cpluzMailboxSignIn = () =>
  ({
    id: 'cpluz-mailbox-sign-in',
    endpoints: {
      signInMailbox: createAuthEndpoint('/sign-in/mailbox', { method: 'POST' }, async (ctx) => {
        const config = readMailboxSignInConfig(env as unknown as Record<string, string>);
        if (!config.enabled) throw new APIError('NOT_FOUND');

        const body = (ctx.body ?? {}) as { email?: unknown; password?: unknown };
        const mailbox = typeof body.email === 'string' ? parseMailbox(body.email) : null;
        const password = typeof body.password === 'string' ? body.password : '';
        if (!mailbox || !password || password.length > 1024)
          throw new APIError('BAD_REQUEST', { message: 'Enter your email and password.' });

        const ip = ctx.headers?.get('cf-connecting-ip') ?? 'unknown';
        await assertNotRateLimited(mailbox.email, ip);
        await assertDomainEnabled(mailbox, config);
        await assertPasswordValid(mailbox, password, config);

        const adapter = ctx.context.internalAdapter;
        let user = (await adapter.findUserByEmail(mailbox.email))?.user;
        if (!user) {
          user = await adapter.createUser(
            { email: mailbox.email, name: mailbox.localPart, emailVerified: true },
            ctx,
          );
          await (
            await getZeroDB(user.id)
          ).insertUserSettings({ ...defaultUserSettings, timezone: getBrowserTimezone() });
          console.log(LOG, 'user created', { email: mailbox.email });
        }

        await ensureMailboxConnection(user as SessionUser, mailbox, password, config);

        const session = await adapter.createSession(user.id, ctx);
        await setSessionCookie(ctx, { session, user });
        console.log(LOG, 'signed in', { email: mailbox.email });
        return ctx.json({ user: { id: user.id, email: user.email, name: user.name } });
      }),
    },
  }) satisfies BetterAuthPlugin;
