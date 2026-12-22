'use client';

import { Clock, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { PatientClinicalBriefView } from '@/lib/ai/clinical-brief-schema';
import {
  caregiverAckMessage,
  describeRetakeVitalsFollowup,
  isFollowupSuperseded,
  taskReadings,
} from '@/lib/clinical-triage';
import type {
  BloodPressureTargets,
  ClinicalTask,
  ClinicalView,
  EvidenceView,
  FlagFollowup,
  MissedReason,
  UrgentSymptomType,
} from '@/lib/clinical-types';
import { formatBoxLabel } from '@/lib/dorimos-contract';
import type { TeachBackStatus } from '@/lib/teach-back-store';
import { DorimosCheck } from './dorimos-check';
import { PatientBpForm, PatientRetakeBpForm, type PriorBpReference } from './patient-bp-form';
import {
  PatientMedRetakeFollowupActions,
  PatientSupplyFollowupActions,
} from './patient-followup-actions';
import { PatientMedicationActions } from './patient-medication-actions';
import { PatientTeachBack } from './patient-teach-back';
import { PatientUrgentSymptomForm } from './patient-urgent-symptom-form';
import styles from './patient-clinical.module.css';
import { useT } from '@/components/language';
import { calendarDateFormat, dateTimeFormat } from '@/lib/format';

const tashkentTimeZone = 'Asia/Tashkent';
const localDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: tashkentTimeZone });

const missedReasons: Record<MissedReason, string> = {
  out_of_supply: 'Dori tugadi',
  side_effects: 'Nojo‘ya ta’sir sezdim',
  forgot: 'Unutdim',
  other: 'Boshqa sabab',
};

const symptomLabels: Record<UrgentSymptomType, string> = {
  chest_pain: 'Ko‘krak og‘rig‘i',
  dizziness: 'Bosh aylanishi',
  shortness_of_breath: 'Nafas qisishi',
  severe_headache: 'Kuchli bosh og‘rig‘i',
};

const unitDisplay: Record<string, string> = {
  mg: 'mg',
  mcg: 'mkg',
  g: 'g',
  iu: 'IU',
};

function formatFollowup(
  item: FlagFollowup,
  targets: BloodPressureTargets | null,
): { text: string; tone?: 'ok' | 'warn' | 'urgent' | null; labelUz?: string | null } {
  switch (item.kind) {
    case 'supply_resolved':
      return { text: 'Sizning tasdiqingiz: Dorini oldim va ichdim.', tone: 'ok', labelUz: 'Halqa yopildi' };
    case 'still_need_help':
      return { text: 'Sizning xabaringiz: Hali yordam kerak.', tone: 'warn', labelUz: 'Shifokorga bildirildi' };
    case 'retake_vitals':
      return describeRetakeVitalsFollowup(item, targets);
    case 'retake_medication':
      return { text: `Qayta dori qaydi: ${item.payload.status === 'taken' ? 'Ichdim' : 'Icha olmadim'}` };
  }
}

function PatientRecord({
  evidence,
  targets,
  isDemo,
}: {
  evidence: EvidenceView;
  targets: BloodPressureTargets | null;
  isDemo: boolean;
}) {
  const t = useT();
  const { payload, review, flagId, followups = [] } = evidence;
  const isOutOfSupply = payload.kind === 'medication' && payload.status === 'missed' && payload.reason === 'out_of_supply';
  const supplyResolved = followups.some((item) => item.kind === 'supply_resolved');
  const retakeMedTaken = followups.some((item) => item.kind === 'retake_medication' && item.payload.status === 'taken');

  return (
    <div className={styles.record}>
      <p className={styles.recordTitle}>{payload.kind === 'medication_box' ? t('DoriMos qaydi') : t('Qayd saqlandi')}</p>
      {payload.kind === 'medication' ? (
        <p>{payload.status === 'taken' ? t('Ichdim') : t(`Icha olmadim · ${missedReasons[payload.reason]}`)}</p>
      ) : payload.kind === 'vitals' ? (
        <>
          {payload.systolic !== null && payload.diastolic !== null && <p>{t(`${payload.systolic}/${payload.diastolic} mm sim. ust.`)}</p>}
          {payload.chestPain && <p>{t('Ko‘krak og‘rig‘i bildirildi.')}</p>}
        </>
      ) : payload.result === 'manual' ? (
        <p>{t('Quti tekshirilmagani qo‘lda qayd etildi.')}</p>
      ) : payload.result === 'deferred' ? (
        <p>{t('Quti tekshiruvi keyinroqqa qoldirildi.')}</p>
      ) : (
        <>
          <p>
            {payload.result === 'match'
              ? t('Namuna qutisi rejadagi nom va kuchga mos.')
              : t('Namuna qutisi rejadan farq qiladi. Qayd shifokor navbatiga yuborildi.')}
          </p>
          <p>{t(`Qutidan o‘qildi · ${formatBoxLabel(payload.reading.label)}`)}</p>
          <p>{t(`Rejada · ${formatBoxLabel(payload.expected)}`)}</p>
        </>
      )}
      <dl className={styles.metadata}>
        <dt>{t('Vaqti')}</dt>
        <dd><time dateTime={evidence.createdAt}>{dateTimeFormat.format(new Date(evidence.createdAt))}</time>{' '}{t('· Toshkent')}</dd>
        <dt>{t('Manba')}</dt>
        <dd>
          {evidence.source === 'photo_ocr'
            ? (payload.kind === 'medication_box' && payload.result !== 'manual' && payload.result !== 'deferred' && payload.sampleId === 'camera_photo'
              ? t('Kamera rasmi · AI o‘qidi, bemor tasdiqladi')
              : t('Sintetik quti · AI o‘qidi, bemor tasdiqladi'))
            : evidence.aiMode === 'manual'
              ? t('Qo‘lda kiritildi')
              : t('Bemor qaydi')}
        </dd>
        <dt>{t('AI rejimi')}</dt>
        <dd>{evidence.aiMode}</dd>
        <dt>{t('Dalil darajasi')}</dt>
        <dd>L{evidence.level}</dd>
      </dl>
      {review && (
        <div className={styles.reply}>
          <p className={styles.recordTitle}>
            {review.decision === 'approved' ? t('Shifokor ko‘rib tasdiqladi') : t('Shifokor qayta o‘lchashni so‘radi')}
          </p>
          <p>{t('Shifokor javobi')}</p>
          <p className={styles.replyText}>{review.reply}</p>
          <p><time dateTime={review.reviewedAt}>{dateTimeFormat.format(new Date(review.reviewedAt))}</time>{' '}{t('· Toshkent')}</p>

          {followups.map((item) => {
            const detail = formatFollowup(item, targets);
            const showDetailPill = Boolean(
              detail.tone
                && detail.labelUz
                && (item.kind === 'retake_vitals' || !item.acknowledgedAt)
                && !isFollowupSuperseded(followups, item),
            );
            return (
              <p key={item.id}>
                {t(detail.text)} ({dateTimeFormat.format(new Date(item.createdAt))})
                {showDetailPill && detail.tone && detail.labelUz && (
                  <>
                    {' '}
                    <span className={`status-pill ${detail.tone === 'urgent' ? 'status-urgent' : detail.tone === 'warn' ? 'status-warn' : 'status-ok'}`}>
                      {t(detail.labelUz)}
                    </span>
                  </>
                )}
                {item.acknowledgedAt && (
                  <>
                    {' '}
                    <span className="status-pill status-ok">{t('Shifokor ko‘rdi')}</span>
                  </>
                )}
              </p>
            );
          })}

          {flagId && isOutOfSupply && review.decision === 'approved' && !supplyResolved && (
            <PatientSupplyFollowupActions flagId={flagId} isDemo={isDemo} />
          )}

          {flagId && review.decision === 'retake' && payload.kind === 'vitals' && (
            <PatientRetakeBpForm flagId={flagId} targets={targets} isDemo={isDemo} />
          )}

          {flagId && review.decision === 'retake' && payload.kind === 'medication' && !retakeMedTaken && (
            <PatientMedRetakeFollowupActions flagId={flagId} isDemo={isDemo} />
          )}

          {flagId && review.decision === 'retake' && payload.kind === 'medication_box' && (
            <p className={styles.note}>
              {t('Dori qutisi yorlig‘ini rejadagi dori nomi va dozasi bilan solishtiring hamda shifokor javobiga amal qiling.')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function PatientTask({
  task,
  today,
  boxStrengthKnown,
  targets,
  isDemo,
  priorReadings,
}: {
  task: ClinicalTask;
  today: boolean;
  boxStrengthKnown: boolean;
  targets: NonNullable<ClinicalView['plan']>['targets'] | null;
  isDemo: boolean;
  priorReadings: readonly PriorBpReference[];
}) {
  const t = useT();
  const isBoxDeferred =
    task.boxEvidence?.payload.kind === 'medication_box' && task.boxEvidence.payload.result === 'deferred';
  const taskBoxAvailable = task.strength !== undefined ? task.strength !== null : boxStrengthKnown;
  const strengthText =
    task.type === 'medication' && task.strength !== undefined && task.strength !== null
      ? ` · ${task.strength} ${unitDisplay[task.strengthUnit ?? 'mg'] ?? 'mg'}`
      : '';

  return (
    <li className={styles.task}>
      <div className={styles.taskHeading}>
        <h3>
          {t(task.title)}
          {strengthText}
        </h3>
        <time dateTime={`${task.date}T${task.dueTime}`} className="tabular-nums">
          {!today && `${calendarDateFormat.format(new Date(`${task.date}T00:00:00Z`))}, `}{t(`${task.dueTime} · Toshkent`)}
        </time>
      </div>
      {taskReadings(task).map((entry) => (
        <PatientRecord key={entry.id} evidence={entry} targets={targets} isDemo={isDemo} />
      ))}
      {task.evidence ? (
        today && task.type === 'vitals' && (
          <details>
            <summary>{t('Yana bir o‘lchov kiritish')}</summary>
            <PatientBpForm key={task.evidence.id} taskId={task.id} targets={targets} isDemo={isDemo} priorReadings={priorReadings} />
          </details>
        )
      ) : (
        today && task.status === 'pending' && (
          task.type === 'medication'
            ? <PatientMedicationActions taskId={task.id} taskTitle={task.title} isDemo={isDemo} />
            : <PatientBpForm taskId={task.id} targets={targets} isDemo={isDemo} priorReadings={priorReadings} />
        )
      )}
      {task.boxEvidence ? (
        <>
          <PatientRecord evidence={task.boxEvidence} targets={targets} isDemo={isDemo} />
          {today && isBoxDeferred && (
            <DorimosCheck taskId={task.id} available={taskBoxAvailable} isDemo={isDemo} deferred />
          )}
        </>
      ) : (
        today && task.type === 'medication' && (
          <DorimosCheck taskId={task.id} available={taskBoxAvailable} isDemo={isDemo} />
        )
      )}
    </li>
  );
}

export function PatientClinical({
  view,
  isDemo = true,
  patientBrief = null,
  teachBackStatus = null,
}: {
  view: ClinicalView;
  isDemo?: boolean;
  patientBrief?: PatientClinicalBriefView | null;
  teachBackStatus?: TeachBackStatus | null;
}) {
  const t = useT();
  const today = localDate.format(new Date());
  const todayTasks = view.tasks.filter((task) => task.date === today);
  const pastTasks = view.tasks.filter((task) => task.date < today && !task.lateReview && (task.evidence !== null || task.boxEvidence !== null));
  const lateReplies = view.tasks.filter((task) => task.lateReview);
  const boxStrengthKnown = view.plan?.medicationStrengthMg != null;
  const urgentSymptoms = view.urgentSymptoms ?? [];

  const priorReadings: PriorBpReference[] = view.tasks
    .flatMap((task) => taskReadings(task).reverse())
    .flatMap(({ id, payload, createdAt }) => (
      payload.kind === 'vitals' && payload.systolic !== null
        ? [{ id, label: `${dateTimeFormat.format(new Date(createdAt))} · ${payload.systolic}/${payload.diastolic} mmHg` }]
        : []
    ));

  // Group today's tasks by dueTime (Asia/Tashkent) while preserving task order
  const timeGroups = new Map<string, ClinicalTask[]>();
  for (const task of todayTasks) {
    const existing = timeGroups.get(task.dueTime);
    if (existing) existing.push(task);
    else timeGroups.set(task.dueTime, [task]);
  }
  const hasMultipleTimes = timeGroups.size > 1;

  return (
    <div className="ledger">
      {view.caregiverAck && (
        <p className="notice" role="status">
          {t(caregiverAckMessage(view.caregiverAck, 'patient'))} ({dateTimeFormat.format(new Date(view.caregiverAck.createdAt))}).
        </p>
      )}

      {patientBrief && (
        <section aria-labelledby="patient-weekly-brief-heading" className="!border-[var(--ok)]/35 !bg-[var(--ok-bg)]/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="patient-weekly-brief-heading" className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-[var(--ok)]" aria-hidden="true" />
              <span>{t('Shifokor tasdiqlagan 7 kunlik xulosa')}</span>
            </h2>
            <Badge variant="ok">{t('L4 · Tasdiqlandi')}</Badge>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            <p className="whitespace-pre-wrap text-sm text-foreground">{patientBrief.approvedReplyUz}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t('Tasdiqlangan vaqt:')}{' '}<time dateTime={patientBrief.approvedAt}>{dateTimeFormat.format(new Date(patientBrief.approvedAt))}</time>{' '}{t('· Toshkent')}
            </p>
          </div>
        </section>
      )}

      <section>
        <h2>{t('Bugungi vazifalar')}</h2>
        {todayTasks.length ? (
          hasMultipleTimes ? (
            <div className="mt-3 flex flex-col gap-4">
              {Array.from(timeGroups.entries()).map(([dueTime, tasks]) => (
                <div key={dueTime} className="rounded-[7.2px] border border-border bg-secondary/70 p-3.5">
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium text-primary tabular-nums">
                    <Clock className="size-3.5" aria-hidden="true" />
                    <span>{t(`${dueTime} · Toshkent`)}</span>
                  </div>
                  <ul className={styles.tasks}>
                    {tasks.map((task) => (
                      <PatientTask
                        key={task.id}
                        task={task}
                        today
                        boxStrengthKnown={boxStrengthKnown}
                        targets={view.plan?.targets ?? null}
                        isDemo={isDemo}
                        priorReadings={priorReadings}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <ul className={styles.tasks}>
              {todayTasks.map((task) => (
                <PatientTask
                  key={task.id}
                  task={task}
                  today
                  boxStrengthKnown={boxStrengthKnown}
                  targets={view.plan?.targets ?? null}
                  isDemo={isDemo}
                  priorReadings={priorReadings}
                />
              ))}
            </ul>
          )
        ) : (
          <p>{t('Hozircha vazifa biriktirilmagan.')}</p>
        )}
      </section>

      {view.plan && <PatientTeachBack plan={view.plan} initialStatus={teachBackStatus} />}

      <section id="urgent-report-section" aria-labelledby="urgent-report-heading">
        <h2 id="urgent-report-heading" className="!text-xl !leading-snug">{t('Kutilmagan simptom yoki og‘riq')}</h2>
        <PatientUrgentSymptomForm isDemo={isDemo} />
        {urgentSymptoms.length > 0 && (
          <ul className={styles.tasks}>
            {urgentSymptoms.map((entry) => (
              <li key={entry.id} className={styles.task}>
                <div className={styles.record}>
                  <p className={styles.recordTitle}>
                    {t(symptomLabels[entry.symptom])} · L{entry.level}
                  </p>
                  {entry.note && <p>{entry.note}</p>}
                  <p>{t(`${dateTimeFormat.format(new Date(entry.createdAt))} · Toshkent`)}</p>
                  {entry.review && (
                    <div className={styles.reply}>
                      <p className={styles.recordTitle}>
                        {entry.review.decision === 'approved' ? t('Shifokor ko‘rib chiqdi') : t('Shifokor qayta ko‘rik so‘radi')}
                      </p>
                      <p className={styles.replyText}>{entry.review.reply}</p>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {[
        { title: t('Eski qaydlarga yangi javoblar'), tasks: lateReplies },
        { title: t('Oldingi qaydlar'), tasks: pastTasks },
      ].filter(({ tasks }) => tasks.length > 0).map(({ title, tasks }) => (
        <section key={title} aria-label={t(title)}>
          <h2>{t(title)}</h2>
          <ul className={styles.tasks}>
            {tasks.map((task) => (
              <PatientTask
                key={task.id}
                task={task}
                today={false}
                boxStrengthKnown={boxStrengthKnown}
                targets={view.plan?.targets ?? null}
                isDemo={isDemo}
                priorReadings={priorReadings}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
