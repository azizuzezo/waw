import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Climb, Mountain } from '@/components/landing/climb/Climb';
import { PoweredBy } from '@/components/landing/PoweredBy';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { TodayPreview } from '@/components/landing/TodayPreview';
import { ToolList } from '@/components/landing/ToolList';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, SITE_URL } from '@/lib/seo';
import { TOOL_CATEGORIES, TOOLS } from '@/lib/tools/registry';

const FAQ = [
  ['Can I talk to it?', 'Yes. Press the round button in Ask Waw and speak in English or an Indian language. Waw does what you ask, answers aloud and listens again, so you can keep your hands free. Tap to interrupt it.'],
  ['Do I need an account?', 'No. Open Waw and you get a guest space with an ordinary week in it. It works like any other, except for WhatsApp, email and invitations, and it is deleted after 7 days. Sign in with Google when you want to keep things.'],
  ['Is it really free?', 'Yes. There is no paid plan and no card to enter. To keep it that way, each person can make 60 AI requests a day. Tasks, notes, reminders and everything else have no limit.'],
  ['Who can see the papers I scan?', 'Only you. A document is visible to teammates after you turn on sharing for that one document. To read it, Waw sends it to Sarvam AI, which provides the text recognition and language models.'],
  ['How do WhatsApp reminders work?', "You enter your number and type in the code Waw sends to it. From then on reminders arrive as WhatsApp messages titled WAW Reminder. They come from the number of DuaCincin, another product by the same developer. To add or change something, open Waw: replies on WhatsApp are not read."],
  ['Can it make mistakes?', 'Yes. It can misread a blurry photo or misjudge a date, so check amounts and deadlines that matter. Every document keeps the original file next to what was read from it.'],
  ['Which languages can I write in?', 'Write in the language you use every day and Waw answers in it. The whole interface can be English, Bahasa Indonesia, or any of the 22 scheduled languages of India, from the globe button or Settings, Language. You can speak to it in English and Indian languages, get papers and answers in all 22 scheduled languages of India, and hear them in ten.'],
];

const VOICE_TOOL = { name: 'Say it in their language', description: 'Record a message and get it in one of eleven Indian languages, still in your voice.' };
const MESSAGE_TOOL = { name: 'Message to tasks', description: 'Paste a chat or an email, or add a screenshot, and get the tasks in it.' };

const TITLE = 'display text-[2.25rem] sm:text-5xl';
const TEXT = 'text-lg leading-relaxed text-muted-foreground';

/**
 * One day on a mountain shaped like the Waw mark: up it from morning to sunset,
 * a night in the workspace, and the range again at first light.
 */
export default function LandingPage() {
  return (
    <div className="on-sky relative flex min-h-dvh flex-col overflow-x-clip">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: SITE_NAME, applicationCategory: 'ProductivityApplication', operatingSystem: 'Web', url: SITE_URL,
        description: 'Say what needs doing and Waw turns it into tasks, reads your paperwork for deadlines, and reminds you on WhatsApp or by email.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
      }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }} />
      <Mountain />
      <main className="flex-1">
        <Climb header={<MarketingHeader />} />

        <div className="landing-night dark relative">
          <div className="on-sky relative z-[2] text-foreground">
            <PoweredBy />

            <section className="mx-auto w-full max-w-[84rem] px-5 pt-28 sm:px-8 sm:pt-40">
              <h2 className="display max-w-[11em] text-[clamp(2.4rem,5.4vw,4.75rem)]">And this is where you use it.</h2>
              <p className={`${TEXT} mt-5 max-w-xl`}>A small copy of the Today page, and it works: type a task, start the clock, press a paper. Nothing you do here is sent or saved.</p>
              <div className="tone-fog mt-10 rounded-[1.75rem] sm:mt-14 sm:rounded-[2.25rem]"><TodayPreview /></div>
            </section>

            <section className="mx-auto w-full max-w-[84rem] px-5 pt-28 sm:px-8 sm:pt-40">
              <h2 className={`${TITLE} max-w-[15em]`}>{TOOLS.length + 2} small tools for the parts where you get stuck</h2>
              <ToolList groups={TOOL_CATEGORIES.map((c) => ({
                id: c.id, name: c.name, hint: c.hint, tone: c.tone,
                tools: [...TOOLS.filter((t) => t.category === c.id).map(({ name, description }) => ({ name, description })), ...(c.id === 'understand' ? [MESSAGE_TOOL] : c.id === 'write' ? [VOICE_TOOL] : [])],
              }))} />
              <p className={`${TEXT} mt-10 max-w-2xl`}>Around them is a normal workspace: a task board, calendar, notes, projects and a team you can invite.</p>
            </section>

            <section className="mx-auto w-full max-w-[84rem] px-5 pt-28 sm:px-8 sm:pt-40">
              <h2 className={`${TITLE} max-w-[15em]`}>A New Year resolution, turned into small steps</h2>
              <p className={`${TEXT} mt-5 max-w-2xl`}>Say what you want to change this year. Waw turns it into a few small habits, a first step you can do today, and a weekly check-in on WhatsApp or by email. Sarvam Prism picks the habit to start with, and Bulbul reads the check-in aloud.</p>
              <Link href="/try" className="mt-8 inline-flex h-13 items-center rounded-full bg-foreground px-6 text-base font-semibold text-background transition-colors hover:bg-foreground/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">Make a resolution</Link>
            </section>

            <section className="mx-auto grid w-full max-w-[84rem] gap-x-14 gap-y-8 px-5 py-28 sm:px-8 sm:py-40 lg:grid-cols-[1fr_1.5fr]">
              <h2 className={TITLE}>Before you start</h2>
              <div className="landing-faq divide-y divide-foreground/20 border-y border-foreground/20">
                {FAQ.map(([q, a]) => (
                  <details key={q} className="group">
                    <summary className="flex min-h-16 list-none items-center justify-between gap-4 rounded-lg py-3 text-xl font-medium tracking-[-0.02em] [&::-webkit-details-marker]:hidden">{q}<Plus aria-hidden className="h-6 w-6 shrink-0 transition-transform group-open:rotate-45" /></summary>
                    <p className="max-w-prose pb-6 text-[17px] leading-relaxed text-muted-foreground">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* The night is over: the whole range, its trail lit, the flag at the tip of the W. */}
      <div data-finale className="landing-dawn relative text-white">
        <section className="relative z-[2] mx-auto min-h-[125svh] w-full max-w-[92rem] px-5 pt-[12svh] sm:px-8">
          <h2 className="display max-w-[9em] text-[clamp(2.8rem,7vw,6.25rem)] leading-[1] tracking-[-0.05em]">What have you been meaning to do?</h2>
          <Link href="/try" className="mt-9 inline-flex h-14 items-center rounded-full bg-white px-7 text-lg font-semibold text-[#10213F] transition-transform active:scale-[0.98] focus-visible:outline-white">Tell Waw</Link>
        </section>
        <div className="landing-foot relative z-[2] bg-[#10213F]"><SiteFooter /></div>
      </div>
    </div>
  );
}
