import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Waw: the thing you keep putting off, done today';

// Same drawing as public/logo-wordmark.svg, inlined because Workers have no disk.
const LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 454 156" role="img" aria-label="Waw"><g transform="translate(-4 18)"><path d="M16 34 L46 126 L78 34 L110 126 L140 34" fill="none" stroke="#041F47" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/><circle cx="214" cy="80" r="46" fill="none" stroke="#041F47" stroke-width="24"/><path d="M260 34 L260 126" fill="none" stroke="#041F47" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/><path d="M300 34 L332 126 L366 34 L398 126 L446 -6" fill="none" stroke="#106CD8" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';
const LOGO = `data:image/svg+xml;base64,${btoa(LOGO_SVG)}`;

// Shown when a link to Waw is shared.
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
          The thing you keep putting off, done today.
        </div>
        <div style={{ marginTop: 28, fontSize: 28, color: '#525252', maxWidth: 780, display: 'flex' }}>
          Tasks, paperwork and reminders on WhatsApp. Free.
        </div>
      </div>
    ),
    { ...size },
  );
}
