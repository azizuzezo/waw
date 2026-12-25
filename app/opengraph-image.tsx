import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Waw: the thing you keep putting off, done today';

const MARK = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 152"><path d="M18 44 L50 134 L84 44 L116 134 L160 16" fill="none" stroke="#1E63EC" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/></svg>')}`;

// Shown when a link to Waw is shared.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', background: '#1257E0', color: '#FFFFFF' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={MARK} width={880} height={760} alt="" style={{ position: 'absolute', right: -120, top: 40 }} />
        <div style={{ fontSize: 108, fontWeight: 800, lineHeight: 0.98, letterSpacing: '-0.05em', maxWidth: 980, display: 'flex' }}>
          The thing you keep putting off, done today.
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 28, fontSize: 32 }}>
          <div style={{ display: 'flex', background: '#FFD23F', color: '#0E1116', borderRadius: 24, padding: '18px 30px', fontWeight: 700 }}>waw.ai.id</div>
          Tasks, paperwork and reminders on WhatsApp. Free.
        </div>
      </div>
    ),
    { ...size },
  );
}
