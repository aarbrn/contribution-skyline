# contribution-skyline: plan

Project name: `contribution-skyline` (chosen 2026-12-17). Public repo: `aarbrn/contribution-skyline`.

## Goal
A one-page site that presents one developer's GitHub activity honestly, with a modern look. At the top is a 3D contribution skyline where **public work is solid and private work is frosted glass**. Below it are 2D sections and a link-preview image. It is built for `aarbrn` first, and the code takes a `login` parameter so other users could be supported later (not built now).

**Audience:** non-technical visitors first, engineers second. A visitor should get the headline in about 10 seconds; detail and methodology sit further down.

## Fixed decisions
| Area | Decision |
|---|---|
| Data source | GitHub's API only (GraphQL; REST only where GraphQL lacks the data) |
| Private work | Derived per day from GitHub's anonymous private counts. No extra access, so private repo and org names are never visible to the app |
| Look | Dark minimal: near-black, one accent color, crisp type, restrained motion |
| Framework | Next.js (App Router) + TypeScript (strict), Tailwind CSS |
| Hosting | Vercel Hobby (free); `*.vercel.app` until a domain is chosen |
| Cache | Daily ISR (`revalidate = 86400`) and nothing else |
| 3D | three.js through React Three Fiber |
| Charts | Hand-written SVG with `d3-scale` |
| OG image | `next/og` |
| Tests and CI | Vitest + Testing Library, Playwright, GitHub Actions, Lighthouse CI |
| Repo | Public from the first push |

## Verified facts (read-only spike, 2026-12-17)
Contribution totals for `aarbrn`:

| Year | Calendar | Private (`restrictedContributionsCount`) | Public: commits / PRs / reviews / issues / repos created | Public + private |
|---|---|---|---|---|
| 2023 | 55 | 43 | 5 / 4 / 1 / 0 / 1 | 54 (off by one; explain in F2) |
| 2024 | 708 | 590 | 64 / 29 / 23 / 0 / 2 | 708, exact |
| 2025 | 852 | 852 | all 0 | 852 |
| 2026 | 3,766 | 3,766 | all 0 | 3,766 |

What the totals show: public open-source work in 2023–24, then all-private product work in 2025–26. This project's own public commits add solid towers from December 2026.

GitHub API facts that shape the design:
- **`contributionsCollection`:** each query covers at most 1 year, so make one aliased query per year. `maxRepositories` is at most 100. Private contributions show up only as `restrictedContributionsCount` and inside calendar day counts. https://docs.github.com/en/graphql/reference/users
- **What counts as a contribution:** a linked email, the default or `gh-pages` branch, no forks, dated by author date. https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference
- **GraphQL needs a token.** The limit is 5,000 points an hour per user, and a per-year query costs about 1 point. https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api
- **Freshness:** new contributions can take up to 24 hours to appear, so a daily rebuild loses nothing. https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/troubleshooting-missing-contributions
- **Commit search:** default branch only, at most 1,000 results, 30 requests a minute. A quoted phrase such as `"Co-Authored-By: Claude"` works. https://docs.github.com/en/rest/search/search#search-commits
- **Advisory GHSA-wx4j-mvgx-mqwp:** satori, the engine under `next/og`, mis-escaped SVG before 0.33.5. https://github.com/advisories/GHSA-wx4j-mvgx-mqwp

## Engineering rules (apply to every feature)
1. **Scope is this file.** Build exactly the feature as written. Nothing extra: no pagination UI, year switcher, settings, options or "while I'm here" changes. Anything new needs Aaron's yes first and is added to this file before work starts.
2. **Treat all text from GitHub as untrusted** (names, bios, repo names, descriptions, URLs, emoji, avatar URLs).
   - Render it only as React text nodes, including inside SVG. `react/no-danger` is a lint error.
   - Never use `innerHTML` or build SVG or HTML by joining strings. Never use `descriptionHTML` or any other `*HTML` field.
   - Every `href` and `src` built from GitHub data goes through `safeUrl()`, which allows only `http:` and `https:`.
   - Every component that renders GitHub text gets a test with malicious fixtures.
3. **Validate every input.**
   - Check `login` against GitHub's username rule at the data-layer boundary.
   - Parse every API response with zod as untrusted input.
   - Fail the build with a clear message if a required env var is missing.
   - The MVP has no query parameters. Any route added later validates its params.
4. **Keep caching proportionate.** Daily ISR is the only cache: no database, Redis, client-side GitHub fetches, SWR or React Query library, or service worker. The README explains why, and what multi-user would need.
5. **Secrets.**
   - One read-only token, `GITHUB_TOKEN`, used only on the server (`import "server-only"`). Never `NEXT_PUBLIC_`.
   - Never print, log, echo, commit or put it in a fixture. Never `cat` `.env*` files.
   - The token is a fine-grained PAT (resource owner `aarbrn`, repository access "Public repositories (read-only)", no account permissions). If fine-grained tokens can't run these GraphQL queries, fall back to a classic PAT with **no scopes**. Verify in F1.
6. **Privacy.**
   - Request `isPrivate` on every repository node and drop private ones before anything else touches the data. A test covers this.
   - No private repo or org name may reach fixtures, logs or the page.
   - Don't use the `gh` CLI's token for app data or fixtures; it has broad private access.
7. **Dependencies.**
   - The login shell has npm 10.9.9, which ignores `min-release-age`. Always install with `npm install --before="$(date -v-30d +%Y-%m-%d)" …`.
   - Scaffold with `npx create-next-app@<version> --skip-install`, using a version published at least 30 days ago.
   - Each feature plan lists new packages with versions and publish dates (`npm view <pkg>@<ver> time --json`).
8. **Accessibility.** WCAG AA contrast in the dark theme. Every chart has a text alternative. Respect `prefers-reduced-motion`. Keyboard reachable.
9. **Simplicity.** Use the minimum code that meets the acceptance criteria. No abstractions for single-use code.

## Architecture
- `lib/github/`: server-only GraphQL client, queries, zod schemas, `validateLogin`, the `isPrivate` filter. Pages past 100 nodes inside the API calls (not in the UI). Logs `rateLimit { cost }` as a number.
- `lib/derive/`: pure functions that turn API data into daily public and private counts, headline numbers, rhythm, languages and the reconciliation report.
- `lib/safe/`: `safeUrl()` and shared helpers for untrusted text.
- `content/`: typed config that Aaron writes himself (role line, featured projects, self-reported stack).
- `app/page.tsx`: statically generated with `revalidate = 86400`. `app/opengraph-image.tsx` renders the OG image.
- `components/`: sections, the 2D skyline (server-rendered SVG) and the 3D skyline (client-only, lazy-loaded).

## MVP features, in order
Each feature runs through plan → plan audit → build → build audit. The acceptance criteria below are the minimum; the feature plan can make them more specific but not wider.

### F0: Scaffold and CI
- Next.js App Router + strict TypeScript + Tailwind + ESLint (`react/no-danger`: error) + Vitest + Testing Library + Playwright.
- npm scripts: `typecheck`, `lint`, `test`, `build`, `e2e`.
- `.gitignore` covers `.env*.local`.
- Commit the `AGENTS.md` that create-next-app generates (`next dev` rewrites it whenever it detects a coding agent).
- Replace create-next-app's boilerplate `README.md` with a one-line stub; F11 writes the real README.
- GitHub Actions workflow: `npm ci`, typecheck, lint, test, build. Once it exists, the build gets the token from the repository secret `SKYLINE_GITHUB_TOKEN`, exposed to the build step as env `GITHUB_TOKEN` (GitHub forbids secret names that start with `GITHUB_`).
- **Done when:** every script passes locally on a placeholder page.

### F1: GitHub data layer
- One aliased query per contribution year (`contributionYears`), returning:
  - the calendar (date and count) and per-type totals;
  - `restrictedContributionsCount`;
  - dated public contributions: commits per repo per day (`occurredAt`, `commitCount`), PRs (including merged state and repo owner), reviews, issues, repos created;
  - for each repo: `isPrivate`, `url`, `description`, `homepageUrl`, and language sizes;
  - the user's name and avatar URL.
- `validateLogin`, zod schemas, the `isPrivate` filter, and a fail-fast check for the env var.
- Record fixtures with a script that uses the app's own client and the read-only token. Before committing them, confirm they contain no tokens, headers or private repos.
- **Done when:** unit tests pass on the fixtures, and one live run prints totals that match the spike table.

### F2: Derived split and reconciliation
- Daily public counts, and daily private = max(0, calendar − public).
- Headline numbers: contributions in the last 12 months, % private over the last 12 months, longest streak.
- Rhythm: totals by day of week and by month, including private days.
- Language mix per year: each public repo's language sizes, weighted by Aaron's commit count in that repo. Labeled as an approximation.
- Reconciliation report per year:
  - sum of derived private days vs `restrictedContributionsCount`;
  - calendar total vs public + private.
  - Gaps are reported, never hidden.
- Explain and document 2023's off-by-one and how calendar dates relate to UTC `occurredAt` timestamps.
- **Done when:** tests pass on the fixtures, 2024 reconciles exactly, and any remaining gap is documented with its cause.

### F3: Safety utilities and the XSS test harness
- `safeUrl()`.
- Shared malicious fixtures:
  - `<img src=x onerror=alert(1)>`
  - `</svg><script>alert(1)</script>`
  - `javascript:alert(1)` and `data:` URLs
  - emoji and `:shortcodes:`
  - RTL-override characters
  - very long strings
- A Testing Library helper that asserts no element was injected and the text shows literally.
- **Done when:** `safeUrl` tests pass and the harness is ready. Later features add a test for each component that renders GitHub text.

### F4: Page shell, design tokens, headline numbers, 2D skyline
- Dark minimal design tokens (color, type, spacing), the page layout, and the name and role line (from `content/`).
- The three headline numbers.
- A server-rendered 2D SVG skyline of the full timeline since the first contribution (public solid, private frosted), with a legend.
  - Readable at 360px wide.
  - Has a text summary for screen readers.
- **Done when:** the page renders real data, contrast passes AA, and the XSS tests for the name and bio pass.

### F5: Rhythm, languages and open-source sections
- Read the `dataviz` skill before writing chart code.
- **Rhythm:** a day-of-week chart and a monthly chart.
- **Languages over time:** from F2. Labeled "approximation, public repos only", with self-reported stack chips from `content/` labeled "self-reported".
- **Open source:** public PRs (with merged state) and reviews in repos Aaron doesn't own. Each item is linked through `safeUrl`.
- **Done when:** the sections render real data and the XSS component tests for repo names, descriptions and URLs pass.

### F6: 3D hero
- A client-only React Three Fiber component, loaded with `next/dynamic` and `ssr: false` after the page is interactive.
- Two instanced meshes: solid public and frosted private. A gentle camera.
- With `prefers-reduced-motion`, show a static frame. Without WebGL, the 2D skyline stays.
- three.js must not be in the initial route's JS. Record the size of the 3D chunk.
- **Done when:** Playwright passes with WebGL disabled (2D fallback visible, no console errors), and LCP doesn't regress compared with F5.

### F7: What I shipped, and methodology
- **What I shipped:** typed `content/projects.ts` with 3–4 entries. **Aaron writes every word.** The builder leaves clearly marked placeholders and asks. Links go through `safeUrl`.
- **Methodology section:**
  - the data source and the derived split;
  - the reconciliation result;
  - freshness ("updates daily; GitHub can lag up to 24 hours");
  - what isn't counted.
- **Done when:** the content comes from Aaron and contains no invented claims, numbers, users or production use.

### F8: How I work / AI (two variants, keep one)
- **Variant A:** the share of Aaron's public commits that carry a `Co-Authored-By: Claude` trailer, from commit search. Respect the 1,000-result cap and `incomplete_results`. Labeled "trailer-marked; unmarked ≠ no AI" and placed next to how he works.
- **Variant B:** a short statement in words that Aaron writes, with no number.
- Build both, show Aaron screenshots, keep the one he picks and delete the other (including any REST code that becomes unused).
- **Done when:** Aaron's choice is recorded in `docs/PROGRESS.md` and only that variant remains.

### F9: OG image
- `app/opengraph-image.tsx`, 1200×630: a mini 2D skyline, the name and the three headline numbers. No other text from GitHub.
- Confirm the `next` version in use bundles satori ≥ 0.33.5 (GHSA-wx4j-mvgx-mqwp). If it doesn't, stop and ask.
- **Done when:** the route returns a 1200×630 `image/png` and the page has OG and Twitter meta tags.

### F10: Deploy
- Before the production deploy, upgrade `next` and `eslint-config-next` to 16.5.2 or later. That release fixes eight advisories, published 2026-12-15, that affect next 16.0.0–16.5.1. One of them is GHSA-v7pf-f7p7-pj9g, an App Router XSS. F0–F9 build locally on 16.4.6. If the patched release is still under 30 days old at F10, Aaron has approved a rule-7 exception for those two packages only.
- Aaron creates or links the Vercel project, sets `GITHUB_TOKEN` there, and approves the production deploy.
- Basic security headers: `X-Content-Type-Options`, `Referrer-Policy`, CSP `frame-ancestors 'none'`, `Permissions-Policy`.
- Confirm daily ISR is active on the deployment.
- **Done when:** there's a live URL that Aaron has seen.

### F11: Quality, measurements and README
- Playwright on real data: the page renders, no console errors, the 3D fallback works, the OG route responds.
- Lighthouse CI (mobile) against the deployment.
- Record these in `docs/PROGRESS.md`: performance, accessibility, LCP, CLS, initial JS, 3D chunk size, GraphQL points per rebuild, and the reconciliation gap for each year.
- **README:**
  - what the project is;
  - how the derived split and reconciliation work;
  - why daily ISR is the only cache, and what multi-user would need (cache per login and year, 6–24 hour TTL, serve stale while revalidating, `Retry-After` handling);
  - the security approach;
  - the measured numbers, labeled with the date they were measured.
- **Done when:** CI is green and the numbers are recorded.

## Measurement targets (targets, not claims; report the real numbers)
- Lighthouse mobile performance ≥ 90 and accessibility ≥ 95.
- LCP < 2.0 s and CLS < 0.1.
- three.js absent from the initial route's JS.
- Reconciliation gap of 0 for 2024, with every other year's gap explained.

## Later (stretch: each needs Aaron's yes, then its own plan → audit → build → audit)
- **S1, 2026 year-in-review:** a scroll-driven camera path through the skyline, showing the 2026 story. Good timing for an early-January post.
- **S2, developer deep-dive view:** a weekly table, public PR sizes and public review turnaround.
- **S3, multi-user `/u/[login]`:** validated login, a shared server token, a cache per login and year with a 6–24 hour TTL, and rate-limit and `Retry-After` handling. A real database only if real traffic justifies one.
- **S4, embeddable README SVG card:** follows the same escaping rules, with extra fixture tests.
- **S5, 3D interaction:** hover and focus tooltips for days and weeks, keyboard accessible.

## Open items
- Custom domain, or `*.vercel.app`.
