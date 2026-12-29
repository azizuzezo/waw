<h1 align="center">Waw</h1>

<p align="center">
  <a href="https://waw.ai.id">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/readme/hero-dark.svg">
      <img src="public/readme/hero-light.svg" width="100%" alt="The thing you keep putting off, done today. A typed sentence becomes a task, a bill is scanned for its due date, and a reminder arrives at 09:00.">
    </picture>
  </a>
</p>

<p align="center">
  Say what needs doing, and Waw turns it into tasks, reads your paperwork for deadlines,<br>
  and reminds you on WhatsApp or by email. Free, and powered by <a href="https://www.sarvam.ai">Sarvam</a>.
</p>

<h3 align="center">
  <a href="https://waw.ai.id/try">Try it live, no sign-in</a> &nbsp;·&nbsp;
  <a href="https://waw.ai.id/demo">Watch the 2-minute demo</a> &nbsp;·&nbsp;
  <a href="https://waw.ai.id">waw.ai.id</a>
</h3>

<p align="center">
  <a href="https://nextjs.org"><img src="public/readme/badge-next.svg" height="30" alt="Next.js 16"></a>
  <a href="https://developers.cloudflare.com/workers/"><img src="public/readme/badge-workers.svg" height="30" alt="Cloudflare Workers"></a>
  <a href="https://neon.com"><img src="public/readme/badge-neon.svg" height="30" alt="Neon Postgres 18"></a>
  <a href="https://tailwindcss.com"><img src="public/readme/badge-tailwind.svg" height="30" alt="Tailwind CSS 4"></a>
  <a href="wa-engine"><img src="public/readme/badge-go.svg" height="30" alt="WhatsApp engine in Go"></a>
</p>

<p align="center">
  <a href="#try-it-live">Try it live</a> ·
  <a href="#what-it-does">Features</a> ·
  <a href="#powered-by-sarvam">Sarvam</a> ·
  <a href="#how-reminders-arrive-on-time">Reminders</a> ·
  <a href="#roles-and-deleting">Roles</a> ·
  <a href="#stack">Stack</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#deploy">Deploy</a>
</p>

## Try it live

<a href="https://waw.ai.id/demo"><img src="public/shots/demo.webp" width="100%" alt="Demo video: Waw has looked up how to renew a driving licence, with the cost, the papers to have ready and the steps"></a>

| | |
| --- | --- |
| **Open the app** | **[waw.ai.id/try](https://waw.ai.id/try)** opens a guest space with sample tasks, a bill and a habit. No sign-in needed. |
| **Watch the demo** | **[waw.ai.id/demo](https://waw.ai.id/demo)**, two minutes in the real app. Only the waiting is cut, and the narrator is Bulbul. |
| **Visit the site** | **[waw.ai.id](https://waw.ai.id)** has a preview you can play with, and Google sign-in for a space you keep. |

Guests can use everything except WhatsApp, email and invitations. A guest space is deleted after 7 days.

**Three things to try first**

1. On **Today**, press **Start 5 minutes** on the task Waw picked.
2. Open "Renew my passport" and press **Look it up**.
3. In **Ask Waw**, type or say "When is my electricity bill due?" and it answers from the sample bill.

**Shorter clips:** [a resolution made in Hindi](https://waw.ai.id/resolution.mp4) (40 seconds), with the whole interface in Hindi and the check-in read aloud, and [Sarvam Prism picking the first task](https://waw.ai.id/prism.mp4) (20 seconds), with the five-minute timer.

## What it does

<p align="center">
  <a href="#read-about-each-one"><img src="public/readme/feature-today.svg" width="400" alt="Today: one task, and a first step of five minutes"></a>
  <a href="#read-about-each-one"><img src="public/readme/feature-ask.svg" width="400" alt="Ask Waw: one box for tasks, reminders and questions"></a>
  <a href="#read-about-each-one"><img src="public/readme/feature-documents.svg" width="400" alt="Documents: photograph the bill, then forget it"></a>
  <a href="#read-about-each-one"><img src="public/readme/feature-tools.svg" width="400" alt="Tools: small forms for when you are stuck"></a>
  <a href="#read-about-each-one"><img src="public/readme/feature-reminders.svg" width="400" alt="Reminders: on WhatsApp or by email, at your time"></a>
  <a href="#read-about-each-one"><img src="public/readme/feature-workspace.svg" width="400" alt="A normal workspace: board, calendar, notes, projects, team and API"></a>
</p>

<a href="https://waw.ai.id"><img src="public/shots/today.webp" width="100%" alt="The Today page: one task to start with, the day as a line, Ask Waw, papers with a date, and spending"></a>

| The landing page | The climb |
| --- | --- |
| <img src="public/shots/landing.webp" alt="Waw landing page"> | <img src="public/shots/day.webp" alt="A stop on the climb: Sarvam Prism gives each task a likelihood"> |

The preview on [the landing page](https://waw.ai.id) works without signing in: type what you are putting off and it goes on the flag, play the voice note, ask Prism about a task, press a block on the bill, hear the note in five languages, draw your own flag.

### Read about each one

<details open>
<summary><b>Today</b></summary>
<br>

One task to start with and a first step that takes five minutes. Sarvam Prism picks that task: it asks how much it would hurt if each open task waited until tomorrow, and the one with the highest chance goes first. Press start and the whole screen becomes a clock and that one step. At the top is a short briefing for the day, written by DeepSeek V4.1 Flash in your language and read aloud by Bulbul. Next to it is the day as a line: drag a task onto an hour to give it time. Below are Ask Waw, the papers with a date coming up, and what this month cost.

</details>

<details>
<summary><b>Resolution</b></summary>
<br>

Say what you want to change this year, like "Read more books" or "Save money". Waw turns it into a weekly plan: two to four small habits with a five-minute version for bad days, a first step for today, and a weekly check-in on WhatsApp or by email. Sarvam Prism picks the habit that is easiest to start today, and Bulbul reads the check-in aloud. You can also tell Waw your resolution in Ask Waw ([`lib/resolutions.ts`](lib/resolutions.ts), [`app/(app)/[workspace]/resolution/page.tsx`](app/(app)/[workspace]/resolution/page.tsx)).

</details>

<details>
<summary><b>Ask Waw</b></summary>
<br>

One box for everything. It adds, edits, finishes and deletes tasks, sets reminders and events, saves notes, and answers from your own documents. Say things like:

- "Remind me to pay the electricity bill tomorrow at 9"
- "I have to renew my passport and call mom"
- "When does my lease end?"

**Or just talk.** Press the round button and speak: Waw hears when you stop, does what you asked, answers aloud in your language and listens again. Tap to interrupt. Dictate listens, DeepSeek on Token Factory acts, and Bulbul speaks sentence by sentence, so the answer starts before all of it is made ([`lib/client/voice-loop.ts`](lib/client/voice-loop.ts), [`app/api/voice/route.ts`](app/api/voice/route.ts)).

</details>

<details>
<summary><b>Legwork</b></summary>
<br>

For "renew my passport" Waw finds the official page, the fee, the papers to bring and the first step that takes five minutes. The agent works on its own, so you can close the task and come back. Only pages its searches really returned are shown as sources ([`app/api/legwork/route.ts`](app/api/legwork/route.ts)).

</details>

<details>
<summary><b>Your language</b></summary>
<br>

- **The whole interface in your language:** pick English, Bahasa Indonesia, or any of the 22 scheduled languages of India from the globe button or Settings, Language. Buttons, menus, dates and labels all switch, and the choice is remembered on this device.
- **Speak** to Waw in English or an Indian language.
- **Listen** to papers, answers and legwork in English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi or Odia.
- **Read** any text, paper or answer in all 22 scheduled languages of India. The twelve without a voice yet are shown as text: Assamese, Urdu, Nepali, Konkani, Kashmiri, Sindhi, Sanskrit, Santali, Manipuri, Bodo, Maithili and Dogri.
- **Say it in their language:** record a message and send it in any language you can listen in, or in Assamese, still in your own voice.

</details>

<details>
<summary><b>Documents</b></summary>
<br>

Take a photo of a bill, receipt, lease, ID or handwritten note. Waw names and files it, pulls out the amount, details and dates, and offers a reminder before each one. You can ask a document a question, turn it into tasks, download its tables as CSV, and see what your receipts add up to each month, against limits you set per group. The month can start on payday. Papers are private until you share them.

</details>

<details>
<summary><b>Tools</b></summary>
<br>

| Group | Tools |
| --- | --- |
| Plan and start | Get unstuck, Break it down, What should I do first?, Plan my day |
| Write | Reply to a message, Write a message, Make it better, Translate, Say it in their language |
| Understand | Summarize, Explain simply, Message to tasks |
| Decide and check | Help me choose, Is this a scam? |
| Home and study | Meals and shopping list, Trip checklist, Study plan |
| Small business | Payment reminder, Product post, Answer a complaint |

</details>

<details>
<summary><b>Reminders and a morning plan</b></summary>
<br>

Sent by WhatsApp or email at the time you pick, in your time zone. The morning plan looks at your tasks, calendar and papers and tells you what the day holds.

</details>

<details>
<summary><b>Habits</b></summary>
<br>

Things you want to keep doing, every day or a few times a week, with a streak and a month of ticks. The reminder stays quiet on days you have already done it. After a few missed days Waw does not count what you lost: it offers the five-minute version and starts the clock.

</details>

<details>
<summary><b>A normal workspace around it</b></summary>
<br>

Task board, calendar, notes, projects, team roles, live updates and a [REST API](https://waw.ai.id/api-docs). The New task form reads a date or time from the title too, so "Kal shaam 5 baje call the plumber" gets tomorrow's due date and shows the time it found.

</details>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/readme/tools-dark.svg">
  <img src="public/readme/tools-light.svg" width="100%" alt="The names of the tools, scrolling past">
</picture>

## What are you putting off?

Press the one that sounds like you.

<details>
<summary><b>"There is a bill I have not opened."</b></summary>
<br>

Take a photo of it. Waw names and files it, reads the amount and the due date, and offers a reminder before that date. Once you have paid, mark it as paid and it counts towards the month's spending.

**You use:** Documents, then Reminders.

</details>

<details>
<summary><b>"I do not even know what it takes."</b></summary>
<br>

Open the task and press **Look it up**. An agent searches the web and comes back in about 20 seconds with what to have ready, what it costs, how long it takes, the steps in order and the pages it used. The steps go straight to your board.

**You use:** Tasks.

</details>

<details>
<summary><b>"It is too big, so I never begin."</b></summary>
<br>

Give it to **Get unstuck** and you get three tiny steps, the first of which takes five minutes. Press start and the whole screen becomes a clock and that one step. When the clock runs out you can stop, or keep going now that you have started.

**You use:** Tools, then Today.

</details>

<details>
<summary><b>"I still owe someone a reply."</b></summary>
<br>

Paste what they sent into **Reply to a message** and say what you want to answer. If the message is really a list of chores, **Message to tasks** pulls them out with their dates, and you check them before anything is saved. A screenshot works too.

**You use:** Tools.

</details>

<details>
<summary><b>"I signed something and forgot what it says."</b></summary>
<br>

Scan the contract, then ask it: "when does my lease end?" Waw answers from your own document and can turn its duties into tasks. The original file stays next to what was read from it, so you can check.

**You use:** Documents, then Ask Waw.

</details>

## Powered by Sarvam

<a href="https://www.sarvam.ai">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/sarvam-wordmark-white.svg">
    <img src="public/sarvam-wordmark.svg" alt="Sarvam" width="200">
  </picture>
</a>

Every AI feature in Waw runs on Sarvam's APIs. These are the products in use, all called from one client file, [`lib/ai/sarvam.ts`](lib/ai/sarvam.ts), unless a row links to another.

| Product | What it does in Waw |
| --- | --- |
| **Document AI** | Reads photos, scans and PDFs, including their tables |
| **Sarvam Prism** (Decisions API) | Answers with probabilities: picks the first task on Today, sorts papers, ranks how urgent a task is, weighs options, looks for signs of a scam |
| **Token Factory** (DeepSeek V4.1 Flash) | Pulls out tasks and dates as structured data, calls the actions behind Ask Waw, and writes the daily briefing |
| **Sarvam 105B** (`sarvam-105b`) | Writes the text in Tools, and answers questions about a document |
| **Cowork** (Managed Agents API) | Does the legwork: an agent with web search researches one task and answers as structured data |
| **Voice Agents** | Call Waw from Ask: the agent knows your open tasks, and what you agree on is saved when you say so. The key stays on the server ([`app/api/voice-agent`](app/api/voice-agent)) |
| **Dictate** | Turns rambling speech into a clean request for Ask Waw, with the names of your people and projects spelled right |
| **Saaras** (`saaras:v4`) | Writes down your exact words when you fill in a tool by voice, and steps in if Dictate fails |
| **Bulbul** (`bulbul:v4-flash` for English, `bulbul:v3` for the other languages) | Answers aloud in spoken conversations, and reads papers, answers and legwork aloud in 11 languages |
| **Mayura** and **Sarvam Translate** (`mayura:v1`, `sarvam-translate:v1`) | Put any text into 22 Indian languages, and prepare what Bulbul reads |
| **Content Studio** (Dubbing API) | Turns a voice message into another language in the speaker's own voice |

<details>
<summary><b>How Ask Waw avoids saying "done" when it is not</b></summary>
<br>

When an answer comes back without any action behind it, Sarvam Prism checks whether that answer claims something was added, changed or saved. If it does, Waw is told that nothing was saved and has to call the action. The code is in [`lib/assistant/run.ts`](lib/assistant/run.ts).

</details>

## How reminders arrive on time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/readme/flow-dark.svg">
  <img src="public/readme/flow-light.svg" width="100%" alt="The app tells the hub when to wake. The hub sleeps on one alarm, then calls dispatch. Dispatch sends email directly, and WhatsApp through the hub and a gateway or wa-engine.">
</picture>

The hub sleeps until the next reminder, so nothing polls the database. If WhatsApp fails, the reminder goes by email.

<details>
<summary><b>Follow one reminder, step by step</b></summary>
<br>

1. **The app saves the reminder** and calls `wake(at)` on the hub, a single Durable Object in [`worker/hub.ts`](worker/hub.ts).
2. **The hub sets its one alarm**, unless an earlier one is already set, and goes back to sleep.
3. **The alarm rings** and the hub calls `/api/internal/dispatch`.
4. **Dispatch claims what is due** in one SQL statement, so two runs at once never send the same reminder twice.
5. **It delivers** the way the person chose: email through Resend or Cloudflare, WhatsApp back through the hub.
6. **It returns the time of the next reminder**, and the hub sets the alarm again. If dispatch fails, the hub tries again a minute later.

</details>

<details>
<summary><b>Two ways out to WhatsApp</b></summary>
<br>

| | Shared gateway | Your own `wa-engine` |
| --- | --- | --- |
| Number | The gateway's | One you link by QR code |
| Connection | The hub calls it over HTTPS | The engine opens a WebSocket to the hub and needs no public address |
| Replies | Not read | People can write back to Waw |

Either way, a number is used only after its owner types in the code Waw sent to it. [Set one up](#whatsapp).

</details>

## Roles and deleting

| Role | Can do |
| --- | --- |
| Owner / Admin | Manage people and settings, approve delete requests, delete work data |
| Member | Add and change tasks, projects, notes, events and documents; cancel them; ask an admin to delete |
| Viewer | Read-only |

Anyone who can edit can **cancel** work without losing it. **Deleting for good** needs an admin.

<details>
<summary><b>Cancel or delete: what happens</b></summary>
<br>

- **Cancel:** a task moves to the Cancelled column, a project to Cancelled, and a note, document or event is marked cancelled and can be restored.
- **Delete:** a member sends a request, and an admin approves or rejects it in **Team → Delete requests**.

</details>

## Stack

- **App:** Next.js 16, React 19, TypeScript and Tailwind CSS 4 on Cloudflare Workers
- **Data:** [Neon](https://neon.com), with Postgres 18, Auth (Google sign-in and guests), Data API and Object Storage
- **Access:** row level security on every table. The browser queries Postgres directly, and the database decides what each person can see

<details>
<summary><b>Where things are</b></summary>

```
app/          pages and API routes
components/   UI
db/           schema, setup script and migrations
lib/          Ask Waw, tools, documents, notifications, database
worker/       Worker entry and the hub
wa-engine/    WhatsApp engine (Go)
```

</details>

## Run it

You need Node 22+, a [Sarvam API key](https://indus.sarvam.ai/key-management), and a [Neon](https://neon.com) project with the Neon CLI.

**1. Install**

```bash
npm install
cp .env.local.example .env.local
```

**2. Set up Neon:** enable Auth and the Data API, then create the buckets

```bash
neon neon-auth enable
neon data-api create --auth-provider neon_auth --add-default-grants
neon buckets create avatars --access-level public_read
neon buckets create attachments
neon env pull --file .env.local
```

**3. Fill in the remaining values** in `.env.local`. Each one is explained there. Git ignores this file, and the repository holds only the empty template.

**4. Create the research agent** and put the ID it prints in `.env.local`

```bash
node --env-file=.env.local scripts/legwork-agent.mjs
```

**5. Create the tables and start**

```bash
npm run db:setup   # creates the tables in an empty database
npm run dev
```

Open http://localhost:3000. Timed messages, WhatsApp and email need the deployed Worker.

<details>
<summary><b>Already have a Waw database?</b> Run the migrations once</summary>
<br>

Run them in this order. They add roles, cancelling and delete requests, then habits and spending limits, then guests and legwork, then resolutions.

```bash
psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-25-roles-cancel-delete-requests.sql
psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-25-habits-and-budgets.sql
psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-26-guests-and-legwork.sql
psql "$DATABASE_URL_UNPOOLED" -f db/migrations/2026-12-27-resolutions.sql
neon data-api refresh-schema --database <name>
```

</details>

## Deploy

Waw runs on Cloudflare Workers through [OpenNext](https://opennext.js.org/cloudflare).

1. Set your own domain in `wrangler.jsonc` and in `worker/hub.ts`.
2. Put the `NEXT_PUBLIC_` values in `.env.production.local`.
3. Email: set `RESEND_API_KEY`, or run `npx wrangler email sending enable <domain>` and set `EMAIL_TO_ANYONE=1` (needs the Workers Paid plan).
4. Run `npm run deploy`, then upload the other values as secrets: `npx wrangler secret bulk secrets.json`. Keep `secrets.json` outside the repository.

### Guests

People can open Waw without an account. A guest is a normal account with a made-up address, a random password nobody sees, and a space that is deleted after 7 days. Turn it on in this order, so that a password can never be used to claim someone else's address:

```bash
neon neon-auth config webhook update --enabled --url https://<your domain>/api/auth-hook --enabled-events user.before_create
neon neon-auth config email-password update --enabled
```

Neon Auth then asks [`/api/auth-hook`](app/api/auth-hook/route.ts) before it creates any account. Only addresses verified by Google and guests Waw itself just asked for get through.

### WhatsApp

Pick one of the two.

<details>
<summary><b>Shared gateway</b>: send only, nothing to run</summary>
<br>

Set two Worker secrets:

| Secret | Value |
| --- | --- |
| `WA_RELAY_URL` | The gateway's relay endpoint |
| `WA_RELAY_SECRET` | Its key |

Messages are titled "WAW Reminder", and replies are not read.

</details>

<details>
<summary><b>Your own number</b>: people can write back</summary>
<br>

Use a number that is not your personal one. The engine runs anywhere that stays on, and only one copy may run per number.

```bash
cd wa-engine
CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o waw-engine .
ENGINE_SECRET=... ./waw-engine
```

`ENGINE_SECRET` must match the Worker's. On your own domain, also set `HUB_URL` (default `wss://waw.ai.id/engine`). Scan the QR code it prints, or the one on `/admin`. The device keys are kept in `./data`.

</details>

<br>

<a href="https://waw.ai.id">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/readme/dusk-dark.svg">
    <img src="public/readme/dusk-light.svg" width="100%" alt="What have you been meaning to do? Tell Waw.">
  </picture>
</a>

<p align="center">Made by the developer of <a href="https://duacincin.id">duacincin.id</a>.</p>
