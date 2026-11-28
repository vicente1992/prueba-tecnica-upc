import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearSession, onSessionChange, readSession, type Session } from '@/lib/session';

export function useAppHeader() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    function resolve(): void {
      setSession(readSession());
    }

    resolve();
    return onSessionChange(resolve);
  }, []);

  function logout(): void {
    clearSession();
    router.replace('/login');
  }

  return { session, logout };
}
