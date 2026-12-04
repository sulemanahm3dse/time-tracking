# Time Tracker

A personal daily activity and time-tracking app: plan your day, track time with a start/pause/resume timer,
see a daily timeline, calendar, history and statistics, and get real **Web Push** reminders.

**Stack:** Next.js (App Router) · TypeScript (strict) · Tailwind CSS v4 · shadcn/ui · SQLite · Prisma · Zod ·
React Hook Form · date-fns · Lucide · Web Push (VAPID) + Service Worker.

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
#    then fill in AUTH_SECRET, CRON_SECRET and the VAPID values (steps 5–6)

# 3. Initialise SQLite + run Prisma migrations (creates prisma/dev.db and prisma/migrations/)
npx prisma migrate dev --name init
npx prisma generate

# 4. Seed (demo user + default categories + sample activities)
npm run db:seed          # demo@example.com / demo-password-123

# 5. Generate VAPID keys
npx web-push generate-vapid-keys
#    -> NEXT_PUBLIC_VAPID_PUBLIC_KEY = "Public Key"
#    -> VAPID_PRIVATE_KEY            = "Private Key"
#    -> VAPID_SUBJECT                = mailto:you@example.com

# 6. Secrets
openssl rand -base64 32   # -> AUTH_SECRET
openssl rand -hex 24      # -> CRON_SECRET

# 7. Run
npm run dev               # http://localhost:3000
```

You can also register your own account at `/register`. Set `ALLOW_REGISTRATION="false"` afterwards to lock sign-ups.

## Testing Web Push

1. Open `http://localhost:3000` (browsers allow push on `localhost`; anywhere else it needs HTTPS).
2. **Settings → Notifications** → turn on *Notifications on this device* and accept the browser prompt.
3. Press **Send test notification**. You should see a system notification.
4. Create an activity starting ~3 minutes from now with *Reminder: 0/5 minutes before*, wait for it.
   Clicking the notification opens that activity.
5. Check devices: the subscription count on the same page. Subscribe from a second browser to test multiple devices.
6. Failure paths: block notifications in site settings (the page shows a "denied" state), or delete the
   subscription in DevTools → Application → Service Workers → Push (the next delivery returns 404/410 and the
   server removes the dead subscription).

> iPhone/iPad: Web Push only works after "Add to Home Screen".

### How reminders are scheduled

A scheduler starts with the server (`src/instrumentation.ts`) and runs every minute. It asks the pure function
`computeDueNotifications()` what is due (reminders, morning message, daily summary, missed activities) using
the **user's own timezone**, writes a `NotificationLog` row as a de-duplication lock, then sends to every
subscribed device. A late tick still sends within a 15-minute window; a duplicate tick sends nothing.

Serverless/hosted setups with no long-running process: set `ENABLE_SCHEDULER="false"` and call
`POST /api/notifications/dispatch` every minute with `Authorization: Bearer $CRON_SECRET`.

## Production

```bash
npm run build
npx prisma migrate deploy
npm run start
```

Run **one** instance (SQLite + in-process scheduler). Serve over HTTPS (required for push). Back up
`prisma/dev.db`, or use *Settings → Data → Export*.

## Scripts

| Script | What it does |
| --- | --- |
| `dev` / `build` / `start` | Next.js |
| `lint` / `typecheck` / `format` | ESLint, `tsc --noEmit`, Prettier |
| `test` | Vitest (creates a throwaway `prisma/test.db`) |
| `db:migrate` / `db:deploy` / `db:generate` / `db:seed` / `db:studio` | Prisma |
| `vapid` | Print a fresh VAPID key pair |

## Architecture

```
src/
  app/              routes: (auth) login/register, (app) dashboard/calendar/activities/history/statistics/settings, api/*
  components/       ui/ (shadcn), dashboard, activities, calendar, timer, notifications, settings, layout
  lib/              pure logic: timer, recurrence, time (timezones), notifications, quick-add, validations/*
  server/
    services/       business logic (activity, timer, category, stats, notifications, push, data, auth)
    repositories/   Prisma queries — every query takes a userId
  types/
public/sw.js        service worker (push + notificationclick)
```

Business logic lives in `lib/` (pure) and `server/services` (DB); components only render and call the API.

### Timer correctness

* The database stores **timestamps only**. Every `ActivitySession` has `startedAt` (start or resume) and
  `endedAt` (pause, stop or complete); *pausedAt* / *resumedAt* are simply a session's end and the next session's start.
* Elapsed time = Σ(endedAt − startedAt) with the open session counted up to "now" (`src/lib/timer.ts`).
* `setInterval` only **repaints** the clock. Refreshing, switching tabs, closing the browser or a laptop sleeping can't
  change the result, and "now" is corrected using the server's clock (`useServerNow`).
* One running session per user, enforced in a transaction. Starting another returns `409 ANOTHER_ACTIVE`, which the UI
  turns into the "Stop it and start this activity?" AlertDialog.
* Timestamps are UTC in the database and converted to the user's IANA timezone for display, scheduling and day boundaries
  (DST-safe via `@date-fns/tz`).

### Recurring activities

A recurring activity is **one row plus one `RecurrenceRule`** — never one row per day. Occurrences for a date range are
generated on the fly. An occurrence becomes a real row only when you start, edit, complete or cancel it
(unique on `parentId + occurrenceDate`). Editing/deleting offers "this occurrence" or "the whole series".

### Offline handling

If a timer action fails because the network is down, it is saved to `localStorage` with the device time and shown as
"tracking offline"; it replays in order when the browser is back online. Server-side actions are idempotent and replayed
timestamps are never accepted from the future. SQLite remains the single source of truth.

### Security

Password hashing (bcrypt), signed `httpOnly` session cookie (JWT/HS256), middleware + per-route `requireUserId()`,
Zod validation on every input, same-origin check on mutating requests, and **every repository/service query is scoped
by `userId`**. `VAPID_PRIVATE_KEY`, `DATABASE_URL`, `AUTH_SECRET` and `CRON_SECRET` are server-only; only
`NEXT_PUBLIC_VAPID_PUBLIC_KEY` reaches the browser. Nothing monitors keystrokes, screens, websites, or files.

## Notes and limits

* The app is designed for a single process and a handful of users (a personal tool). Login has no rate limiting.
* Importing the same export twice creates duplicates (use *Delete all data* first to replace).
* Push delivery is best-effort by nature (browsers/OS can delay or drop it); failed endpoints are retried and pruned.
# time-tracking
