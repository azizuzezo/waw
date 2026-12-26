const WORDMARK = 'url(/sarvam-wordmark.svg) left center / contain no-repeat';

const PRODUCTS = [
  ['Cowork', 'Does the legwork: an agent searches the web for one task and brings back papers, costs, steps and links.'],
  ['Dictate', 'Listens when you talk with Waw, and turns rambling speech into a clean request.'],
  ['Voice Agents', 'Takes a real call about your day: Waw knows your list and helps you agree on a first step.'],
  ['Saaras', 'Writes down exactly what you said when you fill in a tool by voice.'],
  ['Token Factory', 'Runs DeepSeek V4.1 Flash, which finds tasks and dates and presses the buttons behind Ask Waw.'],
  ['Sarvam Prism', 'Ranks what cannot wait, sorts your papers, weighs options and looks for signs of a scam.'],
  ['Document AI', 'Reads photos, scans and PDFs, tables included.'],
  ['Sarvam 105B', 'Writes your morning briefing and most of the tools, and answers questions about a document.'],
  ['Mayura', 'With Sarvam Translate, puts any text, paper or answer into all 22 scheduled languages of India.'],
  ['Bulbul', 'Is the voice of Waw: it talks back to you and reads papers aloud, in English and ten Indian languages.'],
  ['Content Studio', 'Turns your voice message into another language and keeps your voice.'],
];

/** Which Sarvam product does what in the app. Keep in step with lib/ai/sarvam.ts. */
export function PoweredBy() {
  return (
    <section aria-labelledby="sarvam" className="mx-auto w-full max-w-[84rem] px-5 pt-28 sm:px-8 sm:pt-40">
      <h2 id="sarvam" className="display text-[clamp(1.75rem,3.4vw,2.75rem)]">Every AI feature in Waw runs on
        <a href="https://www.sarvam.ai" target="_blank" rel="noreferrer" aria-label="Sarvam" className="mt-5 block w-[min(44rem,82%)] bg-foreground transition-colors hover:bg-mark sm:mt-7" style={{ mask: WORDMARK, WebkitMask: WORDMARK, aspectRatio: '505 / 80' }} />
      </h2>
      <dl className="mt-14 border-t border-foreground/20 sm:mt-20">
        {PRODUCTS.map(([name, use]) => (
          <div key={name} className="sarvam-row grid gap-x-10 gap-y-1 border-b border-foreground/20 py-5 sm:grid-cols-[1fr_1.35fr] sm:items-baseline sm:py-6">
            <dt className="display text-[1.9rem] sm:text-[2.6rem]">{name}</dt>
            <dd className="max-w-xl text-lg leading-snug text-muted-foreground">{use}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 max-w-2xl text-muted-foreground">The answers you saw on the way up are real: recorded from these APIs on 26 December 2026, with a sample voice note and a sample bill. The person in the voice note is Bulbul, too.</p>
    </section>
  );
}
