import Image from 'next/image';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Lines } from '@/components/documents/PaperStack';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { JsonLd } from '@/components/seo/JsonLd';
import { WMark } from '@/components/ui/block';
import { SITE_NAME, SITE_URL } from '@/lib/seo';
import { TOOL_CATEGORIES, TOOLS } from '@/lib/tools/registry';

const FAQ = [
  ['Is it really free?', 'Yes. There is no paid plan and no card to enter. To keep it that way, each person can make 60 AI requests a day. Tasks, notes, reminders and everything else have no limit.'],
  ['Who can see the papers I scan?', 'Only you. A document is visible to teammates after you turn on sharing for that one document. To read it, Waw sends it to Sarvam AI, which provides the text recognition and language models.'],
  ['How do WhatsApp reminders work?', "You enter your number and type in the code Waw sends to it. From then on reminders arrive as WhatsApp messages titled WAW Reminder. They come from the number of DuaCincin, another product by the same developer. To add or change something, open Waw: replies on WhatsApp are not read."],
  ['Can it make mistakes?', 'Yes. It can misread a blurry photo or misjudge a date, so check amounts and deadlines that matter. Every document keeps the original file next to what was read from it.'],
  ['Which languages can I write in?', 'Write in the language you use every day and Waw answers in it. The buttons and menus are in English. Speaking to it works in English and Indian languages.'],
];

const CTA = 'inline-flex h-14 items-center whitespace-nowrap rounded-full px-7 text-lg font-semibold transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const TITLE = 'display text-[2.25rem] sm:text-5xl';
const TEXT = 'text-lg leading-relaxed text-muted-foreground';
const GLASS = 'on-sky tone-fog rounded-4xl';
const BARS = [42, 18, 64, 8, 30, 88, 24, 52, 12, 70, 36, 58, 20, 96];

/** One moment of the day: its time on the line, what happens, and how it looks. */
function Moment({ time, title, text, children }: { time: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className="relative grid gap-x-14 gap-y-8 pb-20 pl-8 sm:pb-28 sm:pl-28 lg:grid-cols-[1fr_1.15fr] lg:items-center">
      <span aria-hidden className="absolute bottom-0 left-[7px] top-3 border-l-2 border-dashed border-foreground/30 sm:left-[2.35rem]" />
      <span aria-hidden className="absolute left-0 top-2.5 h-4 w-4 rounded-full bg-foreground sm:hidden" />
      <div className="lg:py-10">
        <time className="mb-4 inline-block rounded-full bg-foreground px-3.5 py-1 text-sm font-semibold tabular-nums text-background sm:absolute sm:left-0 sm:top-1 sm:mb-0 lg:top-11">{time}</time>
        <h2 className={TITLE}>{title}</h2>
        <p className={`${TEXT} mt-4 max-w-lg`}>{text}</p>
      </div>
      {children}
    </li>
  );
}

export default function LandingPage() {
  return (
    <div className="on-sky flex min-h-dvh flex-col overflow-x-clip">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: SITE_NAME, applicationCategory: 'ProductivityApplication', operatingSystem: 'Web', url: SITE_URL,
        description: 'Say what needs doing and Waw turns it into tasks, reads your paperwork for deadlines, and reminds you on WhatsApp or by email.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
      }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }} />
      <MarketingHeader />
      <main className="flex-1">
        <section className="mx-auto w-full max-w-[84rem] px-5 pt-10 sm:px-8 sm:pt-16">
          <div className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-[1.45fr_1fr]">
            <h1 className="display rise text-[clamp(2.9rem,7.2vw,6.5rem)] leading-[1] tracking-[-0.05em]">The thing you keep putting off, done today.</h1>
            <div className="rise pb-2" style={{ '--i': 2 } as React.CSSProperties}>
              <p className="max-w-md text-xl leading-snug">Tell Waw what is on your mind. It writes the task, finds the deadline in the paperwork, picks a first step that takes five minutes, and reminds you on WhatsApp.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3"><Link href="/login" className={`${CTA} bg-foreground text-background`}>Start with Google</Link><span className="font-medium">Free, no card</span></div>
            </div>
          </div>
          <div className="rise tone-fog mt-12 rounded-[1.75rem] p-2 sm:mt-16 sm:rounded-[2.25rem] sm:p-3.5" style={{ '--i': 4 } as React.CSSProperties}>
            <div className="overflow-hidden rounded-[1.35rem] sm:rounded-[1.6rem]">
              <Image src="/shots/today.webp" alt="The Today page in Waw: one task to start with and its first step, the day as a line with an event on it, papers with their next date, and what was spent this month" width={1440} height={900} priority fetchPriority="high" className="block h-auto w-[230%] max-w-none sm:w-full" />
            </div>
          </div>
        </section>

        <section aria-label="A day with Waw" className="mx-auto w-full max-w-[84rem] px-5 pt-24 sm:px-8 sm:pt-32">
          <ol>
            <Moment time="07:00" title="Your day finds you first." text="Waw looks at your tasks, calendar and papers and sends a short plan at the time you pick. Reminders come the same way, on WhatsApp or by email.">
              <div className={`${GLASS} space-y-3 p-5 sm:p-8`}>
                {[['Your day', 'Pay the hosting invoice first, the site goes offline tonight. The dentist is at 14:00.', '07:00'], ['Pay the electricity bill', 'Rp 336.220, due on Sunday', '09:00']].map(([title, body, at]) => (
                  <div key={title} className="max-w-md rounded-3xl rounded-tl-lg bg-card px-5 py-4 text-card-foreground">
                    <p className="text-sm font-semibold text-primary">WAW Reminder</p>
                    <p className="mt-1 text-[17px] font-semibold">{title}</p>
                    <p className="leading-snug">{body}</p>
                    <p className="mt-1 text-right text-xs tabular-nums text-muted-foreground">{at}</p>
                  </div>
                ))}
              </div>
            </Moment>

            <Moment time="09:45" title="Five minutes is enough to start." text="Press start and the screen becomes one small step and a clock. When it runs out you can stop, or keep going now that you have started.">
              <div className="tone-blue relative overflow-hidden rounded-4xl p-6 sm:p-9">
                <WMark className="absolute -bottom-24 -right-20 w-[28rem] max-w-none text-[color:var(--shape)]" />
                <p className="relative text-lg font-semibold">Pay the hosting invoice</p>
                <p aria-hidden className="display relative my-6 text-[clamp(6.5rem,15vw,12.5rem)] leading-[0.9] tracking-[-0.06em] tabular-nums">4:51</p>
                <p className="relative max-w-sm text-xl font-semibold leading-snug">Open the invoice email and copy the payment number</p>
              </div>
            </Moment>

            <Moment time="13:10" title="Photograph the bill, then forget it." text="Bills, leases, IDs and handwritten notes. Waw reads the amount and the dates, and offers a reminder before each one. You can ask a contract a question, too.">
              <div aria-hidden className={`${GLASS} flex justify-center gap-2 overflow-hidden px-4 pb-10 pt-12 sm:gap-4 sm:px-10`}>
                {[['Lease', 'House, Jl. Kenanga', 'Renewal notice', '22 Jan', 'bg-[#FFF8E7] -rotate-[5deg] translate-y-5'], ['Electricity', 'Rp 336.220', 'Payment due', 'Sunday', 'bg-white rotate-3 z-[1]'], ['Passport', 'Dewi', 'Expires', '14 Mar', 'bg-[#EAF7F1] -rotate-2 translate-y-4']].map(([name, about, label, date, look], i) => (
                  <div key={name} className={`flex aspect-[5/8] w-1/3 max-w-48 flex-col rounded-2xl p-3 text-[#10213F] shadow-[0_18px_36px_-16px_rgb(16_33_63/0.4)] sm:rounded-3xl sm:p-4 ${look}`}>
                    <span className="truncate font-semibold sm:text-lg">{name}</span><span className="mb-4 truncate text-xs text-[#445775] sm:text-sm">{about}</span><Lines />
                    <span className={`mt-auto rounded-xl px-2.5 py-2 leading-tight ${i === 1 ? 'bg-[#FFC44D]' : 'bg-[#10213F]/[0.07]'}`}><span className="block truncate text-[11px] sm:text-xs">{label}</span><span className="block truncate font-semibold">{date}</span></span>
                  </div>
                ))}
              </div>
            </Moment>

            <Moment time="18:30" title="Receipts add themselves up." text="Scan them as you go. At the end of the month you know where it went, and it downloads as a spreadsheet.">
              <div className={`${GLASS} p-6 sm:p-9`}>
                <p className="font-semibold">Spent in December</p>
                <p className="display mt-1 text-4xl tabular-nums sm:text-5xl">Rp 1.055.500</p>
                <div aria-hidden className="mt-9 flex h-44 items-end gap-1.5 sm:gap-2.5">{BARS.map((h, i) => <span key={i} className={`flex-1 rounded-full ${i === BARS.length - 1 ? 'bg-[#1673E6]' : i === 5 ? 'bg-[#8FE0C2]' : 'bg-[color:var(--shape)]'}`} style={{ height: `${h}%` }} />)}</div>
              </div>
            </Moment>
          </ol>
        </section>

        <section className="mx-auto w-full max-w-[84rem] px-5 sm:px-8">
          <div className={`${GLASS} p-6 sm:p-10 lg:p-12`}>
            <h2 className={`${TITLE} max-w-[15em]`}>{TOOLS.length + 1} small tools for the parts where you get stuck</h2>
            <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {TOOL_CATEGORIES.map((c) => (
                <div key={c.id} className="border-t border-foreground/20 pt-4">
                  <dt className="text-xl font-semibold tracking-[-0.02em]">{c.name}</dt>
                  <dd className="mt-3 flex flex-wrap gap-1.5">
                    {[...TOOLS.filter((t) => t.category === c.id).map((t) => t.name), ...(c.id === 'understand' ? ['Message to tasks'] : [])].map((name) => <span key={name} className="rounded-full bg-card px-3.5 py-1.5 text-[15px] font-medium text-card-foreground">{name}</span>)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className={`${TEXT} mt-10 max-w-2xl`}>Around them is a normal workspace: a task board, calendar, notes, projects and a team you can invite.</p>
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-[84rem] gap-x-14 gap-y-8 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[1fr_1.5fr]">
          <h2 className={TITLE}>Before you sign in</h2>
          <div className="divide-y divide-foreground/15 border-y border-foreground/15">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-16 list-none items-center justify-between gap-4 rounded-lg py-3 text-xl font-medium tracking-[-0.02em] [&::-webkit-details-marker]:hidden">{q}<Plus aria-hidden className="h-6 w-6 shrink-0 transition-transform group-open:rotate-45" /></summary>
                <p className="max-w-prose pb-6 text-[17px] leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* The page began in the morning. Here the sun goes down. */}
      <div className="landing-dusk text-white">
        <section className="mx-auto w-full max-w-[84rem] px-5 pb-20 pt-[22rem] sm:px-8 sm:pb-28 sm:pt-[28rem]">
          <h2 className="display max-w-[9em] text-[clamp(2.8rem,7.2vw,6.5rem)] leading-[1] tracking-[-0.05em]">What have you been meaning to do?</h2>
          <Link href="/login" className={`${CTA} mt-9 bg-white text-[#10213F]`}>Tell Waw</Link>
        </section>
        <div className="landing-foot"><SiteFooter /></div>
      </div>
    </div>
  );
}
