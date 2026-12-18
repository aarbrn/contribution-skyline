# Progress

Each feature in [PLAN.md](../PLAN.md) runs through plan → plan audit → build → build audit. Feature plans live in [docs/features/](features/).

## Status

| Feature | Merged | Plan audit | Build audit |
|---|---|---|---|
| F0: Scaffold and CI | 2026-12-17 (local `main`) | 3 rounds, all REVISE. Aaron approved going to build after the round-3 fixes. | PASS, round 1 |

## F0: Scaffold and CI

- Plan: [F00-scaffold-ci.md](features/F00-scaffold-ci.md).
- Plan audit:
  - Round 1: AGENTS.md was outside F0's scope, a flag note was wrong, and the plan expected the wrong first e2e failure.
  - Round 2: the plan claimed next 16.4.6 had no advisories, but it has eight; the README stub and meta description were outside F0's scope; the "exactly one `<h1>`" check was untested; a precondition was wrong.
  - Round 3: the README stub had two lines where PLAN.md asks for one; the `.env` staging check could pass without checking anything; some criteria had no command; one factual slip.
  - Every round's fixes were applied. Owner decisions are recorded in PLAN.md.
- Build audit: PASS. The auditor re-ran every script from a clean `npm ci` and checked A1–A13.
  - A mutation test showed the `react/no-danger` test fails when the rule is off, set to warn, or missing.
  - All 525 lockfile name@version pairs were checked against the 30-day cutoff. The newest was published 2026-11-16.
- Measurements: none yet. F0 is a placeholder page.

## Decisions (recorded in PLAN.md)

- Project name `contribution-skyline`. Public repo `aarbrn/contribution-skyline`.
- Commit the `AGENTS.md` that create-next-app generates.
- CI secret `SKYLINE_GITHUB_TOKEN`, passed to the build step as env `GITHUB_TOKEN`. GitHub forbids secret names that start with `GITHUB_`.
- README is a one-line stub until F11.
- `next` and `eslint-config-next` stay on 16.4.6 through F9. Before the F10 deploy they move to ≥16.5.2, which fixes eight advisories published 2026-12-15.

## Open notes

- **Dev-only `npm audit` findings.**
  - cross-spawn 7.0.6, via eslint: Windows-only.
  - minimatch 11.0.9, via @typescript-eslint: low severity.
  - The fixed versions are less than 30 days old. Re-check after 2026-12-30, or at F10.
- **eslint 9.39.5** is marked deprecated on npm. eslint 10 is blocked by eslint-plugin-react's peer range, which eslint-config-next 16.4.6 pulls in.
- **Fork PRs** won't receive `SKYLINE_GITHUB_TOKEN`. Once F1's fail-fast check lands, their builds fail by design. The F1 plan should say so.
- **CI Node version.** CI pins `node-version: 22` without `check-latest`, and jsdom needs ≥22.22.2. The first CI run will confirm the runner's version.
- **setup-node cache.** setup-node turns on dependency caching automatically if `package.json` ever gains a `packageManager` field. Rule 4 doesn't allow that cache.
- **First CI run** is pending until the repo is pushed (gate G1).
