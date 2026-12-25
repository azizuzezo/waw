import Image from 'next/image';
import Link from 'next/link';
import { Fragment } from 'react';
import { Plus } from 'lucide-react';
import { Lines } from '@/components/documents/PaperStack';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { JsonLd } from '@/components/seo/JsonLd';
import { Block, toneClass, WMark } from '@/components/ui/block';
import { SITE_NAME, SITE_URL } from '@/lib/seo';
import { TOOL_CATEGORIES, TOOLS } from '@/lib/tools/registry';

const FAQ = [
  ['Is it really free?', 'Yes. There is no paid plan and no card to enter. To keep it that way, each person can make 60 AI requests a day. Tasks, notes, reminders and everything else have no limit.'],
  ['Who can see the papers I scan?', 'Only you. A document is visible to teammates after you turn on sharing for that one document. To read it, Waw sends it to Sarvam AI, which provides the text recognition and language models.'],
  ['How do WhatsApp reminders work?', "You enter your number and type in the code Waw sends to it. From then on reminders arrive as normal WhatsApp messages from Waw's number. You can write back to add tasks, set reminders or ask what is due."],
  ['Can it make mistakes?', 'Yes. It can misread a blurry photo or misjudge a date, so check amounts and deadlines that matter. Every document keeps the original file next to what was read from it.'],
  ['Which languages can I write in?', 'Write in the language you use every day and Waw answers in it. The buttons and menus are in English. Speaking to it works in English and Indian languages.'],
];

const CTA = 'inline-flex h-16 items-center whitespace-nowrap rounded-2xl bg-primary px-7 text-xl font-bold text-primary-foreground transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const TITLE = 'display text-[2.6rem] sm:text-6xl';
const TEXT = 'text-lg leading-snug sm:text-xl';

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
      <main className="mx-auto w-full max-w-[92rem] flex-1 space-y-3 px-3 sm:space-y-4 sm:px-6">
        <Block tone="blue" order={0} className="pb-0 sm:p-10 sm:pb-0 lg:p-14 lg:pb-0">
          <WMark className="absolute -right-[10%] top-[8%] w-[70%] max-w-none text-[color:var(--shape)]" />
          <div className="relative">
            <h1 className="display max-w-[10em] text-[clamp(3.1rem,9.4vw,9rem)] leading-[0.93] tracking-[-0.055em]">The thing you keep putting off, done today.</h1>
            <div className="mt-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-7 lg:mt-12">
              <p className="max-w-xl text-xl leading-snug sm:text-2xl">Tell Waw what is on your mind. It writes the task, finds the deadline in the paperwork, picks a first step that takes five minutes, and reminds you on WhatsApp.</p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3"><Link href="/login" className={CTA}>Start with Google</Link><span className="font-semibold">Free, no card</span></div>
            </div>
            <div className="mt-12 overflow-hidden rounded-t-2xl bg-white sm:rounded-t-3xl lg:mt-16">
              <Image src="/shots/today.webp" alt="The Today page in Waw: one task to do first with a button that starts five minutes, the rest of the day, a bill due in two days, and what was spent this month" width={1440} height={820} priority fetchPriority="high" className="block h-auto w-[215%] max-w-none sm:w-full" />
            </div>
          </div>
        </Block>

        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-[1.25fr_1fr]">
          <Block tone="sun" className="flex min-h-[25rem] sm:min-h-[30rem] flex-col justify-between gap-8 sm:p-10">
            <p aria-hidden className="display -ml-1 text-[clamp(8rem,21vw,20rem)] leading-[0.8] tracking-[-0.075em] tabular-nums">5:00</p>
            <div><h2 className={TITLE}>Only five minutes.</h2><p className={`${TEXT} mt-4 max-w-xl`}>Press start and the whole screen becomes one small step and a clock. When it runs out you can stop, or keep going now that you have started.</p></div>
          </Block>
          <Block tone="coral" className="flex min-h-[25rem] sm:min-h-[30rem] flex-col justify-between gap-8 sm:p-10">
            <div><h2 className={TITLE}>Take a photo of the bill.</h2><p className={`${TEXT} mt-4`}>Bills, leases, IDs and handwritten notes. Waw reads the amount and the dates, and counts the days for you.</p></div>
            <div aria-hidden className="-mb-16 flex justify-center sm:-mb-24">
              {[['Lease', '22 Jan', 'bg-white -rotate-6 translate-y-8'], ['Electricity', 'In 2 days', 'bg-[#FFD23F] rotate-3 z-[1]'], ['Passport', '14 Mar', 'bg-white -rotate-2 translate-y-10']].map(([name, date, look]) => (
                <div key={name} className={`-ml-2 flex aspect-[5/7] w-1/3 flex-col rounded-2xl p-4 text-[#0E1116] sm:p-5 ${look}`}><span className="truncate text-base font-extrabold tracking-[-0.03em] sm:text-xl">{name}</span><span className="text-sm font-semibold sm:text-base">{date}</span><span className="mt-4"><Lines widths={[92, 66, 82, 48, 74]} /></span></div>
              ))}
            </div>
          </Block>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-[1fr_1.25fr]">
          <Block tone="mint" className="flex min-h-[25rem] sm:min-h-[30rem] flex-col justify-between gap-10 pb-0 sm:p-10 sm:pb-0">
            <div><h2 className={TITLE}>Receipts add themselves up.</h2><p className={`${TEXT} mt-4`}>Scan them as you go. At the end of the month you know where it went, and it downloads as a spreadsheet.</p></div>
            <div aria-hidden className="flex h-48 items-end gap-2 sm:gap-2.5">{[42, 18, 64, 8, 30, 88, 24, 52, 12, 70, 36, 58, 20, 96].map((h, i, all) => <span key={i} className={`flex-1 rounded-t-xl ${i === all.length - 1 ? 'bg-foreground' : 'bg-[color:var(--shape)]'}`} style={{ height: `${h}%` }} />)}</div>
          </Block>
          <Block tone="ink" className="flex min-h-[25rem] sm:min-h-[30rem] flex-col justify-between gap-10 sm:p-10">
            <div><h2 className={TITLE}>Text it like a friend.</h2><p className={`${TEXT} mt-4 max-w-xl text-muted-foreground`}>Add your number and Waw reaches you on WhatsApp. Write back to add a task, move a reminder or ask what is left. Email works too.</p></div>
            <figure className="space-y-3">
              {[
                ['Remind me to pay the electricity bill tomorrow at 9', 'Reminder set for tomorrow at 09:00. The bill is Rp 336.220 and due on Sunday.'],
                ['When does my lease end?', 'On 21 February 2027. To renew, give written notice by 22 January.'],
              ].map(([you, waw]) => (
                <Fragment key={you}>
                  <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-lg bg-[#A6E8CC] px-5 py-3 text-[17px] font-medium leading-snug text-[#0E1116]">{you}</p>
                  <p className="w-fit max-w-[85%] rounded-3xl rounded-bl-lg bg-secondary px-5 py-3 text-[17px] leading-snug">{waw}</p>
                </Fragment>
              ))}
              <figcaption className="pt-1 text-sm text-muted-foreground">Example conversation</figcaption>
            </figure>
          </Block>
        </div>

        <Block tone="fog" className="sm:p-10 lg:p-14">
          <h2 className={`${TITLE} max-w-[14em]`}>{TOOLS.length + 1} small tools for the parts where you get stuck</h2>
          <ul className="mt-10 flex flex-wrap gap-2 sm:gap-2.5">
            {TOOL_CATEGORIES.flatMap((c) => [...TOOLS.filter((t) => t.category === c.id).map((t) => t.name), ...(c.id === 'understand' ? ['Message to tasks'] : [])].map((name) => (
              <li key={name} className={`rounded-2xl px-4 py-2.5 text-lg font-bold tracking-[-0.025em] sm:rounded-3xl sm:px-6 sm:py-3.5 sm:text-2xl ${c.tone === 'fog' ? 'bg-white text-[#0E1116]' : toneClass(c.tone)}`}>{name}</li>
            )))}
          </ul>
          <p className={`${TEXT} mt-10 max-w-2xl text-muted-foreground`}>Around them is a normal workspace: a task board, calendar, notes, projects and a team you can invite.</p>
        </Block>

        <section className="grid gap-x-14 gap-y-8 px-2 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.4fr]">
          <h2 className={TITLE}>Before you sign in</h2>
          <div className="divide-y-2 divide-border border-y-2">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-16 list-none items-center justify-between gap-4 rounded-lg py-3 text-xl font-bold tracking-[-0.025em] [&::-webkit-details-marker]:hidden">{q}<Plus aria-hidden className="h-6 w-6 shrink-0 transition-transform group-open:rotate-45" /></summary>
                <p className="max-w-prose pb-6 text-[17px] leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <Block tone="blue" className="flex min-h-[26rem] flex-col justify-between gap-10 sm:p-10 lg:p-14">
          <WMark className="absolute -bottom-[30%] -right-[6%] w-[60%] text-[color:var(--shape)]" />
          <h2 className="display relative max-w-[9em] text-[clamp(2.8rem,7.5vw,7rem)] leading-[0.95]">What have you been meaning to do?</h2>
          <Link href="/login" className={`${CTA} relative w-fit`}>Tell Waw</Link>
        </Block>
      </main>
      <SiteFooter />
    </div>
  );
}
