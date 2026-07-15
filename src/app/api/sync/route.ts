import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { getExportDir } from '@/lib/config';
import { runIngest } from '@/lib/ingest';

export async function POST() {
  const result = await runIngest(getDb(), getExportDir());
  return NextResponse.json(result);
}
