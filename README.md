# Waw

**The thing you keep putting off, done today.**

Say what needs doing, and Waw turns it into tasks, reads your paperwork for deadlines, and reminds you on WhatsApp or by email. Free, and built with [Sarvam AI](https://www.sarvam.ai).

[**waw.ai.id**](https://waw.ai.id) · [Sarvam Year-End Hackathon 2026](https://www.sarvam.ai/year-end-hackathon)

![Waw landing page](public/shots/landing.webp)

## What it does

**Today.** One task to start with and a first step that takes five minutes. Press start and the whole screen becomes a clock and that one step. Next to it is the day as a line: drag a task onto an hour to give it time. Below are the assistant, the papers with a date coming up, and what this month cost.

**Ask Waw.** One box for everything: "remind me to pay the electricity bill tomorrow at 9", "I have to renew my passport and call mom", "when does my lease end?". It adds tasks, reminders, events and notes, finishes tasks, and answers from your own documents.

**Documents.** Take a photo of a bill, receipt, lease, ID or handwritten note. Waw names and files it, pulls out the amount, details and dates, and offers a reminder before each one. You can ask a document a question, turn it into tasks, download its tables as CSV, and see what your receipts add up to each month. Papers are private until you share them.

**Tools.** Nineteen small forms in six groups: get a first step that takes five minutes, break a goal into dated tasks, reply to a message, translate, explain a letter, weigh a decision, check a message for a scam, plan meals or an exam, chase an unpaid invoice.

**Reminders and a morning plan.** Sent by WhatsApp or email at the time you pick, in your time zone.

**A normal workspace around it.** Task board, calendar, notes, projects, team roles, live updates and a REST API.

## Roles and deleting

| Role | Can do |
| --- | --- |
| Owner / Admin | Manage people and settings, approve delete requests, delete work data |
| Member | Add and change tasks, projects, notes, events and documents; cancel them; ask an admin to delete |
| Viewer | Read-only |

Work data is never deleted straight away. Anyone who can edit can **cancel** it: a task moves to the Cancelled column, a project to Cancelled, and a note, document or event is marked cancelled and can be restored. Deleting for good needs an admin — a member sends a request, and the admin approves or rejects it in Team → Delete requests.

## Screenshots

| Today | A day with Waw |
| --- | --- |
| ![The Today page](public/shots/today.webp) | ![The landing page's day timeline](public/shots/day.webp) |

## Built with Sarvam AI

Waw uses four Sarvam products in production. Every call goes through `lib/ai/sarvam.ts` to `https://api.sarvam.ai`.

| Sarvam product | Model / endpoint | What it does in Waw | Code |
| --- | --- | --- | --- |
| **Document AI** | Parse (`/doc-ai/v1/job/parse`) | Turns photos and PDFs into text and tables | `lib/ai/sarvam.ts`, `app/api/documents` |
| **Sarvam Prism** | Decisions API (`/v2/systemone`, model `clef`) | Files documents, ranks urgency, weighs options, scores scams, and checks that the assistant did what it says it did | `lib/documents/analyze.ts`, `lib/tools/run.ts`, `lib/ai/message.ts`, `lib/assistant/run.ts` |
| **Token Factory** | `deepseekv4.1-flash-1214` (`/v2/chat/completions`) | Tool calling for the assistant, extraction as JSON, writing | `lib/assistant`, `lib/tools` |
| **Saaras** | `saaras:v4` (`/speech-to-text`) | Speaking instead of typing | `app/api/transcribe` |

Two details worth a look:

- `lib/assistant/run.ts` replays earlier answers together with their tool calls, and asks Sarvam Prism whether an answer claims an action. If it does and no tool ran, the model has to call one. Without this it sometimes said "added" and saved nothing.
- Text inside documents and messages is treated as content. Instructions hidden in a scanned page are not followed.

## How reminders arrive on time

```
app ── wake(at) ──▶ Hub (Durable Object, one alarm) ── due ──▶ /api/internal/dispatch
                     ▲        │                                      │
                     │ WebSocket                                     ├─▶ email (Resend or Cloudflare)
                     │        ▼                                      └─▶ Hub ─▶ WhatsApp
                 wa-engine (Go, whatsmeow)
```

The hub sleeps until the next reminder, so nothing polls the database. WhatsApp messages leave through a shared gateway number, or through `wa-engine` if you link a number of your own. The engine opens the connection itself and needs no public address, and with it people can also write back. If WhatsApp fails, the reminder goes by email. A number is used only after its owner types in the code Waw sent to it.

## Stack

- Next.js 16, React 19, TypeScript and Tailwind CSS 4 on Cloudflare Workers
- [Neon](https://neon.com): Postgres 18, Auth (Google sign-in), Data API and Object Storage
- Row level security on every table: the browser queries Postgres directly, and the database decides what each person can see

## Run it

You need Node 22+, a Sarvam API key and a Neon project.

```bash
npm install
cp .env.local.example .env.local

# Neon: enable Auth and the Data API, then create the buckets
neon neon-auth enable
neon data-api create --auth-provider neon_auth --add-default-grants
neon buckets create avatars --access-level public_read
neon buckets create attachments
neon env pull --file .env.local

npm run db:setup   # creates the tables in an empty database
npm run dev
```

An existing database needs the roles/cancel/delete-requests migration once:

```bash
psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-25-roles-cancel-delete-requests.sql
```

Fill in the remaining values in `.env.local`; each one is explained there. Open http://localhost:3000. Timed messages, WhatsApp and email need the deployed Worker.

## Deploy

Waw runs on Cloudflare Workers through [OpenNext](https://opennext.js.org/cloudflare).

1. Set your own domain in `wrangler.jsonc` and in `worker/hub.ts`.
2. Put the `NEXT_PUBLIC_` values in `.env.production.local`.
3. Email: set `RESEND_API_KEY`, or run `npx wrangler email sending enable <domain>` and set `EMAIL_TO_ANYONE=1` (needs the Workers Paid plan).
4. Run `npm run deploy`, then upload the other values as secrets: `npx wrangler secret bulk secrets.json`.

### WhatsApp

Reminders can leave through a shared gateway number instead of an engine of your own. Set two Worker secrets: `WA_RELAY_URL` (the gateway's relay endpoint) and `WA_RELAY_SECRET` (its key). Messages are then sent only, titled "WAW Reminder", and replies are not read.

To run your own number instead, use one that is not your personal one. The engine runs anywhere that stays on, and only one copy may run per number.

```bash
cd wa-engine
CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o waw-engine .
ENGINE_SECRET=... ./waw-engine
```

Scan the QR code it prints, or the one on `/admin`. The device keys are kept in `./data`. With an engine, people can also write back to Waw.

## Layout

```
app/          pages and API routes
components/   UI
db/           schema and setup script
lib/          assistant, tools, documents, notifications, database
worker/       Worker entry and the hub
wa-engine/    WhatsApp engine (Go)
```

---

Made by the developer of [duacincin.id](https://duacincin.id).
