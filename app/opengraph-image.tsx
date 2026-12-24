import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Waw — Workspace for Modern Teams';

const LOGO = `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), 'public/logo-wordmark.svg')).toString('base64')}`;
const BLUE = '#106CD8';
const TEAL = '#10B29F';

// Default branded OG image for every page (nested routes can override by
// adding their own opengraph-image.tsx). Ensures link previews on
// WhatsApp/X/LinkedIn/Google always show a proper 1200×630 branded card
// instead of a cropped square logo.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'flex-start',
          padding: '80px',
          background: '#FFFFFF',
          backgroundImage: `radial-gradient(circle at 85% 20%, ${BLUE}1A, transparent 55%), radial-gradient(circle at 10% 90%, ${TEAL}14, transparent 50%)`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} width={233} height={80} alt="Waw" />
        </div>
        <div
          style={{
            marginTop: 40,
            fontSize: 64,
            fontWeight: 900,
            lineHeight: 1.1,
            letterSpacing: '-0.03em',
            color: '#0A0A0A',
            maxWidth: 900,
            display: 'flex',
          }}
        >
          One workspace for your whole team.
        </div>
        <div style={{ marginTop: 28, fontSize: 28, color: '#525252', maxWidth: 780, display: 'flex' }}>
          Projects, tasks, calendar, notes, and video meetings — all in one place.
        </div>
      </div>
    ),
    { ...size },
  );
}
