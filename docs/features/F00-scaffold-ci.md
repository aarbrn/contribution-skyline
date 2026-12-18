# F0: Scaffold and CI

Feature plan for F0 in [PLAN.md](../../PLAN.md). Planned 2026-12-17. Dependency cutoff is **2026-11-17**: every package is published at least 30 days before planning.

**Secret the repo owner creates later:** a repository Actions secret named **`SKYLINE_GITHUB_TOKEN`**, holding the read-only token described in PLAN.md rule 5. GitHub forbids secret names that start with `GITHUB_` ([secrets reference](https://docs.github.com/en/actions/reference/security/secrets)). The workflow therefore exposes that secret to the app as the env var `GITHUB_TOKEN`, on the build step only. An unset secret evaluates to an empty string ([using secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)), so F0's build passes before the secret exists. `GITHUB_TOKEN` is not one of the runner's default `GITHUB_*` environment variables, so a step may set it with `env:` ([variables reference](https://docs.github.com/en/actions/reference/workflows-and-actions/variables)). The workflow never uses the built-in Actions token (`secrets.GITHUB_TOKEN` / `github.token`) for the app.

## 1. Files to create or change

### Scaffold command

create-next-app 16.4.6 (published 2026-11-09) refuses a folder that contains files outside its allow-list, and `PLAN.md` isn't on that list. So scaffold into a temporary folder and copy the files in with no-clobber. `--disable-git` stops it from creating a nested repo. `--skip-install` means it installs nothing and runs no typegen.

```sh
SCAFFOLD_DIR="$(mktemp -d)"
npx --yes create-next-app@16.4.6 "$SCAFFOLD_DIR/contribution-skyline" \
  --ts --app --tailwind --eslint --no-src-dir --import-alias "@/*" \
  --empty --use-npm --skip-install --disable-git \
  --no-react-compiler --no-cache-components --agents-md --no-agent-feedback --yes
ls -A "$SCAFFOLD_DIR/contribution-skyline"
# expect: .gitignore AGENTS.md README.md app eslint.config.mjs next-env.d.ts next.config.ts package.json tsconfig.json
cp -Rn "$SCAFFOLD_DIR/contribution-skyline/." .
rm -rf "$SCAFFOLD_DIR"
git status --short   # PLAN.md must not appear as modified
```

Flag notes:
- `--no-src-dir`: PLAN.md's architecture puts `app/`, `lib/`, `components/` and `content/` at the root.
- `--empty`: a minimal page with no demo assets.
- `--no-agent-feedback`: explicit; guarantees no `experimental.agentFeedback` in `next.config.ts`.
- Bundler: Turbopack is the default. With Tailwind, the scaffold uses `@tailwindcss/turbopack` and a `turbopack.rules` entry in `next.config.ts`, and creates no `postcss.config.mjs`.

### Install command (one command, run once)

This installs the scaffold's dependencies plus the test tooling. It pins every direct dev dependency exactly, so `package.json` matches the table in section 2.

```sh
npm install --before="$(date -v-30d +%Y-%m-%d)" --save-dev --save-exact \
  typescript@5.9.3 @types/node@22.20.5 @types/react@19.3.0 @types/react-dom@19.3.0 eslint@9.39.5 \
  vitest@5.1.0 @vitejs/plugin-react@6.3.0 jsdom@31.0.1 \
  @testing-library/react@16.3.3 @testing-library/dom@10.4.2 @playwright/test@1.65.1
```

`next`, `react`, `react-dom`, `tailwindcss`, `@tailwindcss/turbopack` and `eslint-config-next` are already exact in the scaffold's `package.json`. CI uses `npm ci` from the committed lockfile, so it needs no `--before`.

**One-time downloads:**
- `npx create-next-app@16.4.6` downloads the scaffolder.
- `npx playwright install chromium` downloads the Chromium builds for Playwright 1.65.1 into the user-level Playwright cache, outside the repo. Run it once before `npm run e2e`. CI doesn't need it, because e2e doesn't run in CI.

### File list

| File | Origin | Purpose |
|---|---|---|
| `package.json` | scaffold, edited | Dependencies (pinned by the install above) and scripts. Add `"typecheck": "next typegen && tsc --noEmit"`, `"test": "vitest run"` and `"e2e": "playwright test"`, and keep `dev`, `build`, `start` and `lint` (`eslint`) as scaffolded. |
| `package-lock.json` | install | Exact dependency tree for `npm ci`. |
| `tsconfig.json` | scaffold, unchanged | `strict: true` and the `@/*` → `./*` alias. |
| `next.config.ts` | scaffold, unchanged | Turbopack rule that runs `@tailwindcss/turbopack` on CSS. |
| `eslint.config.mjs` | scaffold, edited | Next core-web-vitals and TypeScript configs, plus `react/no-danger: "error"` (below). |
| `app/globals.css` | scaffold, unchanged | `@import "tailwindcss";` |
| `app/layout.tsx` | scaffold, edited | Metadata `title` only, set to `contribution-skyline`. The scaffold's `description` stays as generated. |
| `app/page.tsx` | scaffold, edited | Placeholder page (below). |
| `.gitignore` | scaffold, edited | Already ignores `.env*` (so `.env*.local`), `.next`, `node_modules`, `*.tsbuildinfo` and `next-env.d.ts`. Add `/test-results/` (Playwright output) under `# testing`. |
| `AGENTS.md` | scaffold, unchanged | Generated Next.js block, committed as PLAN.md's F0 requires: "Commit the `AGENTS.md` that create-next-app generates (`next dev` rewrites it whenever it detects a coding agent)." In Next 16.4.6 that rewrite happens unless `agentRules: false` is set. |
| `README.md` | scaffold, replaced | Stub, as PLAN.md's F0 requires: "Replace create-next-app's boilerplate `README.md` with a one-line stub; F11 writes the real README." Content is this single line: `# contribution-skyline: work in progress; see [PLAN.md](PLAN.md)` |
| `next-env.d.ts` | scaffold | Generated and gitignored. Not committed; `next typegen` and `next build` regenerate it. |
| `vitest.config.mts` | new | Vitest with the React plugin and jsdom; unit tests are `*.test.ts(x)`. |
| `playwright.config.ts` | new | Runs `e2e/` in Chromium (Playwright's default) against a production build on port 3100. |
| `app/page.test.tsx` | new | Unit test of the placeholder page. |
| `tests/eslint-no-danger.test.ts` | new | Proves `react/no-danger` is an error, using ESLint's Node API on a string. |
| `e2e/smoke.spec.ts` | new | Playwright smoke test. |
| `.github/workflows/ci.yml` | new | CI: `npm ci`, typecheck, lint, test, build. |
| `docs/features/F00-scaffold-ci.md` | new | This plan. |
| `PLAN.md` | unchanged | — |

Why `typecheck` runs `next typegen` first: the scaffolded layout uses the global `LayoutProps<"/">` type, which Next generates into `.next/types/`. On a fresh clone (CI) neither `.next/` nor `next-env.d.ts` exists, so `tsc --noEmit` alone would fail.

### `eslint.config.mjs` (complete)

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // PLAN.md rule 2: GitHub text renders only as React text nodes.
    rules: { "react/no-danger": "error" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
```

eslint-config-next registers eslint-plugin-react under the `react` namespace, and its recommended set doesn't include `no-danger`, so the rule must be added here.

### `vitest.config.mts`

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["**/*.test.{ts,tsx}"], // keeps Playwright's e2e/*.spec.ts out of Vitest
  },
});
```

Tests use relative imports, so no tsconfig-paths plugin is needed.

### `playwright.config.ts`

```ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "npm run build && npm run start -- --port 3100",
    url: "http://localhost:3100",
    timeout: 120_000,
  },
});
```

It tests the production build, as Next's Playwright guide recommends, which also avoids `next dev` side effects. A dedicated port avoids reusing an unrelated local server.

### `app/page.tsx` (placeholder)

```tsx
export default function Home() {
  return (
    <main className="p-8">
      <h1>contribution-skyline</h1>
    </main>
  );
}
```

The page uses one Tailwind utility (`p-8`). A3's `.p-8` grep shows only that Tailwind ran in the build and emitted utilities. It doesn't prove `app/page.tsx` was scanned: Tailwind v4 scans every file that isn't gitignored, and this plan also contains `p-8`.

### `.github/workflows/ci.yml`

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: 22
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm test
      - run: npm run build
        env:
          # Secret names may not start with GITHUB_, so the app's GITHUB_TOKEN
          # comes only from the repository secret SKYLINE_GITHUB_TOKEN.
          # Empty until that secret exists. No fallback to the built-in Actions token.
          GITHUB_TOKEN: ${{ secrets.SKYLINE_GITHUB_TOKEN }}
```

- The actions are pinned to full commit SHAs of releases older than 30 days: checkout v7.0.1 (2026-07-20) and setup-node v7.1.0 (2026-10-08).
- `permissions: contents: read` and `persist-credentials: false` keep the built-in token minimal and out of `.git/config`.
- The secret is set on the build step only, so `npm ci` install scripts never see it.

## 2. New packages

Publish dates come from `npm view <pkg>@<ver> time --json`. All are on or before 2026-11-17.

**Known advisories.** next 16.4.6 is affected by eight advisories that vercel/next.js published on 2026-12-15 for next `>=16.0.0 <=16.5.1`. next 16.5.2, published 2026-12-15, fixes all eight:
- High: GHSA-7v27-pfr2-q832, GHSA-8887-pcm3-cj28, GHSA-88fg-wmqf-r2vf, GHSA-rq6j-fh97-5944 and GHSA-4f2j-f7g9-g3gf.
- Medium: GHSA-v7pf-f7p7-pj9g (App Router XSS), GHSA-v3w4-h9c5-whmh and GHSA-ccxq-p9j9-rxm5.

By the owner's decision, F0 stays on next and eslint-config-next 16.4.6, and F0 deploys nothing. PLAN.md's F10 bullet covers the fix: "Before the production deploy, upgrade `next` and `eslint-config-next` to 16.5.2 or later."

For the other versions in this table, npm's advisory database listed no advisories on 2026-12-17. That database didn't list the next advisories above either, so it isn't a complete check.

| Package | Version | Published | Why |
|---|---|---|---|
| next | 16.4.6 | 2026-11-09 | Framework (App Router). Exact pin from the scaffold. |
| react | 19.3.0 | 2026-09-09 | Next peer (`^18.2.0 \|\| ^19.0.0`). Scaffold pin. |
| react-dom | 19.3.0 | 2026-09-09 | Same as react. |
| tailwindcss | 4.3.3 | 2026-07-16 | Tailwind CSS. Scaffold pin. |
| @tailwindcss/turbopack | 4.3.3 | 2026-07-31 | Tailwind loader for Turbopack, used instead of the PostCSS plugin. Scaffold pin. |
| typescript | 5.9.3 | 2025-09-30 | Strict TS. The scaffold's `^5` resolves to this; Next 16.4.6 needs the JS API that 5.x ships. |
| @types/node | 22.20.5 | 2026-10-01 | Node types. Changed from the scaffold's `^20`: vitest 5.1.0's peer is `^22.0.0 \|\| >=24.0.0`, and the runtime is Node 22. |
| @types/react | 19.3.0 | 2026-09-09 | React types (scaffold `^19`). |
| @types/react-dom | 19.3.0 | 2026-09-09 | React DOM types (scaffold `^19`). |
| eslint | 9.39.5 | 2026-07-10 | Linter (scaffold `^9`). eslint-config-next peer `>=9.0.0`. |
| eslint-config-next | 16.4.6 | 2026-11-09 | Next's flat ESLint config, including eslint-plugin-react. Scaffold pin. |
| vitest | 5.1.0 | 2026-11-02 | Unit test runner. Peer vite `^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0`; engines Node `^22.12.0`. |
| @vitejs/plugin-react | 6.3.0 | 2026-11-09 | JSX transform for Vitest, as in Next's Vitest guide. Peer vite `^8.0.0`. |
| jsdom | 31.0.1 | 2026-11-13 | DOM environment for Vitest. Engines Node `^22.22.2`; local and CI Node 22 latest both satisfy it. |
| @testing-library/react | 16.3.3 | 2026-08-27 | Component rendering. Peers react/react-dom `^18 \|\| ^19`, @testing-library/dom `^10.0.0`. |
| @testing-library/dom | 10.4.2 | 2026-09-13 | Required peer of @testing-library/react 16. |
| @playwright/test | 1.65.1 | 2026-11-13 | E2E runner. Satisfies Next's optional peer `^1.51.1`. No install script; browsers come from `npx playwright install chromium`. |

Not direct dependencies:
- **vite 8.3.8** (2026-11-11): installed automatically as the shared peer of vitest and @vitejs/plugin-react, and pinned by the lockfile. Its `@types/node` peer `^20.19.0 || >=22.12.0` is satisfied.
- **create-next-app 16.4.6** (2026-11-09): a one-off scaffolder run through `npx`.

## 3. Tests to write first

Write these before editing `app/page.tsx` and `eslint.config.mjs`, and watch all three fail: the scaffold page says "Hello world!", and the rule isn't set yet.

**`app/page.test.tsx`** asserts the placeholder renders exactly the expected `<h1>`.

```tsx
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Page from "./page";

test("renders the placeholder heading", () => {
  render(<Page />);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 1, name: "contribution-skyline" })).toBeDefined();
});
```

**`tests/eslint-no-danger.test.ts`** asserts that the project's real ESLint config reports `react/no-danger` at error severity. It lints an in-memory string at a virtual path, so no failing file exists on disk or in the lint path.

```ts
// @vitest-environment node
import { ESLint } from "eslint";
import { expect, test } from "vitest";

const fixture = `export function Fixture({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}`;

test("react/no-danger is a lint error", { timeout: 30_000 }, async () => {
  const [result] = await new ESLint().lintText(fixture, { filePath: "app/no-danger-fixture.tsx" });
  const hits = result.messages.filter((m) => m.ruleId === "react/no-danger");
  expect(hits).toHaveLength(1);
  expect(hits[0].severity).toBe(2);
});
```

**`e2e/smoke.spec.ts`** asserts that the production server serves `/` with status 200, the title, and a visible `<h1>`.

```ts
import { expect, test } from "@playwright/test";

test("home page serves the placeholder", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("contribution-skyline");
  await expect(page.getByRole("heading", { level: 1, name: "contribution-skyline" })).toBeVisible();
});
```

## 4. Acceptance criteria

PLAN.md F0, verbatim:

> - Next.js App Router + strict TypeScript + Tailwind + ESLint (`react/no-danger`: error) + Vitest + Testing Library + Playwright.
> - npm scripts: `typecheck`, `lint`, `test`, `build`, `e2e`.
> - `.gitignore` covers `.env*.local`.
> - Commit the `AGENTS.md` that create-next-app generates (`next dev` rewrites it whenever it detects a coding agent).
> - Replace create-next-app's boilerplate `README.md` with a one-line stub; F11 writes the real README.
> - GitHub Actions workflow: `npm ci`, typecheck, lint, test, build. Once it exists, the build gets the token from the repository secret `SKYLINE_GITHUB_TOKEN`, exposed to the build step as env `GITHUB_TOKEN` (GitHub forbids secret names that start with `GITHUB_`).
> - **Done when:** every script passes locally on a placeholder page.

Made specific. Each item is checked by a test or a command run from the repo root.

- **A1 App Router.** `test -f app/layout.tsx && test -f app/page.tsx && test ! -e src && test ! -e pages` exits 0.
- **A2 Strict TypeScript.**
  - `node -p "require('./tsconfig.json').compilerOptions.strict"` prints `true`.
  - `rm -rf .next next-env.d.ts && npm run typecheck` exits 0, which proves typegen works on a fresh clone.
- **A3 Tailwind.**
  - `grep -q '@import "tailwindcss"' app/globals.css` and `grep -q 'import "./globals.css"' app/layout.tsx` both exit 0.
  - After `npm run build`, `grep -rq --include='*.css' '\.p-8' .next/static` exits 0.
- **A4 ESLint with `react/no-danger`: error.**
  - `tests/eslint-no-danger.test.ts` passes: exactly one `react/no-danger` message, severity 2.
  - `npm run lint` exits 0.
- **A5 Vitest + Testing Library.** `app/page.test.tsx` passes under `npm test`.
- **A6 Playwright.** `e2e/smoke.spec.ts` passes under `npm run e2e` in Chromium against `next build` + `next start`.
- **A7 Scripts.**
  - `package.json` defines `typecheck`, `lint`, `test`, `build` and `e2e`.
  - After `rm -rf node_modules .next next-env.d.ts && npm ci`, each of these exits 0 locally: `npm run typecheck`, `npm run lint`, `npm test`, `GITHUB_TOKEN= npm run build`, `npm run e2e`.
- **A8 `.gitignore`.**
  - `for f in .env.local .env.development.local .env.test.local .env.production.local; do git check-ignore -q "$f" || echo "NOT IGNORED: $f"; done` prints nothing.
  - After `git add` in step 10, `git diff --cached --name-only | grep -E '(^|/)\.env'` prints nothing.
- **A9 Workflow.**
  - Triggers: `grep -qF 'branches: [main]' .github/workflows/ci.yml && grep -qF 'pull_request:' .github/workflows/ci.yml` exits 0.
  - Run steps: `grep -E '^\s+- run:' .github/workflows/ci.yml` prints exactly five lines, in this order:
    1. `- run: npm ci`
    2. `- run: npm run typecheck`
    3. `- run: npm run lint`
    4. `- run: npm test`
    5. `- run: npm run build`

    These are the only run steps, so there is no e2e step.
  - `grep -c 'secrets\.' .github/workflows/ci.yml` prints `1`, and that one reference is `GITHUB_TOKEN: ${{ secrets.SKYLINE_GITHUB_TOKEN }}` on the build step.
  - `grep -nE 'secrets\.GITHUB_TOKEN|github\.token' .github/workflows/ci.yml` prints nothing.
  - With the secret absent, the build passes. Locally, A7's `GITHUB_TOKEN= npm run build` checks this. On GitHub, the first CI run after the owner creates the repo and pushes checks it; that run is not a local gate for F0.
- **A10 Placeholder page.** The page renders exactly one `<h1>` "contribution-skyline" with title "contribution-skyline" (A5, A6).
- **A11 Dependencies (rule 7).**
  - `npm ls --depth=0` exits 0 and shows the exact versions in section 2.
  - `for p in @next/swc-linux-x64-gnu @tailwindcss/oxide-linux-x64-gnu @rolldown/binding-linux-x64-gnu lightningcss-linux-x64-gnu; do grep -q "$p\"" package-lock.json || echo "missing $p"; done` prints nothing. This confirms the macOS-made lockfile still works with `npm ci` on Linux CI.
  - `git diff --quiet main -- PLAN.md` exits 0.
- **A12 AGENTS.md.** After the commit, `git ls-files --error-unmatch AGENTS.md` exits 0, and `grep -q 'BEGIN:nextjs-agent-rules' AGENTS.md` exits 0. This shows the committed file is the one create-next-app generated.
- **A13 README stub.**
  - `grep -q 'create-next-app' README.md` exits 1, so no boilerplate is left.
  - `grep -vc '^[[:space:]]*$' README.md` prints `1`: the single stub line.

## 5. Out of scope

- Everything in F1–F11 and S1–S5, including:
  - the GitHub client, queries, zod, `validateLogin`, `server-only`, the env-var fail-fast check and fixtures (F1);
  - derivations (F2);
  - `safeUrl` and the XSS harness (F3);
  - design tokens, dark theme, fonts, layout, `revalidate`/ISR and content (F4);
  - charts and `d3-scale` (F5);
  - three.js / React Three Fiber (F6);
  - OG image (F9);
  - Vercel project, deploy config and security headers (F10);
  - Lighthouse CI, `docs/PROGRESS.md` and the real README (F11).
- E2E in CI and Playwright browsers in CI. Per PLAN.md, F0 CI runs only `npm ci`, typecheck, lint, test and build.
- CI extras: dependency caching, Node matrices, Dependabot/Renovate, CodeQL, branch protection and status-check settings.
- Tooling extras: Prettier, pre-commit hooks, coverage, `@testing-library/jest-dom`, `@testing-library/user-event`, `vite-tsconfig-paths`.
- ESLint rules beyond `react/no-danger`, such as banning `innerHTML`.
- `.env.example`: no test or build needs one yet.
- Favicon, icons and any metadata change beyond the title.
- Creating the GitHub repo, pushing, or creating `SKYLINE_GITHUB_TOKEN`. These are owner actions.

## 6. Engineering rules 1–9

1. **Scope.** Only the F0 list in PLAN.md. The owner approved three items and recorded them as F0 bullets in PLAN.md: committing the create-next-app-generated `AGENTS.md`, replacing the boilerplate `README.md` with a one-line stub, and the repository secret name `SKYLINE_GITHUB_TOKEN`, exposed to the build step as env `GITHUB_TOKEN`. Anything else needs the owner's yes and a PLAN.md edit first.
2. **Untrusted GitHub text.** F0 makes `react/no-danger` a lint error and proves it with a test. No GitHub text is rendered yet. `safeUrl` and the malicious fixtures arrive in F3.
3. **Validate inputs.** Not applicable yet: no inputs, params or env reads. Hand-off to F1: CI passes an empty `GITHUB_TOKEN` until the secret exists, so F1's fail-fast check must treat empty as missing. Once that check lands, CI needs the secret.
4. **Proportionate caching.** Not applicable yet: no runtime cache and no `revalidate`. The CI dependency cache is left out too.
5. **Secrets.**
   - No token is created, read, logged or committed, and `.env*` is gitignored.
   - CI maps `secrets.SKYLINE_GITHUB_TOKEN` to `GITHUB_TOKEN` on the build step only and never uses the built-in Actions token. Its permissions are `contents: read`, with no persisted checkout credentials.
   - The variable is never exposed as `NEXT_PUBLIC_`. `server-only` comes with the first code that reads the token (F1).
6. **Privacy.** Not applicable yet: no data or fixtures. The `gh` CLI token isn't used.
7. **Dependencies.**
   - Scaffolded with `npx create-next-app@16.4.6 --skip-install` (16.4.6 published 2026-11-09).
   - One `npm install --before="$(date -v-30d +%Y-%m-%d)" --save-exact …`, with every version and publish date in section 2.
   - Actions are pinned by SHA to releases older than 30 days.
8. **Accessibility.** The placeholder has `lang="en"` and a single `<h1>`. Contrast, chart text alternatives, reduced motion and keyboard checks are not applicable until F4.
9. **Simplicity.**
   - Three tests, two small config files and one workflow.
   - No helpers or abstractions; tests use relative imports.
   - Scaffold files stay as generated except for the edits listed.

## 7. Build steps

1. Confirm the preconditions:
   - you're on branch `feat/f00-scaffold-ci`, clean except for the untracked plan file `docs/features/F00-scaffold-ci.md`;
   - `node -v` is 22.x and `npm -v` is 10.9.x.
   Save this plan as `docs/features/F00-scaffold-ci.md`.
2. Run the scaffold command from section 1 and check the listed files. Copy with `cp -Rn`, remove the temp dir, and confirm `PLAN.md` is untouched.
3. Replace `README.md` with the stub.
4. Run the install command from section 1. Then run the one-time `npx playwright install chromium` (a browser download into the user cache).
5. Add the `typecheck`, `test` and `e2e` scripts to `package.json`, write `vitest.config.mts` and `playwright.config.ts`, and add `/test-results/` to `.gitignore`.
6. Write the three tests from section 3. Run `npm test` and `npm run e2e`, and confirm each fails for the expected reason:
   - the unit test can't find the `<h1>`;
   - the lint test finds 0 `react/no-danger` hits;
   - the e2e test fails on `toHaveTitle`, because the title is still "Create Next App".
7. Add the `react/no-danger` block to `eslint.config.mjs`, replace `app/page.tsx` with the placeholder, and set the metadata `title` in `app/layout.tsx`.
8. Add `.github/workflows/ci.yml` exactly as in section 1.
9. Verify from a clean state:
   ```sh
   rm -rf node_modules .next next-env.d.ts
   npm ci
   npm run typecheck
   npm run lint
   npm test
   GITHUB_TOKEN= npm run build
   npm run e2e
   ```
   Then run the remaining checks in A1–A3, A8 (first bullet), A9, A11 and A13. A8's second bullet runs in step 10, and A12 runs after the commit.
10. On `feat/f00-scaffold-ci`, stage these files with `git add`:
    - `.gitignore`, `AGENTS.md`, `README.md`, `package.json`, `package-lock.json`
    - `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts`
    - `app/globals.css`, `app/layout.tsx`, `app/page.tsx`, `app/page.test.tsx`
    - `tests/eslint-no-danger.test.ts`, `e2e/smoke.spec.ts`
    - `.github/workflows/ci.yml`, `docs/features/F00-scaffold-ci.md`

    Then check what's staged:
    - `git diff --cached --name-only | grep -E '(^|/)\.env'` must print nothing (A8).
    - `node_modules/`, `.next/`, `next-env.d.ts`, `test-results/` and `*.tsbuildinfo` must not be staged.

    Commit with the subject `F0: scaffold Next.js app, tests and CI` and the environment's `Co-Authored-By` trailer, then run A12. Don't push: no remote exists yet.
11. After the owner creates the public repo and pushes, the first CI run should be green with `SKYLINE_GITHUB_TOKEN` absent. The owner creates that secret once the token exists (F1).
