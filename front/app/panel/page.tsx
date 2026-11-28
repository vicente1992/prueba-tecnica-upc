'use client';

import { SessionGuard } from '@/components/session-guard';
import { SessionSummary } from '@/components/session-summary';

export default function PanelPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <SessionGuard>{(session) => <SessionSummary session={session} />}</SessionGuard>
    </main>
  );
}
