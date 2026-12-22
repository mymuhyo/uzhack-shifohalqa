'use client';

import Link from 'next/link';
import { findLatestRealExerciseAttempt } from '@/lib/clinical-triage';
import type { readExerciseAttempts, readExercisePlan } from '@/lib/exercise-store';
import { exerciseCatalog } from '@/lib/pose/diagnostics';
import styles from './patient-clinical.module.css';
import { useT } from '@/components/language';
import { dateTimeFormat } from '@/lib/format';

type ExercisePlan = NonNullable<Awaited<ReturnType<typeof readExercisePlan>>>;
type ExerciseAttempts = Awaited<ReturnType<typeof readExerciseAttempts>>;

export function PatientExerciseCard({
  plan,
  attempts,
}: {
  plan: ExercisePlan;
  attempts: ExerciseAttempts;
}) {
  const t = useT();
  const movement = exerciseCatalog[plan.movement];
  const latest = findLatestRealExerciseAttempt(attempts);
  const latestReview = latest?.review;

  return (
    <div className="ledger">
      <section aria-labelledby="patient-exercise-heading">
        <h2 id="patient-exercise-heading">{t('Reabilitatsiya mashqi')}</h2>
        <div className={styles.record}>
          <p className={styles.recordTitle}>{t(movement.title)}</p>
          <p>
            {t(`Shifokor rejasi · ${plan.targetReps} takror · ${movement.jointLabel.toLowerCase()} burchagi maqsadi ${plan.targetAngle}°.`)}
          </p>
          {latest ? (
            <>
              <p>
                {t(`Oxirgi mashq qaydi: ${latest.reason === 'pain'
                  ? t('Og‘riq bildirildi')
                  : latest.validReps !== null
                    ? t(`${latest.validReps} to‘liq takror`)
                    : t('Saqlandi')} · L${latest.level} ·`)}{' '}
                <time dateTime={latest.createdAt}>{dateTimeFormat.format(new Date(latest.createdAt))}</time>
              </p>
              {latestReview && (
                <div className={styles.reply}>
                  <p className={styles.recordTitle}>
                    {latestReview.decision === 'reviewed'
                      ? t('Shifokor mashq qaydini ko‘rdi')
                      : t('Shifokor mashqni qayta bajarishni so‘radi')}
                  </p>
                  <p className={styles.replyText}>{latestReview.body}</p>
                </div>
              )}
            </>
          ) : (
            <p>{t('Bugun mashq hali bajarilmagan. Jonli kamera (L3) yoki video (L2) orqali bajaring.')}</p>
          )}
          <div className={styles.controls}>
            <Link className="role-button" href="/patient/exercise">
              {t(movement.title)} <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
