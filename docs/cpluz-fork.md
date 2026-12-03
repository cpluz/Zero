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

  | Variable                         | Cpluz value                | Effect                                                                                                                                      |
  | -------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
  | `VITE_PUBLIC_BRAND_NAME`         | `Cpluz Mail`               | Page title, alt text, onboarding, voice button                                                                                              |
  | `VITE_PUBLIC_BRAND_DESCRIPTION`  | `Business email by Cpluz.` | Meta description                                                                                                                            |
  | `VITE_PUBLIC_BRAND_FEEDBACK_URL` | `none`                     | Sidebar feedback link; `none` hides it                                                                                                      |
  | `VITE_PUBLIC_BRAND_SHOW_LANDING` | `false`                    | `false` sends `/`, `/home`, `/about`, `/terms`, `/privacy`, `/pricing`, `/contributors`, `/hr` to `/login` and hides the login "Back to home" and footer links |

- Images: replaced in place in `apps/mail/public/`: `white-icon.svg`, `black-icon.svg`, `favicon.ico`, `og.png`, `icons-pwa/*.png`. Icons use the "C" from the Cpluz logo on `#28ACE2`.
- PWA: `apps/mail/public/manifest.json` holds the Cpluz name and colours.
- Copy: `apps/mail/messages/en.json` uses brand-neutral wording where it named Zero.

Pages hidden by `SHOW_LANDING=false` (about, terms, privacy and others) still contain Zero's text and are not branded.
