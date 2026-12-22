# ShifoHalqa

**Remote care between clinic visits.** A doctor assigns a home plan, the patient completes it as daily tasks on a phone, and only the exceptions reach the doctor's queue.

[**Live demo**](https://shifohalqa.vercel.app) · no sign-up, synthetic data only · the interface is in Uzbek · [O‘zbekcha qo‘llanma](docs/README.uz.md)

Built for UzHack 2026 (Uzbekistan–Malaysia Tech Bridge), Smart Healthcare track.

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
| L1 | Timer (defined in the rules, not yet used by a screen) |
| L2 | Photo or recorded video, measured and confirmed by the patient |
| L3 | Live camera measurement of sufficient quality |
| L4 | A doctor reviewed and approved that specific record |

## What it does

- **Medication and blood pressure:** daily tasks with a reason for each missed dose. Doctor-defined thresholds decide what is urgent.
- **Doctor queue:** urgent items first, with replies, requests to re-measure, follow-ups and a printable 7-day summary.
- **Exercise tracking:** counts repetitions, joint angles and form errors for five movements. Video stays on the device.
- **DoriMos:** reads a medicine box photo and compares the name and strength with the plan. The patient confirms the reading before it is saved.
- **Family link:** a revocable 24-hour link that shows only today's status.
- **Android app:** native camera tracking, step counter, and exercise reports that wait offline until the network returns.
- **Telegram bot:** alerts for doctors, status and replies for patients. The code is here, but the bot is **not currently hosted**.

## Try it in two minutes

Use one browser for both roles; they share a private demo workspace.

1. Open the [demo](https://shifohalqa.vercel.app) and choose **Shifokor sifatida kirish** (doctor), then **Rejani biriktirish** (assign plan).
2. Go back to the home page and choose **Bemor sifatida kirish** (patient). Select **Icha olmadim** (couldn't take it) → **Dori tugadi** (out of medicine) → **Sababni yuborish** (send).
3. Return as the doctor, open the item with **Ko‘rib chiqish** (review), reply and approve it.
4. Return as the patient to see the reply and the L4 mark.

For exercise tracking without a camera, open [`/demo/mashq`](https://shifohalqa.vercel.app/demo/mashq) and select **CDC namunasini sinash** (try the CDC sample).

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    Web["Web app<br/>Next.js, React"]
    Android["Android app<br/>Kotlin, Compose, Room"]
    TG["Telegram"]
  end
  Web -- "MediaPipe Pose<br/>runs on device" --> Web
  Android -- "MediaPipe Pose<br/>runs on device" --> Android
  Web --> API["Next.js route handlers<br/>Zod validation, rules engine"]
  Android -- "paired bearer session" --> API
  TG --> Bot["Python bot service<br/>aiogram"]
  API --> DB[("PostgreSQL<br/>Neon")]
  Bot --> DB
  API -- "box photo, public sample clip" --> AI["Vision models<br/>Cloudflare, Gemini, fallbacks"]
```

Design choices worth a look:

- **Safe retries.** Evidence, flag, task status and audit entry are written in one SQL statement with conflict handling, so a double tap or a network retry creates one record. See [`clinical-store.ts`](src/lib/clinical-store.ts).
- **Pure rules.** Thresholds and evidence levels are plain functions with no database or model calls. See [`src/lib/rules`](src/lib/rules).
- **Workspace isolation.** Clinical queries are scoped by workspace, patient and doctor. Pairing codes, mobile sessions and family links are stored only as hashes.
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
| Data and hosting | PostgreSQL (Neon), Vercel |
| Tests | Vitest, Playwright, pytest, JUnit |

## Run it locally

Requires Node.js 22 or newer.

```bash
npm ci
cp .env.example .env.local
openssl rand -hex 32
npm run dev
```

Put the generated value in `SESSION_SECRET` inside `.env.local` before starting the server. Clear the placeholder `DATABASE_URL` to run without a database: role switching and exercise tracking work, but plans and records do not.

For the full flow, set `DATABASE_URL` to a separate Neon development branch and load the schema with that branch's direct URL:

```bash
psql "$DATABASE_URL_UNPOOLED" -X --single-transaction --set ON_ERROR_STOP=1 --file schema.sql
```

Android, Telegram and AI provider setup is in the [Uzbek guide](docs/README.uz.md).

## Tests

```bash
npm run verify
npm run e2e
uv run --project services/telegram_bot --locked pytest services/telegram_bot/tests
```

`verify` runs types, lint, unit tests and a production build. Without a database, `e2e` runs only the session and exercise tests; set `SHIFO_E2E_DATABASE_URL` to an isolated test database for the rest.

On 22 December 2026: 203 unit tests, 22 bot tests and 31 browser tests passed. One browser test that needs live AI credentials was skipped.

## Known limits

- This is a prototype, not a medical device. It has had no clinical trial, and the demo is meant for synthetic data only.
- Camera accuracy is unmeasured beyond public sample clips. Results on other people, phones and lighting are unknown.
- The server checks measurement quality but trusts the numbers a client sends, so L3 is not proof against a modified client.
- In the last [box-reading benchmark](docs/BENCHMARK.md), 7 of 10 synthetic images gave the expected result. The other three were readable boxes sent for a retake.
- Each demo workspace has one doctor and one patient, and old workspaces are not deleted automatically.

## More

- [Product specification](docs/SPEC.md), [engine contracts](docs/INTERFACES.md) and [benchmarks](docs/BENCHMARK.md), in Uzbek
- `tasks/`, `competition/` and `archive/` hold hackathon planning notes and are kept as history
- AI coding agents, mainly Codex, were used for implementation, review and testing
