'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function RegenerateButton({ weekStart }: { weekStart: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function regenerate() {
    setBusy(true);
    try {
      const res = await fetch('/api/insights/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekStart }),
      });
      const json = (await res.json().catch(() => null)) as { insight?: unknown; error?: string } | null;
      if (!res.ok || json?.error) {
        setError(json?.error ?? '提案の再生成に失敗しました');
        return;
      }
      setError(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={regenerate} disabled={busy}>
        {busy ? '生成中…' : '提案を再生成'}
      </button>
      {error && <span className="error">{error}</span>}
    </>
  );
}
