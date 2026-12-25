import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { fail } from '@/lib/api/http';
import { getSiteAdmin } from '@/lib/auth/admin';
import { whatsAppStatus } from '@/lib/hub';

export async function GET() {
  if (!(await getSiteAdmin())) return fail('unauthorized', 403);
  const { qr, ...status } = await whatsAppStatus();
  return NextResponse.json({ ...status, qrSvg: qr ? await QRCode.toString(qr, { type: 'svg', margin: 3 }) : null });
}
