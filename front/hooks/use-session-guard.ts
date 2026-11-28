import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { onSessionChange, readSession, type Session } from '@/lib/session';

export type GuardState = 'resolviendo' | 'anonimo' | 'autenticado';

export function useSessionGuard() {
  const router = useRouter();
  const [state, setState] = useState<GuardState>('resolviendo');
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    function resolve(): void {
      const current = readSession();
      setSession(current);
      setState(current ? 'autenticado' : 'anonimo');
      if (!current) {
        const next = window.location.pathname + window.location.search;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      }
    }

    resolve();
    return onSessionChange(resolve);
  }, [router]);

  return { state, session };
}
