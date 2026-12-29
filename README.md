# Hospital Management System

Next.js app for running a clinic: patients, inpatient care, therapies, billing, stock and staff.
Data is stored in the browser for now. A PostgreSQL API replaces that in Phase 2.

## Run it

Needs Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with any staff profile. The demo PIN is `1234`.
To start again with fresh demo data, clear the site data for `localhost:3000` in your browser.

## Test it

Install the test browser once:

```bash
npx playwright install chromium
```

| Command | What it checks |
|---|---|
| `npm run test:unit` | Each function: given input, expected output |
| `npm run test:e2e` | Full journeys in a real browser. Uses the running dev server, or starts one. |
| `npm test` | Both |
| `npm run typecheck` | Types |
| `npm run build` | Production build. Stop the dev server first: they share a folder. |

Tests use their own browser profile, so they never touch your data.

## Where things are

```text
apps/web/
  app/              Pages: what's on screen and what happens on click
  components/       Shared parts of the screen
  features/<name>/  logic.ts    Rules as plain functions, with no storage or screen code
                    store.ts    Where the data is kept
                    service.ts  Actions that change several stores, such as discharge
  lib/              Dates, money, IDs, demo data, storage keys and the store itself
E2E/
  unit/  flows/  fixtures/
apps/api/           Earlier NestJS API. Not used; to be removed in Phase 2.
```

## Adding a feature

1. Put the rules in `features/<name>/logic.ts`, and throw `AppError` for problems the user should see.
2. Add a key to `lib/storageKeys.ts` and a store with `createCollection`.
3. In the page, use `useSession` for access and `useCollection` for data. Pages never use `localStorage`.
4. Add a unit test for the rules and a flow test for the journey.
