# Waw

**[waw.ai.id](https://waw.ai.id)** · Get everyday tasks done. Waw is a free workspace for small teams: projects, a task board, calendar, notes and meetings in one place, with AI that runs on [Sarvam](https://www.sarvam.ai).

## Inbox to tasks

Paste a message, or drop a PDF, photo or screenshot. Waw reads it, finds what needs doing, and drafts your reply. You check the suggestions, then add them to the board in one click.

1. **Document AI** (Parse) turns the file into text, tables included.
2. **Clef** decides: does this ask for anything, is the sender waiting for a reply, what is it about?
3. **DeepSeek V4.1 Flash** pulls out the tasks, deadlines and assignees as JSON, and drafts the reply in the language of the message.
4. **Clef** ranks how urgent each task is.

Nothing reaches the board until you approve it.

## Sarvam

| Product | Model | Endpoint | Code |
|---|---|---|---|
| Document AI | `sarvam-vision-v1` | `POST /doc-ai/v1/job/parse` | `lib/sarvam.ts`, `app/api/inbox/parse` |
| Decisions API | `clef` | `POST /v2/systemone` | `lib/sarvam.ts`, `lib/inbox/analyze.ts` |
| Token Factory | `deepseekv4.1-flash-1214` | `POST /v2/chat/completions` | `lib/inbox/analyze.ts`, `app/api/chat` |

## Status

| Feature | State |
|---|---|
| Inbox to tasks | Working |
| Workspaces, projects, board, calendar, notes, team, live updates | Working |
| Site assistant | Working |
| Daily briefing | Planned |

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

## Deploy

Waw runs on Cloudflare Workers through [OpenNext](https://opennext.js.org/cloudflare).

1. Set your own domain in `wrangler.jsonc`.
2. Put the three `NEXT_PUBLIC_` values in `.env.production.local`.
3. Run `npm run deploy`.
4. Upload the other values as secrets: `npx wrangler secret bulk secrets.json`.

## Layout

```
app/          pages and API routes
components/   UI
db/           schema and setup script
lib/          database, auth, storage and helpers
```

---

Made by the developer of [duacincin.id](https://duacincin.id).
