import {
  caregiverAckMessage,
  countOpenClinicalAttention,
  describeRetakeVitalsFollowup,
  isFollowupSuperseded,
} from '@/lib/clinical-triage';
import type {
  BloodPressureTargets,
  ClinicalFlag,
  ClinicalView,
  FlagFollowup,
  MissedReason,
  PlanInput,
  UrgentSymptomType,
  UrgentSymptomView,
} from '@/lib/clinical-types';
import { formatBoxLabel } from '@/lib/dorimos-contract';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DoctorFollowupAckForm } from './doctor-followup-ack-form';
import { DoctorPlanForm } from './doctor-plan-form';
import { DoctorQueueFilter } from './doctor-queue-filter';
import { DoctorReviewForm } from './doctor-review-form';
import styles from './doctor-clinical.module.css';
import { getT } from '@/lib/i18n/server';
import { dateTimeFormat } from '@/lib/format';

const tashkentDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Asia/Tashkent' });

const missedReasons: Record<MissedReason, string> = {
  out_of_supply: 'Dori tugadi',
  side_effects: 'Nojo‘ya ta’sir sezildi',
  forgot: 'Esdan chiqdi',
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

async function LocalTime({ value }: { value: string }) {
  const t = await getT();
  return <time dateTime={value}>{t(`${dateTimeFormat.format(new Date(value))} · Toshkent`)}</time>;
}

async function PlanSummary({ plan }: { plan: PlanInput }) {
  const t = await getT();
  const { targets } = plan;
  const medications = plan.medications && plan.medications.length > 0
    ? plan.medications
    : [{
        name: plan.medicationName,
        strength: plan.medicationStrengthMg,
        strengthUnit: plan.medicationStrengthUnit ?? 'mg',
        times: [plan.medicationTime],
      }];

  return (
    <section aria-labelledby="plan-heading">
      <Card className="border border-border bg-card">
        <CardHeader>
          <CardTitle className="text-xl font-medium">
            <h2 id="plan-heading" className="text-inherit font-inherit leading-inherit">
              {t('Biriktirilgan reja')}
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className={styles.metadata}>
            {medications.map((med, index) => (
              <div key={`${med.name}-${index}`}>
                <dt>{medications.length > 1 ? t(`${index + 1}-dori`) : t('Dori')}</dt>
                <dd>
                  {med.name} · {med.times.join(', ')}
                  {med.strength !== null ? ` (${med.strength} ${unitDisplay[med.strengthUnit] ?? med.strengthUnit})` : ''}
                </dd>
              </div>
            ))}
            {medications.length === 1 && (
              <div>
                <dt>{t('Quti kuchi')}</dt>
                <dd>
                  {plan.medicationStrengthMg === null
                    ? t('Ko‘rsatilmagan')
                    : `${plan.medicationStrengthMg} ${unitDisplay[plan.medicationStrengthUnit ?? 'mg'] ?? 'mg'}`}
                </dd>
              </div>
            )}
            <div><dt>{t('Bosim o‘lchash vaqti')}</dt><dd>{t(`${plan.vitalsTime} · Toshkent`)}</dd></div>
            <div><dt>{t('Kuzatuv chegarasi')}</dt><dd>{t(`${targets.warnSystolic}/${targets.warnDiastolic} mmHg`)}</dd></div>
            <div><dt>{t('Yuqori chegara')}</dt><dd>{t(`${targets.maxSystolic}/${targets.maxDiastolic} mmHg`)}</dd></div>
            {targets.minSystolic !== undefined && targets.minDiastolic !== undefined && (
              <div><dt>{t('Past chegara')}</dt><dd>{t(`${targets.minSystolic}/${targets.minDiastolic} mmHg`)}</dd></div>
            )}
            <div><dt>{t('Kunlik qadam maqsadi')}</dt><dd>{t(`${plan.dailyStepGoal ?? 3000} qadam`)}</dd></div>
            <div><dt>{t('«Dori tugadi» bo‘yicha navbat')}</dt><dd>{plan.supplyFollowUp ? t('Yoqilgan') : t('O‘chirilgan')}</dd></div>
          </dl>
        </CardContent>
      </Card>
    </section>
  );
}

function flagTitle({ ruleKey, evidence: { payload } }: ClinicalFlag) {
  if (ruleKey === 'medication_box_mismatch') return 'Dori qutisi rejaga mos kelmadi';
  if (ruleKey === 'chest_pain') return 'Ko‘krak og‘rig‘i bildirildi';
  if (ruleKey === 'bp_low') return 'Qon bosimi past chegaradan tushdi';
  if (ruleKey === 'medication_side_effects') return 'Nojo‘ya ta’sir sababli dori ichilmadi';
  if (ruleKey === 'medication_missed_consecutive_days') return 'Ikki reja kunida dori qoldirildi';
  if (payload.kind === 'medication') return payload.status === 'missed' ? missedReasons[payload.reason] : 'Dori qaydi';
  return 'Bosim reja chegarasiga yetdi';
}

async function FlagDetails({ flag }: { flag: ClinicalFlag }) {
  const t = await getT();
  const { evidence } = flag;
  const box = evidence.payload.kind === 'medication_box' && evidence.payload.result !== 'manual' && evidence.payload.result !== 'deferred'
    ? evidence.payload
    : null;
  return (
    <dl className={styles.metadata}>
      <div>
        <dt>{t('AI rejimi')}</dt>
        <dd>
          {evidence.aiMode === 'live'
            ? t('Jonli tahlil (live)')
            : evidence.aiMode === 'manual'
              ? t('Qo‘lda (manual)')
              : t('AI ishlatilmagan (none)')}
        </dd>
      </div>
      {box && (
        <>
          <div><dt>{t('Ajratish modeli')}</dt><dd>{box.reading.model}</dd></div>
          <div><dt>{t('Sifat modeli')}</dt><dd>{box.reading.decisionModel} · {Math.round(box.reading.confidence * 100)}%</dd></div>
        </>
      )}
      <div><dt>{t('Dalil ID')}</dt><dd><code>{evidence.id}</code></dd></div>
      <div><dt>{t('Bayroq ID')}</dt><dd><code>{flag.id}</code></dd></div>
    </dl>
  );
}

function formatFollowup(
  followup: FlagFollowup,
  targets: BloodPressureTargets | null,
): { text: string; tone?: 'ok' | 'warn' | 'urgent' | null; labelUz?: string | null } {
  switch (followup.kind) {
    case 'supply_resolved':
      return { text: 'Bemor xabari: Dorini oldim va ichdim (halqa yopildi)', tone: 'ok', labelUz: 'Halqa yopildi' };
    case 'still_need_help':
      return { text: 'Bemor xabari: Hali yordam kerak', tone: 'warn', labelUz: 'Qayta nazorat' };
    case 'retake_vitals':
      return describeRetakeVitalsFollowup(followup, targets, 'mmHg');
    case 'retake_medication':
      return {
        text: `Qayta dori qaydi: ${followup.payload.status === 'taken' ? 'Ichdim' : 'Icha olmadim'}`,
        tone: followup.payload.status === 'taken' ? 'ok' : 'warn',
        labelUz: followup.payload.status === 'taken' ? 'Tasdiqlandi' : 'Qayta nazorat',
      };
  }
}

async function QueueEntry({
  flag,
  targets,
  isDemo,
  patientId,
}: {
  flag: ClinicalFlag;
  targets: BloodPressureTargets | null;
  isDemo: boolean;
  patientId: string | null;
}) {
  const t = await getT();
  const { evidence: { createdAt, level, payload, review, followups }, color, metric, ruleKey, threshold } = flag;
  const titleId = `flag-title-${flag.id}`;
  const headingId = `review-${flag.id}`;

  const severityClass = review
    ? styles.reviewedItem
    : color === 'red'
      ? styles.urgentItem
      : styles.warnItem;

  return (
    <li id={`record-${flag.id}`} className={`${styles.queueItem} ${severityClass}`}>
      <article aria-labelledby={titleId}>
        <p className={styles.queueMeta}>
          {review ? (
            <Badge variant="ok">{review.decision === 'approved' ? t('Tasdiqlandi') : t('Qayta o‘lchash so‘raldi')}</Badge>
          ) : (
            <span className={color === 'red' ? styles.urgent : styles.followup}>
              <span className={styles.marker} aria-hidden="true" />
              {color === 'red' ? t('Tez ko‘rib chiqish') : t('Tekshirish')}
            </span>
          )}
          <LocalTime value={createdAt} />
        </p>
        <h3 id={titleId}>{t(flagTitle(flag))}</h3>
        {payload.kind === 'vitals' && payload.systolic !== null && payload.diastolic !== null && (
          <p className={styles.reading}>{t(`${payload.systolic}/${payload.diastolic} mmHg`)}</p>
        )}
        {payload.kind === 'medication' && payload.status === 'missed' && ruleKey === 'medication_missed_consecutive_days' && (
          <p>{t(missedReasons[payload.reason])}</p>
        )}
        {payload.kind === 'medication_box' && payload.result !== 'manual' && payload.result !== 'deferred' && (
          <>
            <p>{t(`Qutidan o‘qildi · ${formatBoxLabel(payload.reading.label)}`)}</p>
            <p>{t(`Rejada · ${formatBoxLabel(payload.expected)}`)}</p>
          </>
        )}
        <p className={styles.evidenceLine}>
          {payload.kind === 'medication_box'
            ? (payload.result !== 'manual' && payload.result !== 'deferred' && payload.sampleId === 'camera_photo'
              ? t('Kamera rasmi · bemor tasdiqlagan OCR')
              : t('Sintetik quti · bemor tasdiqlagan OCR'))
            : t('Bemor kiritgan qayd')} · L{level}
        </p>
        {threshold !== undefined && metric && (
          <p className={styles.evidenceLine}>
            {t(`Rejadagi ${metric === 'systolic' ? 'sistolik' : 'diastolik'} chegara · ${threshold} mmHg`)}
          </p>
        )}
        {followups && followups.length > 0 && (
          <div className={styles.reviewed}>
            <h4>{t('Bemordan keyingi holat')}</h4>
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
                  {t(detail.text)} · <LocalTime value={item.createdAt} />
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
          </div>
        )}
        <details>
          <summary id={headingId} className={styles.disclosure}>
            {review ? t('Qayd tafsilotlari') : t('Ko‘rib chiqish')}
          </summary>
          <FlagDetails flag={flag} />
          {review ? (
            <div className={styles.reviewed}>
              <h4>{t('Bemorga yuborilgan javob')}</h4>
              <p>{review.reply}</p>
              <LocalTime value={review.reviewedAt} />
            </div>
          ) : (
            <DoctorReviewForm
              action="/api/demo/review"
              idFieldName="flagId"
              idFieldValue={flag.id}
              ruleKey={ruleKey}
              headingId={headingId}
              titleId={titleId}
              isDemo={isDemo}
              patientId={patientId}
            />
          )}
        </details>
      </article>
    </li>
  );
}

async function UrgentSymptomEntry({
  entry,
  isDemo,
  patientId,
}: {
  entry: UrgentSymptomView;
  isDemo: boolean;
  patientId: string | null;
}) {
  const t = await getT();
  const titleId = `symptom-title-${entry.id}`;
  const headingId = `symptom-review-${entry.id}`;
  const severityClass = entry.review ? styles.reviewedItem : styles.urgentItem;

  return (
    <li id={`record-${entry.id}`} className={`${styles.queueItem} ${severityClass}`}>
      <article aria-labelledby={titleId}>
        <p className={styles.queueMeta}>
          {entry.review ? (
            <Badge variant="ok">{entry.review.decision === 'approved' ? t('Tasdiqlandi') : t('Qayta ko‘rik so‘raldi')}</Badge>
          ) : (
            <span className={styles.urgent}>
              <span className={styles.marker} aria-hidden="true" />
              {t('Shoshilinch simptom')}
            </span>
          )}
          <LocalTime value={entry.createdAt} />
        </p>
        <h3 id={titleId}>{t(symptomLabels[entry.symptom])} · L{entry.level}</h3>
        {entry.note && <p>{entry.note}</p>}
        <details>
          <summary id={headingId} className={styles.disclosure}>
            {entry.review ? t('Qayd tafsilotlari') : t('Ko‘rib chiqish')}
          </summary>
          {entry.review ? (
            <div className={styles.reviewed}>
              <h4>{t('Bemorga yuborilgan javob')}</h4>
              <p>{entry.review.reply}</p>
              <LocalTime value={entry.review.reviewedAt} />
            </div>
          ) : (
            <DoctorReviewForm
              action="/api/demo/symptom-review"
              idFieldName="symptomId"
              idFieldValue={entry.id}
              ruleKey={entry.symptom === 'chest_pain' ? 'chest_pain' : 'urgent_symptom'}
              headingId={headingId}
              titleId={titleId}
              isDemo={isDemo}
              patientId={patientId}
            />
          )}
        </details>
      </article>
    </li>
  );
}

export async function DoctorClinical({
  view,
  patientName,
  isDemo = true,
  patientId = null,
}: {
  view: ClinicalView;
  patientName: string;
  isDemo?: boolean;
  patientId?: string | null;
}) {
  const t = await getT();
  const openFlags = view.flags.filter(({ evidence }) => evidence.review === null);
  const reviewedFlags = view.flags.filter(({ evidence }) => evidence.review !== null);
  const urgentSymptoms = view.urgentSymptoms ?? [];
  const openSymptoms = urgentSymptoms.filter(({ review }) => review === null);
  const reviewedSymptoms = urgentSymptoms.filter(({ review }) => review !== null);
  const { followupEscalations, silentDays } = countOpenClinicalAttention({ view });
  const today = tashkentDate.format(new Date());
  const waitingForEvidence = view.plan && !view.tasks.some(({ date, evidence }) => date === today && evidence !== null);

  return (
    <div className={`${styles.dashboard} ${view.plan ? styles.assigned : ''}`}>
      {!view.plan && <DoctorPlanForm patientName={patientName} patientId={patientId} isDemo={isDemo} />}
      <div>
        {view.caregiverAck && (
          <p className="notice" role="status">
            {t(caregiverAckMessage(view.caregiverAck, 'doctor'))} (<LocalTime value={view.caregiverAck.createdAt} />).
          </p>
        )}
        {silentDays !== null && (
          <section className={styles.panel} aria-labelledby="silent-patient-heading">
            <h2 id="silent-patient-heading">{t(`Bemor ${silentDays} kundan beri javob bermayapti`)}</h2>
            <p className={styles.hint}>
              {t('Shu kunlarda dori, bosim, mashq yoki simptom bo‘yicha qayd kelmadi. Bemor yoki yaqini bilan bog‘laning. Ogohlantirish bemor birinchi qaydni yuborganda yopiladi.')}
            </p>
          </section>
        )}
        {followupEscalations.length > 0 && (
          <section className={styles.panel} aria-labelledby="followup-alerts-heading">
            <h2 id="followup-alerts-heading">{t(`Qayta aloqa va nazorat (${followupEscalations.length})`)}</h2>
            <p className={styles.hint}>{t('Ko‘rib chiqilgan qayddan keyin bemor yuborgan qayta xabar yoki yuqori qayta o‘lchov.')}</p>
            <ul role="list" className={styles.queue}>
              {followupEscalations.map((item) => {
                const titleId = `followup-title-${item.followupId}`;
                const noteId = `followup-note-${item.followupId}`;
                return (
                  <li
                    key={item.followupId}
                    className={`${styles.queueItem} ${item.severity === 'red' ? styles.urgentItem : styles.warnItem}`}
                  >
                    <article aria-labelledby={titleId}>
                      <p className={styles.queueMeta}>
                        <span className={item.severity === 'red' ? styles.urgent : styles.followup}>
                          <span className={styles.marker} aria-hidden="true" />
                          {item.severity === 'red' ? t('Tez ko‘rib chiqish') : t('Qayta nazorat')}
                        </span>
                        <LocalTime value={item.createdAt} />
                      </p>
                      <h3 id={titleId}>{t(item.titleUz)}</h3>
                      <p>{t(item.summaryUz)}</p>
                      <DoctorFollowupAckForm
                        followupId={item.followupId}
                        noteId={noteId}
                        titleId={titleId}
                        isDemo={isDemo}
                        patientId={patientId}
                      />
                      <p className="no-print">
                        <a className="text-action" href={`#flag-title-${item.flagId}`}>{t('Asosiy qaydga o‘tish ↓')}</a>
                      </p>
                    </article>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {openSymptoms.length > 0 && (
          <section className={styles.panel} aria-labelledby="urgent-symptoms-heading">
            <h2 id="urgent-symptoms-heading">{t(`Shoshilinch simptomlar (${openSymptoms.length})`)}</h2>
            <ul role="list" className={styles.queue}>
              {openSymptoms.map((entry) => (
                <UrgentSymptomEntry key={entry.id} entry={entry} isDemo={isDemo} patientId={patientId} />
              ))}
            </ul>
          </section>
        )}
        <section className={styles.panel} aria-labelledby="queue-heading">
          <h2 id="queue-heading">{t('Bemorlar navbati')}</h2>
          <p className={styles.hint}>{t(`${patientName} · Dori va bosim bo‘yicha ochiq qaydlar (${openFlags.length})`)}</p>
          {openFlags.length > 0 ? (
            <DoctorQueueFilter
              listClassName={styles.queue}
              items={openFlags.map((flag) => ({
                id: flag.id,
                color: flag.color,
                node: (
                  <QueueEntry
                    key={flag.id}
                    flag={flag}
                    targets={view.plan?.targets ?? null}
                    isDemo={isDemo}
                    patientId={patientId}
                  />
                ),
              }))}
            />
          ) : (
            <p className={styles.empty}>
              {waitingForEvidence ? t('Bemordan ma’lumot kelmagan.') : t('Ko‘rib chiqiladigan ochiq qayd yo‘q.')}
            </p>
          )}
        </section>
        {(reviewedFlags.length > 0 || reviewedSymptoms.length > 0) && (
          <section className={styles.panel} aria-labelledby="reviewed-heading">
            <h2 id="reviewed-heading">{t('Ko‘rib chiqilgan qaydlar')}</h2>
            <ul role="list" className={styles.queue}>
              {reviewedFlags.map((flag) => (
                <QueueEntry
                  key={flag.id}
                  flag={flag}
                  targets={view.plan?.targets ?? null}
                  isDemo={isDemo}
                  patientId={patientId}
                />
              ))}
              {reviewedSymptoms.map((entry) => (
                <UrgentSymptomEntry key={entry.id} entry={entry} isDemo={isDemo} patientId={patientId} />
              ))}
            </ul>
          </section>
        )}
      </div>
      {view.plan && <PlanSummary plan={view.plan} />}
    </div>
  );
}
