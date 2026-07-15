import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { regenerateInsight } from '@/lib/dashboard';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { weekStart?: string } | null;
  if (!body?.weekStart || !/^\d{4}-\d{2}-\d{2}$/.test(body.weekStart)) {
    return NextResponse.json({ error: 'weekStart (YYYY-MM-DD) が必要です' }, { status: 400 });
  }
  const result = await regenerateInsight(getDb(), body.weekStart);
  return NextResponse.json(result);
}
