# Cpluz fork

> How the Cpluz Mail fork is branded and how it stays in sync with upstream Zero.

## Branches

| Branch  | Role                                                                                      |
| ------- | ----------------------------------------------------------------------------------------- |
| `main`  | Exact mirror of [Mail-0/Zero](https://github.com/Mail-0/Zero) `main`. Never commit to it. |
| `cpluz` | Product branch: upstream plus Cpluz branding. Deploy from here.                           |

Upstream publishes no releases, so `main` is the update source.

## Upstream sync

[`.github/workflows/cpluz-sync-upstream.yml`](../.github/workflows/cpluz-sync-upstream.yml) runs every Monday at 03:00 UTC and on demand:

1. Fast-forwards `main` from upstream through the GitHub "sync fork" API.
2. If `main` has commits not in `cpluz`, opens a PR `main → cpluz` (one at a time).

Merge the PR with a merge commit, not squash, so the next sync only carries new commits. Resolve conflicts in the PR.

Pushing upstream changes that touch `.github/workflows/` needs a token with the `workflow` scope. If the sync fails on such a change, add a fine-grained token as the repository secret `SYNC_TOKEN`.

The workflow only runs on schedule from the repository's default branch, so `cpluz` must be the default branch.

## Branding

Keep fork changes small so upstream merges stay clean.

- Text: [`apps/mail/lib/brand.ts`](../apps/mail/lib/brand.ts) reads these build-time variables. Unset values keep Zero's defaults.

  | Variable                            | Cpluz value                | Effect                                                                                                                                                         |
  | ----------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `VITE_PUBLIC_BRAND_NAME`            | `Cpluz Mail`               | Page title, alt text, onboarding, voice button                                                                                                                 |
  | `VITE_PUBLIC_BRAND_DESCRIPTION`     | `Business email by Cpluz.` | Meta description                                                                                                                                               |
  | `VITE_PUBLIC_BRAND_FEEDBACK_URL`    | `none`                     | Sidebar feedback link; `none` hides it                                                                                                                         |
  | `VITE_PUBLIC_BRAND_MAILBOX_SIGN_IN` | `true`                     | Email and password form on the login page; see [Mailbox sign-in](#mailbox-sign-in)                                                                             |
  | `VITE_PUBLIC_BRAND_SHOW_LANDING`    | `false`                    | `false` sends `/`, `/home`, `/about`, `/terms`, `/privacy`, `/pricing`, `/contributors`, `/hr` to `/login` and hides the login "Back to home" and footer links |

- Images: replaced in place in `apps/mail/public/`: `white-icon.svg`, `black-icon.svg`, `favicon.ico`, `og.png`, `icons-pwa/*.png`. Icons use the "C" from the Cpluz logo on `#28ACE2`.
- PWA: `apps/mail/public/manifest.json` holds the Cpluz name and colours.
- Copy: `apps/mail/messages/en.json` uses brand-neutral wording where it named Zero.

Pages hidden by `SHOW_LANDING=false` (about, terms, privacy and others) still contain Zero's text and are not branded.

## Mailbox sign-in

Customers sign in with the mailbox address and password created in the cpluz platform. Google sign-in becomes optional.

```mermaid
sequenceDiagram
  participant U as Browser
  participant Z as Webmail server
  participant P as cpluz platform
  participant M as WHM mail server
  U->>Z: POST /api/auth/sign-in/mailbox {email, password}
  Z->>Z: rate limit (10 per email, 30 per IP, per 10 min)
  Z->>P: GET /v1/internal/mail/domain-status?domain=…
  P-->>Z: {enabled}
  Z->>M: IMAP + SMTP login
  Z->>Z: find or create user, save IMAP connection (password encrypted)
  Z-->>U: session cookie
```

- Code: [`apps/server/src/lib/cpluz/`](../apps/server/src/lib/cpluz/) (better-auth plugin, config, domain check) and [`apps/mail/components/cpluz/mailbox-sign-in-form.tsx`](../apps/mail/components/cpluz/mailbox-sign-in-form.tsx).
- The domain check fails closed: if the platform is down or answers badly, sign-in is refused.
- The stored IMAP connection is reused while the password matches; a changed password updates it.
- A disabled domain blocks new sign-ins only. Existing sessions last until they expire (30 days).

Platform contract (the platform implements it):

- `GET /v1/internal/mail/domain-status?domain=<domain>` with `Authorization: Bearer <CPLUZ_PLATFORM_MAIL_TOKEN>`.
- `200 {"enabled": true|false}`; an unknown domain is `false`. Anything else counts as unavailable.
- Implemented in [cpluz/platform](https://github.com/cpluz/platform) (`lib/mailhosting/http.ts`); the token is the platform's `CPLUZ_MAIL_INTERNAL_TOKEN`.

Server variables (all required when the flag is `true`; the server refuses to start otherwise):

| Variable                         | Example              | Notes                                                            |
| -------------------------------- | -------------------- | ---------------------------------------------------------------- |
| `CPLUZ_MAILBOX_SIGN_IN`          | `true`               | Also needs `IMAP_ENABLED=true` and `CREDENTIALS_ENCRYPTION_KEYS` |
| `CPLUZ_PLATFORM_URL`             | `https://cpluz.com`  | https only, except localhost                                     |
| `CPLUZ_PLATFORM_MAIL_TOKEN`      | secret               | Shared with the platform                                         |
| `CPLUZ_MAIL_IMAP_HOST` / `_PORT` | WHM hostname / `993` | 993 and 465 use TLS, other ports STARTTLS                        |
| `CPLUZ_MAIL_SMTP_HOST` / `_PORT` | WHM hostname / `465` |                                                                  |

Frontend: `VITE_PUBLIC_BRAND_MAILBOX_SIGN_IN=true` shows the email and password form instead of the provider buttons.
