'use client';

import type {
  AdherenceCounts,
  DailyStepReading,
  DailyStepTrendPoint,
  MedicationAdherenceBreakdown,
  StepSource,
} from '@/lib/adherence';
import { stepSourceLabels } from '@/lib/step-source-labels';
import { Badge } from '@/components/ui/badge';
import { PatientStepsForm } from './patient-steps-form';
import styles from './patient-adherence.module.css';
import { useT } from '@/components/language';
import { dateTimeFormat, numberFormat } from '@/lib/format';

const shortStepSource: Record<StepSource, string> = {
  device_sensor: 'Telefon sensori',
  demo_sim: 'Demo simulyatsiya',
  self_report: 'Qo‘lda kiritilgan',
};

const unitDisplay: Record<string, string> = {
  mg: 'mg',
  mcg: 'mkg',
  g: 'g',
  iu: 'IU',
};

export function AdherenceSummary({ counts, period }: { counts: AdherenceCounts; period: 'today' | 'week' }) {
  const t = useT();
  const headingId = `adherence-${period}`;
  const { scheduled, completed, answered } = counts;
  const completion = t(`${completed}/${scheduled} vazifa bajarildi`);

  return (
    <article className={styles.summary}>
      <h3 id={headingId}>{period === 'today' ? t('Bugun') : t('Oxirgi 7 kun')}</h3>
      {scheduled === 0 ? (
        <p>{t('Rejalashtirilgan vazifa yo‘q.')}</p>
      ) : (
        <div className={styles.summaryBody}>
          <div>
            <p className={styles.completion} aria-hidden="true">{t(completion)}</p>
            <p>{t(`${answered}/${scheduled} vazifaga javob berildi`)}</p>
            <p>{t(`${scheduled - answered} ta javobsiz vazifa`)}</p>
          </div>
          <progress
            className={period === 'today' ? styles.visuallyHidden : styles.bar}
            value={completed}
            max={scheduled}
            aria-labelledby={headingId}
            aria-valuetext={t(completion)}
          />
          {period === 'today' && (
            <div
              className={styles.ring}
              style={{ backgroundImage: `conic-gradient(var(--ring-fill) ${completed / scheduled}turn, var(--ring-track) 0)` }}
              aria-hidden="true"
            />
          )}
        </div>
      )}
    </article>
  );
}

export function MedicationBreakdown({ items }: { items?: MedicationAdherenceBreakdown[] }) {
  const t = useT();
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-4 flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-foreground">{t('Har bir dori bo‘yicha 7 kunlik ijro')}</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((med) => (
          <div
            key={`${med.medicationName}-${med.strengthUnit}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-[7.2px] border border-border bg-secondary px-3 py-2 text-sm"
          >
            <span className="font-medium">
              {med.medicationName}
              {med.strength !== null ? ` (${med.strength} ${unitDisplay[med.strengthUnit] ?? med.strengthUnit})` : ''}
            </span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {t(`${med.week.taken}/${med.week.scheduled} ichildi · ${med.week.missed} qoldirildi · ${med.week.unanswered} javobsiz`)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StepTrendList({
  trend,
  goal,
  showDualSources,
}: {
  trend?: DailyStepTrendPoint[];
  goal: number;
  showDualSources: boolean;
}) {
  const t = useT();
  if (!trend || trend.length === 0) return null;
  const maxRef = Math.max(goal, ...trend.map((t) => t.effectiveCount ?? 0), 1000);

  return (
    <div className="mt-4 flex flex-col gap-2" aria-label={t('7 kunlik qadam grafigi')}>
      <h3 className="text-sm font-semibold text-foreground">{t('7 kunlik qadamlar')}</h3>
      <ul className="grid gap-1.5" role="list">
        {trend.map((day) => {
          const count = day.effectiveCount ?? 0;
          const pct = day.effectiveCount !== null ? Math.min(100, Math.max(8, Math.round((count / maxRef) * 100))) : 0;
          const achieved = day.effectiveCount !== null && count >= goal;
          return (
            <li
              key={day.date}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[7.2px] border border-border bg-secondary px-3 py-2 text-xs"
            >
              <time dateTime={day.date} className="tabular-nums font-medium text-muted-foreground">
                {day.date.slice(5)}
              </time>
              {day.effectiveCount !== null && day.effectiveSource ? (
                <>
                  <div className="flex flex-col gap-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-card ring-1 ring-border">
                      <div
                        className={`h-full rounded-full ${achieved ? 'bg-[var(--ok)]' : 'bg-primary'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={day.effectiveSource === 'device_sensor' ? 'ok' : 'outline'} className="text-[11px]">
                        {t(shortStepSource[day.effectiveSource])}
                      </Badge>
                      {showDualSources && day.deviceSensor && day.selfReport && (
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {t(`(Sensor: ${numberFormat.format(day.deviceSensor.count)} · Qo‘lda: ${numberFormat.format(day.selfReport.count)})`)}
                        </span>
                      )}
                    </div>
                  </div>
                  <strong className="tabular-nums text-sm font-medium">
                    {numberFormat.format(count)}
                  </strong>
                </>
              ) : (
                <>
                  <span className="text-muted-foreground">{t('Qadam kiritilmagan')}</span>
                  <span className="text-muted-foreground">—</span>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PatientAdherenceView({
  adherence,
  steps,
  stepGoal,
  medicationAdherence,
  stepTrend,
  isDemo,
}: {
  adherence: { today: AdherenceCounts; week: AdherenceCounts };
  steps: DailyStepReading | null;
  stepGoal: number;
  medicationAdherence?: MedicationAdherenceBreakdown[];
  stepTrend?: DailyStepTrendPoint[];
  isDemo: boolean;
}) {
  const t = useT();
  return (
    <div className="ledger">
      <section>
        <h2>{t('Reja ijrosi')}</h2>
        <p>{t('Toshkent vaqti bo‘yicha muddati kelgan dori va qon bosimi vazifalari.')}</p>
        <div className={styles.summaries}>
          <AdherenceSummary counts={adherence.today} period="today" />
          <AdherenceSummary counts={adherence.week} period="week" />
        </div>
        <MedicationBreakdown items={medicationAdherence} />
      </section>

      <section>
        <h2 id="daily-steps-title">{t('Bugungi qadamlar')}</h2>
        <p>{t(`Shifokor belgilagan kunlik maqsad: ${numberFormat.format(stepGoal)} qadam.`)}</p>
        {steps ? (
          <div className={styles.stepRecord}>
            <p className={styles.completion}>
              {t(`${numberFormat.format(steps.count)} / ${numberFormat.format(stepGoal)} qadam`)}{' '}
              <span className={`status-pill ${steps.count >= stepGoal ? 'status-ok' : 'status-warn'}`}>
                {steps.count >= stepGoal ? t('Maqsad bajarildi') : t('Jarayonda')}
              </span>
            </p>
            <p>
              {t(`${stepSourceLabels[steps.source]} · L${steps.level} · AI rejimi ${steps.aiMode}`)}
            </p>
            <p><time dateTime={steps.updatedAt}>{dateTimeFormat.format(new Date(steps.updatedAt))}</time>{' '}{t('· Toshkent')}</p>
          </div>
        ) : (
          <p>{t('Bugun qadamlar hali kiritilmagan (Android ilovasidan avtomatik sinxronlanadi yoki qo‘lda kiriting).')}</p>
        )}
        <PatientStepsForm defaultSteps={steps?.count} isDemo={isDemo} />
        <StepTrendList trend={stepTrend} goal={stepGoal} showDualSources={false} />
      </section>
    </div>
  );
}
