'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import SlotPlayer from '@/components/slots/SlotPlayer';

function PlayInner() {
  const router = useRouter();
  const params = useSearchParams();
  return <SlotPlayer query={params.toString()} onExit={() => router.push('/slots')} />;
}

export default function SlotPlayPage() {
  return (
    <Suspense fallback={null}>
      <PlayInner />
    </Suspense>
  );
}
