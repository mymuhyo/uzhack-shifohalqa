'use client';

import { useState } from 'react';
import { useT } from '@/components/language';

export function DoctorAndroidPairing() {
  const t = useT();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  async function issue() {
    setBusy(true);
    setCode('');
    setStatus('');
    try {
      const response = await fetch('/api/demo/android/pairing', { method: 'POST' });
      if (!response.ok) throw new Error('Pairing failed');
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object' || !('code' in data)
        || typeof data.code !== 'string' || !/^[a-f0-9]{32}$/.test(data.code)) {
        throw new Error('Invalid code');
      }
      setCode(data.code);
      setStatus(t('Ulash kodi tayyor.'));
    } catch {
      setStatus(t('Kod olinmadi. Qayta urinib ko‘ring.'));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus(t('Kod nusxalandi.'));
    } catch {
      setStatus(t('Kodni belgilab, qo‘lda nusxalang.'));
    }
  }

  return (
    <div className="ledger">
      <section aria-labelledby="android-pairing-heading">
        <h2 id="android-pairing-heading">{t('Android ilovasi')}</h2>
        <p>{t('Shu demo ish joyini bemor telefoniga ulang. Kod 10 daqiqa va bir marta amal qiladi. Yangi kod avvalgi ulanishni tugatadi.')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className="switch-chip" type="button" disabled={busy} onClick={() => void issue()}>
            {t('Android ulash kodini olish')}
          </button>
          {code && (
            <span className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-1.5 font-mono text-xs">
              <code data-testid="android-pair-code">{code}</code>
              <button className="text-action" type="button" onClick={() => void copy()}>{t('Kodni nusxalash')}</button>
            </span>
          )}
        </div>
        <p role="status" className="mt-2 text-xs text-muted-foreground">{t(status)}</p>
      </section>
    </div>
  );
}
