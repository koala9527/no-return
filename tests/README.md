# Test Infrastructure

**Engine**: Phaser 3.x / TypeScript 5.x
**Test Framework**: Jest + ts-jest
**CI**: `.github/workflows/tests.yml` (Node 20 — runs on push/PR to `main`)
**Setup date**: 2026-07-20

## Directory Layout

```
tests/
  unit/           # Isolated logic tests (formulas, state machines, pure functions)
  integration/    # Cross-system tests and save/load round-trips
  smoke/          # Critical-path list for the /smoke-check gate
  evidence/       # Screenshot logs and manual test sign-off records
```

## Running Tests

This project uses **pnpm** via Corepack (the machine's direct `npm`/`pnpm` shims are broken — Corepack, bundled with Node, bypasses them).

```bash
corepack enable       # once — activates pnpm from package.json's packageManager field
pnpm install          # first time (installs jest, ts-jest, typescript)
pnpm test             # run all tests
pnpm test:watch       # watch mode
pnpm test:coverage
```

> If `pnpm` alone fails on this machine, prefix with `corepack` (e.g. `corepack pnpm test`).

> Runtime deps (`phaser`, `vite`) are NOT yet in `package.json` — they are added at
> project scaffold. This harness installs only the **test** toolchain so the CI gate
> works from day one.

## Test Naming (per coding-standards.md)

- **Files**: `[system]_[feature]_test.ts` (Jest `testMatch` = `**/*_test.ts`)
- **Tests**: `test_[scenario]_[expected]`
- **Example**: `tests/unit/hud/hud_durability_test.ts` → `test('test_percent50_returns_0_56', …)`

## Test Environment

- Default is `node` (pure logic — formulas, state machines).
- For tests that touch Phaser/DOM, set jsdom per-file and add `jest-environment-jsdom`
  to devDeps when first needed:
  ```ts
  /** @jest-environment jsdom */
  ```

## Story Type → Test Evidence

| Story Type | Required Evidence | Location | Gate |
|---|---|---|---|
| Logic (formulas, AI, state machines) | Automated unit test — must pass | `tests/unit/[system]/` | BLOCKING |
| Integration (multi-system) | Integration test OR playtest doc | `tests/integration/[system]/` | BLOCKING |
| Visual/Feel (VFX, animation, feel) | Screenshot + lead sign-off | `tests/evidence/` | ADVISORY |
| UI (menus, HUD screens) | Manual walkthrough OR interaction test | `tests/evidence/` | ADVISORY |
| Config/Data (balance tuning) | Smoke check pass | `production/qa/smoke-*.md` | ADVISORY |

## Rules (from coding-standards.md)

- **Determinism**: no random seeds, no time-dependent assertions.
- **Isolation**: each test sets up/tears down its own state; no cross-test order dependence.
- **No hardcoded data**: fixtures use constants/factories, not inline magic numbers
  (exception: boundary-value tests where the exact number IS the point).
- **Independence**: unit tests do no file I/O, network, or DB — use dependency injection.
- **No `any`** (technical-preferences forbidden pattern).
- Coverage target **70%** for gameplay systems — enable the threshold in `jest.config.js`
  once `src/` exists.

## CI

Tests run automatically on every push to `main` and every PR; a failed suite blocks merge.
`.github/workflows/tests.yml` enables pnpm via `corepack enable`, then runs
`pnpm install --frozen-lockfile` (pnpm-lock.yaml is committed) and `pnpm test`.
