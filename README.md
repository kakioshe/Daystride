# Daystride

A private, mobile-first dashboard for fitness, nutrition and daily planning. Log your day in conversation with an AI agent; Daystride stores the structured records and displays them in a responsive dashboard.

## Features

- Daily weight, steps, meals and workouts, with a swipeable date selector
- Timeline of completed activities and upcoming plans
- Nutrition diary with expandable meal details
- Muscle coverage and daily, weekly and monthly progress charts
- Weekly and monthly planner, equipment inventory and JSON export
- Agent-managed data entry through Model Context Protocol (MCP)

## Architecture

Daystride uses React, TypeScript, Vinext, Cloudflare Workers, D1 (SQLite), and Drizzle migrations. The dashboard reads `GET /api/records`; an MCP server at `POST /mcp` reads and writes records. No LLM API key is required by the application itself. The agent runs in your AI client.

## Run locally (development only)

Requirements: Git, Node.js 22.13+ and npm.

```sh
git clone https://github.com/kakioshe/Daystride.git
cd Daystride
npm ci
npm run build
```

Initialize a new **local** D1 database. Run each command once per new local database, in order:

```sh
npx wrangler d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_loud_the_twelve.sql
npx wrangler d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_silent_mysterio.sql
npm run dev -- --hostname 127.0.0.1
```

Open the loopback URL printed by the dev server, then visit `/signin-with-chatgpt?return_to=/` to establish the simulated local identity. Start with an empty database; this repository includes schema only, not fitness logs. The mock authentication is for loopback development only. Do not expose this preview to the internet.

## Deploy your own private instance (ChatGPT Sites)

The original app uses ChatGPT Sites hosting and its managed sign-in and MCP integration. To create an independent deployment:

1. Clone/fork the repository and use a separate private deployment checkout.
2. Ask your Sites-enabled AI agent to create a **new owner-private Site** from this source, retaining the D1 binding named `DB`, the two Drizzle migrations and the MCP capability.
3. Have the agent register the new Site and insert its own generated `project_id` into `.openai/hosting.json` in the deployment checkout. Never use someone else's project ID, URL, or database. The checked-in manifest intentionally has no project ID.
4. Have the agent install, build and publish using the Sites workflow. Confirm the database is initialized and the Site is accessible only to you.
5. In ChatGPT, find the automatically created app/plugin under Plugins → Personal → Created by you, and connect/install it if needed. In a new chat, select it and ask it to query records. A new instance should return an empty list.

Availability depends on your ChatGPT account and enabled Sites capabilities. A plain Cloudflare deployment or public GitHub Pages does not supply Sites authentication or MCP provisioning. **Do not deploy the existing Worker directly on the public internet:** it trusts identity headers supplied by the Sites gateway, and its database is single-owner, not multi-tenant. Other hosts require a trusted authentication layer that strips incoming identity headers, verifies owner access and supports the chosen agent's MCP transport/authentication before forwarding requests. This repository does not provide that alternative gateway.

## Connect an AI agent

The Sites-created plugin exposes these tools:

| Tool | Purpose |
| --- | --- |
| `query_fitness_records` | Read records with optional inclusive `from`, `to`, and `kind` filters |
| `upsert_fitness_record` | Create or edit a record; pass its existing ID for corrections |
| `delete_fitness_record` | Delete a single record only when explicitly requested |
| `restore_fitness_backup` | Restore explicitly requested backup records by ID. Existing IDs are updated. Repeated IDs within one backup reject the entire request before any record writes. |

For another MCP-capable agent, use the new instance's actual MCP connection URL and OAuth resource if your client supports the Sites authentication and protocol. The bare `/mcp` route is not an anonymous public endpoint. Compatibility with other clients is not guaranteed.

Suggested project instructions for your AI agent:

> You are my Daystride assistant. Query Daystride before answering questions about my history. When I report a meal, measurement, workout, or plan, save it using the Daystride tools, then confirm the tool result. Reuse record IDs for corrections. Keep planned and completed activities separate. Do not invent missing numbers or times. Use null for unknown numeric values. Only delete or restore records when explicitly requested. Use Australia/Brisbane local dates and times unless the app has been adapted to my timezone.

Try: “Log a 20-minute walk today at 8 am,” “What workouts did I log this week?” or “Plan tomorrow without marking anything completed.”

## Record format

Every record has an ID, ISO local date (`YYYY-MM-DD`), kind, title, optional numeric value, and extensible details object. The server supplies an update timestamp.

| Kind | Value |
| --- | --- |
| weight | kg |
| steps | daily step total |
| meal | estimated kcal |
| workout | minutes |
| plan, note, profile | optional; usually null |

Example fictional tool arguments:

```json
{
  "date": "2027-01-15",
  "kind": "workout",
  "title": "Walk",
  "value": 20,
  "details": { "startTime": "08:00", "muscles": ["calves"] }
}
```

Meal details can include `proteinG`, `fibreG`, `loggedAt` (ISO timestamp with timezone), `startTime` (actual local time), and `estimated`. Plan details can include `category`, `status`, `startTime`, `endTime`, and `allDay`. The current UI uses the Australia/Brisbane timezone; adapt the formatting in `app/dashboard.tsx`, `lib/meal-time.ts`, `lib/timeline.ts` and the MCP tool descriptions for other locales.

## Backups, privacy and development

- Data → Export all records downloads a private JSON backup. Do not commit it or share it with untrusted agents.
- Restoration uses the backup's `records` array and replaces matching IDs.
- Use fresh local databases and fictional data for demos and screenshots.
- Keep secrets, database files, auth credentials, private deployment IDs and runtime state out of Git.
- The platform's owner-only access policy is essential. Never change an existing private instance's visibility to public to make the agent connection work.

```sh
npm run build
npm run lint
npm run db:generate   # only after an intentional schema change
```

Core source: `app/dashboard.tsx`, `app/mcp/route.ts`, `lib/fitness-store.ts`, `db/schema.ts`, and `drizzle/`. Dependencies and bundled template components retain their individual license notices; no new project-wide license has been assigned.

## Daystride home screen app

Open the deployed Daystride URL directly in Safari (iOS) or Chrome (Android).
Under Data → Daystride app, use the installation button when offered, or use
Safari Share → Add to Home Screen / Chrome menu → Install app. The existing
manifest and app icons launch the app in standalone mode. The service worker
does not cache fitness records, API results, or signed-in pages; use an internet
connection for private data.

Today keeps scheduled calendar events visible after their end time. Elapsed routine plans disappear unless completed. Synced plans with the same calendar ID, date and start time appear once, with a completed entry taking precedence. Run `node --experimental-strip-types --test tests/timeline.test.mjs` on Node 24.

Day-specific timeline links use `/?view=timeline&date=YYYY-MM-DD`, where the date
is a Brisbane local calendar date.

### Scheduled Web Push

Daystride stores push registrations and delivery claims in its existing private D1
database. A separate Cloudflare Free Worker runs a minute-level Cron Trigger;
it sends only an authenticated dispatch request, never personal planner records.
The site reads current plans at dispatch time, skips completed, cancelled, untimed
and calendar-linked plans, and atomically claims each device/occurrence once.

Configure the site with `VAPID_PUBLIC_KEY`, encrypted `VAPID_PRIVATE_KEY`,
encrypted `PUSH_DISPATCH_SECRET` (random 256-bit secret), and
`VAPID_SUBJECT` (a valid HTTPS site origin). Generate a P-256 VAPID key pair
once and retain it across deployments. Apply the additive D1 migration.
The scheduler in `scheduler/` needs `DAYSTRIDE_URL`, encrypted
`DAYSTRIDE_SITE_TOKEN` (the private Sites service credential), and encrypted
`DISPATCH_SECRET` (same value as the site's dispatch secret). Deploy it on
the free Workers plan with public and preview URLs disabled. Verify cron
execution and the site's notification status before advertising reminders.

Users install the PWA and enable notifications in Data > Notifications, then
send a test. iOS requires a home-screen web app on iOS 16.4 or later.
The ChatGPT tools get_notification_status and set_notification_preferences
manage global preferences; the device permission itself is user-controlled.
Google Calendar-linked activities are suppressed, not copied to Calendar.
Delivery is best effort; device/network delays can occur, and an ambiguous
send is not retried to avoid duplicates. Titles are hidden by default.

Run the isolated backup restore test with `node --experimental-strip-types --test tests/restore.test.mjs` on Node 24. It uses the MCP route and an in-memory SQLite database.

Run reminder tests with `node --experimental-strip-types --test tests/reminders.test.mjs`.
The suite checks the Brisbane leap-day boundary and runs the scheduled Worker with a mocked HTTP response. Verify live cron separately by checking that both lastRun and lastSuccess advance across successive minutes, even with zero devices.

Run the link tests with `node --experimental-strip-types --test tests/planner-link.test.mjs`.

Training shows planned and scheduled training sessions for the selected Brisbane date from today onward. Only logged workouts contribute to muscle coverage and activity counts.
Muscle maps outline planned training targets for the selected date. Structured muscle lists supply targets. Unknown targets stay unassigned and only logs affect counts.
Training orders completed sessions by Brisbane start time. An approximate start (≈) uses the original logged timestamp minus known duration. Otherwise Training labels the logged time or shows Time unknown. Linked workouts appear once.
Training offers optional machine cues for exact planned exercise names. Each diagram shows equipment travel and links to a Mayo Clinic demonstration.
Meal logging accepts new or changed loggedAt values as ISO timestamps with a time zone (Z or ±HH:MM). Omit loggedAt on unrelated edits to retain the original timestamp.
Progress uses one measured weight per Brisbane date, preferring morning readings. Empty and estimated values are skipped. Missing dates remain gaps.
The dashed weight trend averages measured days from each chart date and the preceding six Brisbane dates, including dates before the visible range. Counts indicate partial windows.
Food diary totals accept both fibreG and fiberG once per meal. A recorded zero counts as known.
Planned Training cards display structured exercises, phases and session notes with a free-text fallback. Run the render fixtures with `node --import tsx --test tests/planned-workout.test.tsx` after dependency installation.
Planned mobility exercises have independent, expandable How to do it guides for wall calf stretches, shoulder rolls, seated figure-four stretches and standing side bends. Unmatched names retain stored cues.
Planned goblet squats, flat dumbbell presses and bench-supported dumbbell rows include inline poses and links to the corresponding ACE exercise guide.
The dumbbell Romanian deadlift guide requires a dumbbell-specific name. Plain plank shows the forearm variation. Other deadlift and plank variants remain unmatched.
The 13 static guides share lib/technique.ts. A plan or exercise row can reference exerciseId. Otherwise exact normalized names and aliases resolve at display time. Catalogue muscles and equipment describe exercises only and never change logged activity.
equipmentMatch reads one location’s equipment_inventory profile. Missing means absent from that list, unknown means no usable inventory, and conditional requires verification. Optional items never block a match.
