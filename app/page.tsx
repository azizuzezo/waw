import Image from 'next/image';
import Link from 'next/link';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, SITE_URL } from '@/lib/seo';
import { TOOL_CATEGORIES, TOOLS } from '@/lib/tools/registry';

const FAQ = [
  ['Is it really free?', 'Yes. There is no paid plan and no card to enter. To keep it that way, each person can make 60 AI requests a day. Tasks, notes, reminders and everything else have no limit.'],
  ['Who can see the papers I scan?', 'Only you. A document is visible to teammates after you turn on sharing for that one document. To read it, Waw sends it to Sarvam AI, which provides the text recognition and language models.'],
  ['How do WhatsApp reminders work?', "You enter your number and type in the code Waw sends to it. From then on reminders arrive as normal WhatsApp messages from Waw's number. You can write back to add tasks, set reminders or ask what is due."],
  ['Can it make mistakes?', 'Yes. It can misread a blurry photo or misjudge a date, so check amounts and deadlines that matter. Every document keeps the original file next to what was read from it.'],
  ['Which languages can I write in?', 'Write in the language you use every day and Waw answers in it. The buttons and menus are in English. Speaking to it works in English and Indian languages.'],
];

const CTA = 'inline-flex h-12 items-center rounded-lg bg-primary px-6 text-base font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

function Shot({ name, alt, width, height, priority, className = '' }: { name: string; alt: string; width: number; height: number; priority?: boolean; className?: string }) {
  const shared = { width, height, className: 'block h-auto w-full' };
  return (
    <div className={`overflow-hidden rounded-xl border ${className}`}>
      <Image src={`/shots/${name}.webp`} alt={alt} {...shared} className={`${shared.className} dark:hidden`} {...(priority ? { priority: true, fetchPriority: 'high' as const } : {})} />
      <Image src={`/shots/${name}-dark.webp`} alt="" aria-hidden {...shared} className="hidden h-auto w-full dark:block" />
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: SITE_NAME, applicationCategory: 'ProductivityApplication', operatingSystem: 'Web', url: SITE_URL,
        description: 'Say what needs doing and Waw turns it into tasks, reads your paperwork for deadlines, and reminds you on WhatsApp or by email.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
      }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }} />
      <MarketingHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
          <h1 className="max-w-4xl text-[clamp(2.25rem,6vw,4.25rem)] font-extrabold leading-[1.06] tracking-[-0.035em]">
            The thing you keep putting off, <span className="marker">done today</span>.
          </h1>
          <div className="mt-7 flex flex-wrap items-end justify-between gap-x-12 gap-y-7">
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              Tell Waw what is on your mind. It writes the task, finds the deadline in the paperwork, gives you a first step that takes five minutes, and reminds you on WhatsApp.
            </p>
            <div><Link href="/login" className={CTA}>Start with Google</Link><p className="mt-2.5 text-sm text-muted-foreground">Free, no card</p></div>
          </div>
          <Shot name="today" alt="The Today page in Waw: a short plan for the day, a box to type into, tasks due today and what is coming up" width={1440} height={860} priority className="mt-12" />
        </section>

        <section className="border-t bg-canvas">
          <div className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-10 px-4 py-20 sm:px-6 lg:grid-cols-[5fr_7fr]">
            <div>
              <h2 className="text-3xl font-bold leading-tight sm:text-4xl">Take a photo of the bill. Forget about it until it is time.</h2>
              <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">
                Bills, leases, IDs, receipts and handwritten notes go in as photos or PDFs. Waw names and files them, pulls out the amount and the dates, and offers a reminder before each one.
              </p>
              <ul className="mt-6 list-disc space-y-2 pl-5 text-[17px] leading-relaxed marker:text-primary">
                <li>Ask a contract a question and get the sentence that answers it</li>
                <li>Receipts add up to what you spent this month</li>
                <li>Printed tables download as a spreadsheet</li>
              </ul>
            </div>
            <Shot name="document" alt="A scanned electricity bill in Waw with its amount, due date, a reminder button and the details read from it" width={1000} height={768} />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="grid gap-x-14 gap-y-8 lg:grid-cols-2">
            <h2 className="text-3xl font-bold leading-tight sm:text-4xl">Text it like you would text a friend.</h2>
            <p className="text-[17px] leading-relaxed text-muted-foreground">
              Add your number and Waw reaches you where you already look. Reply from WhatsApp to add a task, move a reminder or ask what is left. If you prefer email, reminders and the morning plan go there.
            </p>
          </div>
          <figure className="mt-12 grid gap-4 md:grid-cols-2">
            {[
              ['Remind me to pay the electricity bill tomorrow at 9', 'Reminder set for Saturday 26 December at 09:00. The bill is Rp 336.220 and due on the 27th.'],
              ['When does my lease end?', 'On 21 February 2027. If you want to renew, give written notice by 22 January.'],
            ].map(([you, waw]) => (
              <div key={you} className="space-y-3 rounded-xl bg-muted p-5 sm:p-7">
                <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-primary px-4 py-2.5 text-[15px] leading-relaxed text-primary-foreground">{you}</p>
                <p className="w-fit max-w-[85%] rounded-xl rounded-bl-sm bg-background px-4 py-2.5 text-[15px] leading-relaxed">{waw}</p>
              </div>
            ))}
            <figcaption className="text-sm text-muted-foreground md:col-span-2">Example conversations, using the bill and the lease from the screenshots.</figcaption>
          </figure>
        </section>

        <section className="border-t">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 className="max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">{TOOLS.length + 1} small tools for the parts where you get stuck</h2>
            <dl className="mt-10 divide-y border-y">
              {TOOL_CATEGORIES.map((c) => (
                <div key={c.id} className="grid gap-x-10 gap-y-1 py-5 md:grid-cols-[14rem_1fr]">
                  <dt className="text-lg font-bold">{c.name}</dt>
                  <dd className="text-[17px] leading-relaxed text-muted-foreground">{[...TOOLS.filter((t) => t.category === c.id).map((t) => t.name), ...(c.id === 'understand' ? ['Message to tasks'] : [])].join(', ')}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">Around them is a normal workspace: a task board, calendar, notes, projects and a team you can invite.</p>
          </div>
        </section>

        <section className="border-t bg-canvas">
          <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-8 px-4 py-20 sm:px-6 lg:grid-cols-[5fr_7fr]">
            <h2 className="text-3xl font-bold leading-tight">Before you sign in</h2>
            <div className="divide-y border-y">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group py-1">
                  <summary className="flex min-h-12 list-none items-center justify-between gap-4 rounded text-[17px] font-semibold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-xl font-normal text-muted-foreground group-open:rotate-45">+</span></summary>
                  <p className="max-w-prose pb-4 leading-relaxed text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <h2 className="max-w-3xl text-[clamp(1.9rem,4.5vw,3.25rem)] font-extrabold leading-[1.1] tracking-[-0.03em]">What have you been meaning to do?</h2>
          <Link href="/login" className={`${CTA} mt-8`}>Tell Waw</Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
