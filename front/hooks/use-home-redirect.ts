import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { readSession } from '@/lib/session';

export function useHomeRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace(readSession() ? '/panel' : '/login');
  }, [router]);
}
