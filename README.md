# ShifoHalqa

**Remote care between clinic visits.** A doctor assigns a home plan, the patient completes it as daily tasks on a phone, and only the exceptions reach the doctor's queue.

[![CI](https://github.com/mymuhyo/uzhack-shifohalqa/actions/workflows/ci.yml/badge.svg)](https://github.com/mymuhyo/uzhack-shifohalqa/actions/workflows/ci.yml)

[**Live demo**](https://shifohalqa.vercel.app) · no sign-up, synthetic data only · Uzbek and English · [O‘zbekcha qo‘llanma](docs/README.uz.md)

Built for UzHack 2026 (Uzbekistan–Malaysia Tech Bridge), Smart Healthcare track, and tidied up afterwards.

![Doctor dashboard with one urgent and one review item, the latest blood pressure and a 7-day summary](docs/images/doctor-queue.png)

| Pose tracking in the browser | Measured result |
|---|---|
| <img src="docs/images/exercise-tracking.png" width="300" alt="Skeleton overlay and live knee angle on a public CDC chair-stand clip"> | <img src="docs/images/exercise-result.png" width="300" alt="Two complete repetitions with minimum knee angle per cycle and rule-based technique feedback"> |

## The idea

After a visit, a doctor rarely knows whether the home plan is being followed. Checking every patient by phone does not scale, and a "done" button is weak evidence.

ShifoHalqa separates three jobs: **AI measures, deterministic rules flag, the doctor decides.** Every record carries an evidence level, so the doctor can see how much weight it deserves:

| Level | Evidence |
|---|---|
| L0 | Patient's own report |
| L1 | Timer (defined in the rules, not yet used by a web screen) |
| L2 | Photo or recorded video, measured and confirmed by the patient |
| L3 | Live camera measurement of sufficient quality |
| L4 | A doctor reviewed and approved that specific record |

## What it does

- **Medication and blood pressure:** daily tasks for one to three medicines, with a reason for each missed dose. The doctor sets high and low blood-pressure limits, and every reading is kept, including repeats on the same day.
- **Doctor queue:** urgent items first. A dose missed because of side effects, or two days without any answer from the patient, also reaches the doctor.
- **7-day summary:** built from stored numbers. A model can draft a reply, but nothing is sent until the doctor edits and approves it.
- **Exercise tracking:** counts repetitions, joint angles and form errors. The demo page has five movements, and a doctor can assign three. Pose tracking runs on the device. A video, or frames for an AI comment, leave it only when the patient presses the button for that.
- **DoriMos:** reads a medicine box photo and compares the name and strength with the plan. The patient confirms the reading before it is saved.
- **Family link:** a revocable 24-hour link that shows only today's status.
- **Android app:** native camera tracking, step counter, and exercise reports that wait offline until the network returns.
- **Telegram:** a Mini App at `/tg` and a bot with alerts, status and replies. The Mini App opens in a browser; the bot code is here, but the bot is **not currently hosted**.

## Try it in two minutes

Use one browser for both roles; they share a private demo workspace.

1. Open the [demo](https://shifohalqa.vercel.app) and switch to **English** in the header.
2. Choose **Enter as doctor**, then **Assign plan**.
3. Choose **View as patient**. Select **Could not take it** → **Ran out of medicine** → **Send reason**.
4. Choose **View as doctor**, open the item in the queue, reply and choose **Approve record**.
5. Go back to the patient to see the reply and the L4 mark.

For exercise tracking without a camera, open [`/demo/mashq`](https://shifohalqa.vercel.app/demo/mashq) and choose **Try the CDC sample**.

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    Web["Web app<br/>Next.js, React"]
    Android["Android app<br/>Kotlin, Compose, Room"]
    TG["Telegram<br/>Mini App and bot"]
  end
  Web -- "MediaPipe Pose<br/>runs on device" --> Web
  Android -- "MediaPipe Pose<br/>runs on device" --> Android
  Web --> API["Next.js route handlers<br/>Zod validation, rules engine"]
  Android -- "paired bearer session" --> API
  TG --> API
  TG --> Bot["Python bot service<br/>aiogram"]
  API --> DB[("PostgreSQL<br/>Supabase")]
  Bot --> DB
  Bot -- "service secret" --> API
  API -- "box photo, 7-day numbers,<br/>problem frames" --> AI["AI models<br/>Vercel AI Gateway, Cloudflare,<br/>Gemini, OpenRouter"]
```

Design choices worth a look:

- **Safe retries.** Evidence, flag, task status and audit entry are written in one SQL statement with conflict handling, so a double tap or a network retry creates one record. See [`clinical-store.ts`](src/lib/clinical-store.ts).
- **Pure rules.** Thresholds and evidence levels are plain functions with no database or model calls. See [`src/lib/rules`](src/lib/rules).
- **Workspace isolation.** Clinical queries are scoped by workspace, patient and doctor. Pairing codes, mobile sessions and family links are stored only as hashes.
- **Wrong database, no writes.** Each database names its environment, and the server refuses to write when that name differs from its own `SHIFO_ENV_ID`.
- **Models can fail.** An uncertain reading asks for a retake; an outage falls back to manual entry at L0.
- **No generated medical advice.** Technique feedback comes from rules, never from a language model.
- **Shared test traces.** The web and Kotlin repetition counters are checked against the [same fixture](tests/fixtures/chair-stand/live.tsv).

## Tech stack

| Part | Tools |
|---|---|
| Web and API | TypeScript, Next.js 16, React 19, Tailwind CSS 4, Zod |
| Computer vision | MediaPipe Pose Landmarker, WebCodecs |
| Android | Kotlin, Jetpack Compose, CameraX, Room, WorkManager |
| Bot | Python, aiogram, psycopg |
| Data and hosting | PostgreSQL and Auth (Supabase), Vercel |
| Tests | Vitest, Playwright, pytest, JUnit, GitHub Actions |

## Run it locally

Requires Node.js 22 or newer.

```bash
npm ci
cp .env.example .env.local
openssl rand -hex 32
npm run dev
```

Put the generated value in `SESSION_SECRET` inside `.env.local` before starting the server. Clear the placeholder `DATABASE_URL` to run without a database: role switching and exercise tracking work, but plans and records do not.

For the full flow you need PostgreSQL. A plain local database is enough for the demo roles; clinic sign-in and video upload need a Supabase project.

```bash
createdb shifo
for file in tests/support/supabase-stub.sql supabase/migrations/*.sql; do
  psql -d shifo -X --single-transaction --set ON_ERROR_STOP=1 --file "$file"
done
```

Point `DATABASE_URL` at that database and keep `SHIFO_ENV_ID="final-preview"`. On Supabase, skip the stub file and apply only `supabase/migrations`.

Android, Telegram and AI provider setup is in the [Uzbek guide](docs/README.uz.md).

## Tests

```bash
npm run verify
npm run e2e
uv run --project services/telegram_bot --locked pytest services/telegram_bot/tests
```

`verify` runs types, lint, unit tests and a production build. Without a database, `e2e` runs only the session and exercise tests; set `SHIFO_E2E_DATABASE_URL` to an isolated test database for the rest. [CI](.github/workflows/ci.yml) runs all of these and the Android build on every push.

On 22 December 2026: 328 unit tests, 24 bot tests and 37 browser tests passed. One browser test that needs live AI credentials was skipped.

## Known limits

- This is a prototype, not a medical device. It has had no clinical trial, and the demo is meant for synthetic data only.
- Camera accuracy is unmeasured beyond public sample clips. Results on other people, phones and lighting are unknown.
- The server checks measurement quality but trusts the numbers a client sends, so L3 is not proof against a modified client.
- In the last [box-reading benchmark](docs/BENCHMARK.md), 7 of 10 synthetic images gave the expected result. The other three were readable boxes sent for a retake.
- English covers the web app and the Mini App. The voice coach, model-written text, ready-made doctor replies, bot messages and the Android app are in Uzbek.
- The two-day silence warning appears in the doctor's queue and in the bot's summary. It does not send a push message.
- Each demo workspace has one doctor and one patient, and old workspaces are not deleted automatically.

## More

- [Product specification](docs/SPEC.md), [engine contracts](docs/INTERFACES.md) and [benchmarks](docs/BENCHMARK.md), in Uzbek
- [Architecture decisions](docs/DECISIONS.md)
- AI coding agents, mainly Codex, were used for implementation, review and testing
