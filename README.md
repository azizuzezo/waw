# Waw

**Get everyday tasks done.** Waw is a free workspace for small teams: projects, a task board, calendar, notes and meetings in one place, with AI that runs on [Sarvam](https://www.sarvam.ai).

Entry for the **Sarvam AI Year-End Hackathon** (December 25 to 30, 2026), track **Stop Procrastinating**.

## Status

| Feature | State |
|---|---|
| Workspaces, projects, board, calendar, notes, team, live updates | Working |
| Site assistant, answered by DeepSeek V4.1 Flash on Sarvam | Working |
| Inbox to tasks: paste a message or screenshot, get tasks and a reply draft | In progress |
| Daily briefing | Planned |

## Sarvam

| Product | Model | Endpoint | Used for |
|---|---|---|---|
| Token Factory | `deepseekv4.1-flash-1214` | `POST /v2/chat/completions` | Site assistant (`app/api/chat/route.ts`) |

## Stack

- Next.js 16, React 19, TypeScript, Tailwind CSS 4
- [Neon](https://neon.com): Postgres 18, Auth (Google sign-in), Data API, Object Storage
- Row level security on every table: the browser queries Postgres directly, and the database decides what each person can see

## Run it

You need Node 22+, a Sarvam API key, and a Neon project.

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

Fill in the remaining values in `.env.local`; each one is explained there. Open http://localhost:3000.

## Layout

```
app/          pages and API routes
components/   UI
db/           schema and setup script
lib/          database, auth, storage and helpers
```

---

Made by the developer of [duacincin.id](https://duacincin.id).
