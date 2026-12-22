import { Clock, ShieldAlert } from 'lucide-react';
import { CaregiverAckButton } from '@/components/caregiver-ack-button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { readCaregiverSummary } from '@/lib/caregiver-store';
import { loggedFallback } from '@/lib/log-error';
import { getT } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

const ferganaClock = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Tashkent',
});
const kualaLumpurClock = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Kuala_Lumpur',
});

const statusCopy = {
  supply_help: {
    pill: 'Oila yordami kerak',
    variant: 'warn' as const,
    body: 'Bugungi vazifalardan birida dori yoki yordam bo‘yicha xabar yuborildi.',
  },
  doctor_reviewing: {
    pill: 'Shifokor ko‘rib chiqmoqda',
    variant: 'warn' as const,
    body: 'Bugungi qaydlar shifokor tekshiruvida.',
  },
  doctor_replied: {
    pill: 'Shifokor javob berdi',
    variant: 'ok' as const,
    body: 'Shifokor so‘nggi qaydga javob berdi.',
  },
  all_good: {
    pill: 'Hammasi tinch',
    variant: 'ok' as const,
    body: 'Bugungi reja tinch bajarildi.',
  },
  waiting: {
    pill: 'Kuzatuvda',
    variant: 'ok' as const,
    body: 'Kunlik vazifalar bo‘yicha navbat kutilmoqda.',
  },
};

export default async function CaregiverPage({ params }: PageProps<'/caregiver/[token]'>) {
  const t = await getT();
  const { token } = await params;
  const summary = await readCaregiverSummary(token).catch(loggedFallback('caregiver.[token].readCaregiverSummary', null));
  const status = summary ? statusCopy[summary.statusSignal] : null;
  const ackKind = summary?.statusSignal === 'supply_help' ? 'supply_on_the_way' : 'checked_in';

  return (
    <main className="frame content flex flex-col items-center" id="content" tabIndex={-1}>
      <div className="w-full max-w-2xl">
        <h1 className="mb-4">{t('Yaqinim')}</h1>

        {summary && status ? (
          <Card className="border border-border bg-card">
            <CardHeader className="gap-2">
              <Badge variant={status.variant}>{t(status.pill)}</Badge>
              <CardTitle className="text-2xl font-normal">
                <h2 className="text-inherit font-inherit leading-inherit">{t('Bugungi qisqa holat')}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-sm text-[var(--ink-secondary)]">{t(status.body)}</p>
              {summary.counts.scheduled === 0 ? (
                <p className="rounded-[7.2px] border border-border bg-secondary px-3.5 py-2.5 text-sm text-muted-foreground">
                  {t('Bugun muddati kelgan vazifa yo‘q.')}
                </p>
              ) : (
                <>
                  <div className="caregiver-metrics" aria-label={t('Bugungi bajarilish')}>
                    <div className="caregiver-metric">
                      <strong>{summary.counts.scheduled}</strong>
                      <span>{t('Muddati keldi')}</span>
                    </div>
                    <div className="caregiver-metric">
                      <strong>{summary.counts.answered}</strong>
                      <span>{t('Javob berildi')}</span>
                    </div>
                    <div className="caregiver-metric">
                      <strong>{summary.counts.completed}</strong>
                      <span>{t('Bajarildi')}</span>
                    </div>
                  </div>
                  <div className="grid gap-1 rounded-[7.2px] border border-border bg-secondary px-3.5 py-2.5 text-sm text-foreground">
                    <p>{t(`${summary.counts.scheduled} ta vazifaning muddati keldi.`)}</p>
                    <p>{t(`${summary.counts.answered} ta vazifaga javob berildi.`)}</p>
                    <p>{t(`${summary.counts.completed} ta vazifa bajarildi.`)}</p>
                  </div>
                </>
              )}

              {(summary.statusSignal === 'supply_help' ||
                summary.statusSignal === 'doctor_reviewing' ||
                summary.caregiverAck !== null) && (
                <CaregiverAckButton
                  token={token}
                  kind={summary.caregiverAck?.kind ?? ackKind}
                  initialAckAt={summary.caregiverAck?.createdAt ?? null}
                />
              )}

              <Separator />

              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                <Clock className="size-3.5 text-primary" aria-hidden="true" />
                <span>
                  {t('Ochilgan vaqt · Farg‘ona')}{' '}
                  <time dateTime={summary.observedAt}>{ferganaClock.format(new Date(summary.observedAt))}</time>
                  {' '}{t('· Kuala Lumpur')}{' '}
                  <time dateTime={summary.observedAt}>{kualaLumpurClock.format(new Date(summary.observedAt))}</time>
                </span>
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="border border-border bg-card">
            <CardContent className="flex items-center gap-3 pt-5 text-sm text-muted-foreground">
              <ShieldAlert className="size-5 shrink-0 text-[var(--warn)]" aria-hidden="true" />
              <p>{t('Havola faol emas. Bemor bilan bog‘lanib, yangi havola so‘rang.')}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
