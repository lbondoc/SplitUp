# SplitUp

Split trip expenses with friends, Splitwise-style. No accounts: create a trip, share its link, and everyone with the link can add expenses and see who owes whom.

**Features**
- Trips with a currency and a list of people (add more people later)
- Expenses with category, date and payer, split **equally**, by **exact amounts**, by **percentages**, or by **shares**
- Edit and delete expenses
- Live balances and a **simplified settle-up** plan (at most n−1 payments), with one-click "Mark paid"

**Stack:** Next.js 16 (App Router, Server Actions) · Tailwind CSS 4 · Drizzle ORM · Postgres (Neon) · deployed on Vercel.

## Deploy to Vercel

1. Push this repo to GitHub and **import it** at [vercel.com/new](https://vercel.com/new). No build settings need changing.
2. In the Vercel project, open **Storage → Create Database → Neon (Postgres)** and connect it to the project. This sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`.
3. **Redeploy.** The `vercel-build` script runs `drizzle-kit migrate` (creates the tables) before `next build`, so every deploy applies new migrations automatically.

> Preview deployments use the same database as production unless you enable Neon's preview-branch option in the integration.

## Local development

```bash
npm install
export DATABASE_URL=postgres://user:pass@localhost:5432/splitup   # or a Neon connection string
npm run db:migrate
npm run dev
```

- `npm test` runs the unit tests for the money logic (`src/lib/money.test.ts`).
- After changing `src/db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.

## How it works

- Money is stored as integer cents. Rounding leftovers go one cent at a time to the first people in the split, so shares always add up exactly.
- A settle-up payment is stored as an expense (category `settlement`) paid by the debtor with the creditor's share equal to the amount, so the balance math has no special case.
- The trip id in the URL is 128 bits of randomness and is the only access control. Anyone with the link can edit the trip.

| Path | Purpose |
| --- | --- |
| `src/lib/money.ts` | Splitting, balances, and debt simplification (pure functions) |
| `src/app/actions.ts` | Server Actions: create trip, add person, save/delete expense, record settlement |
| `src/db/schema.ts` | Tables: `trips`, `members`, `expenses`, `expense_shares` |
| `src/app/t/[id]/` | Trip page and expense form |
