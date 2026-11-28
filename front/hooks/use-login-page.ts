import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { readSession } from '@/lib/session';

const DEFAULT_NEXT = '/products';

function resolveNext(candidate: string | null): string {
  if (candidate && candidate.startsWith('/') && !candidate.startsWith('//')) {
    return candidate;
  }
  return DEFAULT_NEXT;
}

export function useLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = resolveNext(searchParams.get('next'));

  useEffect(() => {
    if (readSession()) {
      router.replace(nextPath);
    }
  }, [router, nextPath]);

  const goToNext = useCallback(() => {
    router.replace(nextPath);
  }, [router, nextPath]);

  return { goToNext };
}
