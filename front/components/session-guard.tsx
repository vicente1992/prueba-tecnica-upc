'use client';

import type { ReactNode } from 'react';
import { useSessionGuard } from '@/hooks/use-session-guard';
import type { Session } from '@/lib/session';

type SessionGuardProps = {
  children: (session: Session) => ReactNode;
};

export function SessionGuard({ children }: SessionGuardProps) {
  const { state, session } = useSessionGuard();

  if (state !== 'autenticado' || !session) {
    return (
      <p role="status" className="text-sm text-zinc-500">
        {state === 'resolviendo' ? 'Verificando la sesión…' : 'Volviendo al acceso…'}
      </p>
    );
  }

  return <>{children(session)}</>;
}
