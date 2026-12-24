# Thirteen Vendors

Thirteen Vendors is a self-hosted wedding operations workspace for comparing vendor quotes, tracking budgets and coordinating the wedding day.

![Planning overview with budget, booking progress and wedding-day timeline](docs/screenshots/overview.png)

## Screenshots

The screenshots use the fictional demonstration workspace.

- [Vendor directory](docs/screenshots/vendors.png)
- [Quote comparison](docs/screenshots/comparison.png)
- [Guest scenario](docs/screenshots/simulator.png)
- [Budget summary](docs/screenshots/budget.png)
- [Timeline agenda](docs/screenshots/timeline.png)
- [Schedule view](docs/screenshots/timeline-schedule.png)
- [Scheduling findings](docs/screenshots/conflicts.png)

## Features

- Vendor directories, booking stages and private attachments
- Quote normalization with itemized calculations and revision history
- Guest-count scenarios, budget allocations and payment tracking
- Timeline scheduling, dependency checks and correction previews
- Coordination tasks, printable briefings, CSV and calendar exports
- Workspace and event access controls

## Local setup

Requirements are Node.js 22 or newer, pnpm and Docker with Compose.

```bash
pnpm install --frozen-lockfile
pnpm setup:local
docker compose up -d --wait
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The fictional demonstration account uses `demo@thirteen.local` and the `DEMO_PASSWORD` value generated in the local `.env` file.

The setup command creates a private `.env` file with random local credentials and leaves an existing file unchanged. The seed command requires a local database and is intended for development only. To use an existing PostgreSQL instance, configure `DATABASE_URL`, `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` in `.env`. The Compose service also requires `POSTGRES_PASSWORD`.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
```

With a seeded development server running, run `pnpm test:e2e`. The browser tests use the local `DEMO_PASSWORD`. Set `PLAYWRIGHT_BASE_URL` to the server origin when it differs from the default `http://localhost:3100`. The origin must match `BETTER_AUTH_URL`. Browser tests create and remove a temporary wedding, so use a disposable database.

## Architecture

Next.js App Router serves the interface and authenticated API routes. Better Auth manages sessions. PostgreSQL and Drizzle store workspace memberships, events and relational projections for vendors, quotes, pricing components, schedules and financial records. Flexible notes remain in event records. Event access is checked server-side.

- `lib/engine.ts` contains deterministic pricing and scheduling logic.
- `lib/domain-schema.ts` defines relational domain tables.
- `lib/projection.ts` maintains and reads relational projections.
- `drizzle/` contains database migrations and schema snapshots.
- `tests/` and `e2e/` contain unit and browser tests.

The vendor directory uses TanStack Table, the budget chart uses Recharts, and the timeline uses dnd-kit. Temporal resolves local times and rejects ambiguous daylight-saving transitions.

## Pricing and scheduling

Prices use integer minor units. Percentage charges reference earlier components and support configurable rounding. Unknown charges remain visible, and refundable deposits are excluded from expense totals. Accepted quote totals retain their calculation assumptions.

Timeline validation checks dependency ordering, shared resources and recorded timing constraints. Corrections can be previewed before applying them. Missing availability information produces a warning. Scheduling checks depend on the information entered.

## Migrations

```bash
pnpm db:generate
pnpm db:migrate
```

The migration command also backfills relational projections for existing event records.

## Deployment

Configure a PostgreSQL database and set `DATABASE_URL`, `BETTER_AUTH_URL` to the public HTTPS origin, and `BETTER_AUTH_SECRET` to a unique random secret. Run migrations before starting the application.

```bash
pnpm db:migrate
pnpm build
pnpm start
```

Terminate TLS at a trusted reverse proxy, restrict database access and keep credentials in a secret manager. Do not seed the demonstration account into a public deployment. Test access controls and backup recovery before storing real wedding data.

## Backup and restore

```bash
pg_dump --format=custom --file=thirteen.dump "$DATABASE_URL"
pg_restore --dbname="$RESTORE_DATABASE_URL" --no-owner thirteen.dump
```

Restore into a separate empty database and verify the restored data before switching traffic. Encrypt backups and restrict access.

## Photography

The demonstration cover uses [Wedding Venue](https://commons.wikimedia.org/wiki/File:Wedding_Venue.jpg) by Woodworker86 under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The photograph is illustrative and does not depict the fictional venue.

## Contributing

See [Contributing](CONTRIBUTING.md) and the [Security Policy](.github/SECURITY.md) for participation and reporting.

## License & Custom Work

[![Hire me](https://img.shields.io/badge/Open%20to%20work-work%40withrana.com-brightgreen)](mailto:work@withrana.com) [![LinkedIn](https://img.shields.io/badge/LinkedIn-workwithrana-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/workwithrana)
[![Upwork](https://img.shields.io/badge/Upwork-Hire%20Me-14A800?style=flat&logo=upwork&logoColor=white)](https://www.upwork.com/freelancers/~01bbcf6edb91a8df5f)
[![Contra](https://img.shields.io/badge/Contra-Hire%20Me-000000?style=flat)](https://contra.com/ranajahanzaib/)

**License:** MIT, see [LICENSE](LICENSE). Free for personal, academic, and commercial use.

**Author:** Rana Jahanzaib

**Need this built for your stack?** Email me what you’re working on: work@withrana.com
