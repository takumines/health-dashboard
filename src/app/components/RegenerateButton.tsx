'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function RegenerateButton({ weekStart }: { weekStart: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function regenerate() {
    setBusy(true);
    try {
      await fetch('/api/insights/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekStart }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={regenerate} disabled={busy}>
      {busy ? '生成中…' : '提案を再生成'}
    </button>
  );
}
