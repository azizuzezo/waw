import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { fail, memberOf } from '@/lib/api/http';
import { isTimezone } from '@/lib/notify/settings';
import { isLocale } from '@/lib/i18n/locales';
import { findTool } from '@/lib/tools/registry';
import { runTool } from '@/lib/tools/run';

export const maxDuration = 60;

/** Body: { workspaceId, tool, input: { field: text }, timezone } */
export async function POST(req: Request) {
  const { workspaceId, tool: id, input, timezone, locale } = await req.json().catch(() => ({}));
  const member = await memberOf(workspaceId);
  if (member.error) return member.error;
  const tool = findTool(id);
  if (!tool) return fail('not_found', 404);

  const values: Record<string, string> = {};
  for (const field of tool.fields) {
    const value = typeof input?.[field.id] === 'string' ? input[field.id].trim() : '';
    if (!value && !field.optional) return fail('missing_field', 400);
    if (value.length > 20_000) return fail('text_too_long', 413);
    values[field.id] = value;
  }
  if (!(await takeQuota(member.user.id))) return fail('daily_limit', 429);
  try {
    return NextResponse.json(await runTool(tool, values, {
      userId: member.user.id, workspaceId: member.workspaceId, timezone: isTimezone(timezone) ? timezone : 'Asia/Jakarta',
      locale: isLocale(locale) ? locale : undefined,
    }));
  } catch (error) {
    if (error instanceof Error && error.message === 'need_two_options') return fail('need_two_options', 400);
    console.error('[tools/run]', tool.id, error);
    return fail('tool_failed', 502);
  }
}
