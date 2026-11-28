import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authorizedFetch } from '@/lib/api-client';
import { clearSession, type Session } from '@/lib/session';

const WRITE_NOTICE = 'Las rutas de escritura llegan con HU-02; el permiso lo decidirá el servidor.';

export function useSessionSummary(session: Session) {
  const router = useRouter();
  const [connection, setConnection] = useState('Comprobando la conexión con el API…');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;

    async function probe(): Promise<void> {
      const result = await authorizedFetch('/');
      if (!active) {
        return;
      }
      if (result.ok) {
        setConnection('El API respondió a una petición autenticada.');
        return;
      }
      setConnection(result.error.message);
      if (result.error.code === 'forbidden') {
        setNotice(result.error.message);
      }
      if (result.error.code === 'session-expired') {
        router.replace('/login');
      }
    }

    probe();
    return () => {
      active = false;
    };
  }, [router]);

  function logout(): void {
    clearSession();
    router.replace('/login');
  }

  function requestWriteAction(): void {
    setNotice(WRITE_NOTICE);
  }

  return { connection, notice, canWrite: session.role === 'admin', logout, requestWriteAction };
}
