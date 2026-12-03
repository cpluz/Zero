type BrandEnv = Record<string, string | boolean | undefined>;

export interface Brand {
  name: string;
  description: string;
  feedbackUrl: string | null;
  showLanding: boolean;
  mailboxSignIn: boolean;
}

const DEFAULT_DESCRIPTION =
  'Experience email the way you want with 0 - the first open source email app that puts your privacy and safety first.';

const readString = (env: BrandEnv, key: string): string | undefined => {
  const value = env[key];
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const readFlag = (env: BrandEnv, key: string, fallback: boolean): boolean => {
  const value = readString(env, key);
  if (value === undefined) return fallback;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`${key} must be "true" or "false", got "${value}"`);
};

const readUrl = (env: BrandEnv, key: string, fallback: string): string | null => {
  const value = readString(env, key) ?? fallback;
  if (value === 'none') return null;
  try {
    new URL(value);
  } catch {
    throw new Error(`${key} must be a URL or "none", got "${value}"`);
  }
  return value;
};

export const readBrand = (env: BrandEnv): Brand => ({
  name: readString(env, 'VITE_PUBLIC_BRAND_NAME') ?? 'Zero',
  description: readString(env, 'VITE_PUBLIC_BRAND_DESCRIPTION') ?? DEFAULT_DESCRIPTION,
  feedbackUrl: readUrl(env, 'VITE_PUBLIC_BRAND_FEEDBACK_URL', 'https://feedback.0.email'),
  showLanding: readFlag(env, 'VITE_PUBLIC_BRAND_SHOW_LANDING', true),
  mailboxSignIn: readFlag(env, 'VITE_PUBLIC_BRAND_MAILBOX_SIGN_IN', false),
});

export const brand = readBrand(import.meta.env);
