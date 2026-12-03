import { describe, expect, it } from 'vitest';
import { readBrand } from './brand';

describe('readBrand', () => {
  it('keeps upstream defaults when no brand env is set', () => {
    const brand = readBrand({});
    expect(brand.name).toBe('Zero');
    expect(brand.feedbackUrl).toBe('https://feedback.0.email');
    expect(brand.showLanding).toBe(true);
    expect(brand.mailboxSignIn).toBe(false);
  });

  it('reads a custom brand', () => {
    const brand = readBrand({
      VITE_PUBLIC_BRAND_NAME: ' Cpluz Mail ',
      VITE_PUBLIC_BRAND_DESCRIPTION: 'Business email by Cpluz',
      VITE_PUBLIC_BRAND_FEEDBACK_URL: 'none',
      VITE_PUBLIC_BRAND_SHOW_LANDING: 'false',
      VITE_PUBLIC_BRAND_MAILBOX_SIGN_IN: 'true',
    });
    expect(brand).toEqual({
      name: 'Cpluz Mail',
      description: 'Business email by Cpluz',
      feedbackUrl: null,
      showLanding: false,
      mailboxSignIn: true,
    });
  });

  it('treats blank values as unset', () => {
    expect(readBrand({ VITE_PUBLIC_BRAND_NAME: '  ' }).name).toBe('Zero');
  });

  it('rejects an invalid landing flag', () => {
    expect(() => readBrand({ VITE_PUBLIC_BRAND_SHOW_LANDING: 'no' })).toThrow(
      'VITE_PUBLIC_BRAND_SHOW_LANDING',
    );
  });

  it('rejects an invalid feedback URL', () => {
    expect(() => readBrand({ VITE_PUBLIC_BRAND_FEEDBACK_URL: 'feedback' })).toThrow(
      'VITE_PUBLIC_BRAND_FEEDBACK_URL',
    );
  });
});
