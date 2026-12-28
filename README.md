# PassPOS

A training point of sale for high school culinary programs. Students practice taking orders, firing
kitchen tickets, handling cash and closing a drawer. It processes no payments and stores no student
personal information beyond a display name. The practice maps to Arizona Culinary Arts Standard 11.6.

## Run it

Needs Node 22 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:5173. The first start creates `data/app.db`, runs the migrations and seeds two
sample classrooms. There is nothing else to configure.

| Screen | Path | Sign in |
| --- | --- | --- |
| Landing page | `/` | None |
| Register | `/pos` | `1111` Maya, `2222` Diego, `3333` Ava, `9999` Teacher |
| Kitchen display | `/kds` | None |
| Teacher console | `/teacher` | `9999` |

To use a second device, run `npm run dev -- --host` and open the network address it prints. Both
devices start in the `BISTRO` classroom. Enter code `CAFE` under "Join a different class" to switch.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests, plus service tests against an in-memory database |
| `npm run check` | TypeScript and Svelte checks |
| `npm run build` then `npm start` | Production build and server |
| `npm run db:seed` | Migrate and seed. Skips anything already there |
| `npm run db:reset` | Delete the database and start over. Stop the server first |
| `npm run db:generate` | Create a migration after editing `src/lib/server/db/schema.ts` |

In production, `npm start` needs `ORIGIN` set to the public URL (for example
`ORIGIN=https://pos.example.org`). `PORT`, `DATABASE_PATH` and `MIGRATIONS_PATH` are optional.

## How it is organized

```
src/lib/config/brand.ts   Product name, price and contact address
src/lib/domain/           Pure money, order, reconciliation and grading logic, with tests
src/lib/contracts/        Zod schemas for every API request and response
src/lib/server/db/        Drizzle schema, connection, seed, menu templates, scenarios
src/lib/server/repositories, services, realtime
src/lib/ui/               Reusable components, styled only with the tokens in src/app.css
src/lib/features/         Screens built from those components
src/routes/api/           Thin REST handlers and the event stream
```

Money is stored in integer cents. Splits always add up to the original check.

## Good to know

- **Sample data only.** There is no screen for creating a new classroom or changing the manager PIN
  yet. Add classrooms in `src/lib/server/db/seed.ts`.
- **One server process.** Live updates use an in-memory bus. Running several instances needs a shared
  one behind `src/lib/server/realtime/bus.ts`.
- **Changing databases.** Services and repositories are async and only see the `Db` type. Moving to
  Turso means a new `client.ts`. Postgres also needs `schema.ts` and the migrations in its dialect.
- **Closing a shift** is blocked while checks are open. The expected cash stays hidden until the count
  is submitted, and wrong change shows up as a drawer variance.
- **Reset for Next Period** keeps the menu, roster, gradebook and past Z-reports.
- **Receipts** are sized to 80mm paper. Pick the receipt printer in the browser's print dialog and
  turn off headers and footers.
