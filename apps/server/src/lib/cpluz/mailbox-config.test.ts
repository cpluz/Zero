import { readMailboxSignInConfig } from './mailbox-config';
import { describe, expect, it } from 'vitest';

const complete = {
  CPLUZ_MAILBOX_SIGN_IN: 'true',
  IMAP_ENABLED: 'true',
  CREDENTIALS_ENCRYPTION_KEYS: '1:key',
  CPLUZ_PLATFORM_URL: 'https://cpluz.com/',
  CPLUZ_PLATFORM_MAIL_TOKEN: 'secret',
  CPLUZ_MAIL_IMAP_HOST: 'Mail.Example.net',
  CPLUZ_MAIL_IMAP_PORT: '993',
  CPLUZ_MAIL_SMTP_HOST: 'mail.example.net',
  CPLUZ_MAIL_SMTP_PORT: '587',
};

describe('readMailboxSignInConfig', () => {
  it('is disabled when the flag is unset or false', () => {
    expect(readMailboxSignInConfig({})).toEqual({ enabled: false });
    expect(readMailboxSignInConfig({ CPLUZ_MAILBOX_SIGN_IN: 'false' })).toEqual({
      enabled: false,
    });
  });

  it('reads a complete config', () => {
    expect(readMailboxSignInConfig(complete)).toEqual({
      enabled: true,
      platformUrl: 'https://cpluz.com',
      platformToken: 'secret',
      imap: { host: 'mail.example.net', port: 993, security: 'tls' },
      smtp: { host: 'mail.example.net', port: 587, security: 'starttls' },
    });
  });

  it('rejects an unknown flag value', () => {
    expect(() => readMailboxSignInConfig({ CPLUZ_MAILBOX_SIGN_IN: 'yes' })).toThrow(
      'CPLUZ_MAILBOX_SIGN_IN',
    );
  });

  it('requires IMAP to be enabled', () => {
    expect(() => readMailboxSignInConfig({ ...complete, IMAP_ENABLED: undefined })).toThrow(
      'IMAP_ENABLED',
    );
  });

  it.each([
    'CREDENTIALS_ENCRYPTION_KEYS',
    'CPLUZ_PLATFORM_URL',
    'CPLUZ_PLATFORM_MAIL_TOKEN',
    'CPLUZ_MAIL_IMAP_HOST',
    'CPLUZ_MAIL_SMTP_PORT',
  ])('fails when %s is missing', (key) => {
    expect(() => readMailboxSignInConfig({ ...complete, [key]: ' ' })).toThrow(key);
  });

  it('rejects a bad port', () => {
    expect(() => readMailboxSignInConfig({ ...complete, CPLUZ_MAIL_IMAP_PORT: '99999' })).toThrow(
      'CPLUZ_MAIL_IMAP_PORT',
    );
  });

  it('requires https for the platform, except localhost', () => {
    expect(() =>
      readMailboxSignInConfig({ ...complete, CPLUZ_PLATFORM_URL: 'http://cpluz.com' }),
    ).toThrow('https');
    expect(
      readMailboxSignInConfig({ ...complete, CPLUZ_PLATFORM_URL: 'http://localhost:4400' }),
    ).toMatchObject({ platformUrl: 'http://localhost:4400' });
  });
});
