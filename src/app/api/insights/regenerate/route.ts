import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { regenerateInsight } from '@/lib/dashboard';
import { weekStartOf } from '@/lib/metrics';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { weekStart?: string } | null;
  if (!body?.weekStart || !/^\d{4}-\d{2}-\d{2}$/.test(body.weekStart)) {
    return NextResponse.json({ error: 'weekStart (YYYY-MM-DD) が必要です' }, { status: 400 });
  }
  if (weekStartOf(body.weekStart) !== body.weekStart) {
    return NextResponse.json({ error: 'weekStart は週の開始日（月曜日）を指定してください' }, { status: 400 });
  }
  const result = await regenerateInsight(getDb(), body.weekStart);
  return NextResponse.json(result);
}
