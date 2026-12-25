import Link from 'next/link';
import { BuiltWithSarvam } from '@/components/brand/BuiltWithSarvam';

const LINKS = [['About', '/about'], ['Contact', '/contact'], ['API', '/api-docs'], ['Privacy', '/privacy-policy'], ['Terms', '/terms-of-service']];

export function SiteFooter() {
  return (
    <footer>
      <div className="mx-auto flex max-w-[92rem] flex-col gap-6 px-4 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Made by the developer of <a href="https://duacincin.id" target="_blank" rel="noreferrer" className="font-semibold text-foreground hover:underline">duacincin.id</a>
          </p>
          <BuiltWithSarvam />
        </div>
        <nav aria-label="Footer">
          <ul className="-mx-2 flex flex-wrap">
            {LINKS.map(([label, href]) => (
              <li key={href}><Link href={href} className="inline-flex h-11 items-center rounded-xl px-2 text-[15px] font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3">{label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
