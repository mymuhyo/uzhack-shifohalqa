import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExerciseClient } from '@/components/exercise-client';
import { availableExerciseProviders } from '@/lib/ai/exercise-video';
import { isDemoEnabled } from '@/lib/demo-session';
import { getT } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Mashq tahlili' };

export default async function ExerciseDemo() {
  const t = await getT();
  if (!isDemoEnabled()) notFound();

  return (
    <main className="frame content" id="content" tabIndex={-1}>
      <h1>{t('O‘tirib-turish tahlili')}</h1>
      <p className="lede">{t('MediaPipe yon tomondan tizza va gavda og‘ishini kuzatadi. Tayyor klip bilan boshlang yoki jonli kamerani sinang.')}</p>
      <nav className="exercise-tabs" aria-label={t('Mashq turlari')}>
        <Link className="exercise-tab exercise-tab-active" href="/demo/mashq" aria-current="page">{t('O‘tirib-turish')}</Link>
        <Link className="exercise-tab" href="/demo/mashq/tirsak">{t('Tirsakni bukish demosini ochish')}</Link>
        <Link className="exercise-tab" href="/demo/mashq/tizza">{t('Tizza ko‘tarish')}</Link>
        <Link className="exercise-tab" href="/demo/mashq/yelka">{t('Qo‘l ko‘tarish')}</Link>
        <Link className="exercise-tab" href="/demo/mashq/oyoq">{t('Oyoq tekislash')}</Link>
      </nav>
      <ExerciseClient targetAngle={100} preview analysisProviders={availableExerciseProviders()} />
    </main>
  );
}
