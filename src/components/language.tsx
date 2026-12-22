'use client';

import { createContext, useCallback, useContext, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Languages } from 'lucide-react';
import { LANGUAGE_COOKIE, translate, type Language, type Translate } from '@/lib/i18n/translate';

const LanguageContext = createContext<Language>('uz');

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export function useT(): Translate {
  const language = useContext(LanguageContext);
  return useCallback((text) => translate(language, text), [language]);
}

export function LanguageToggle() {
  const language = useContext(LanguageContext);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next: Language = language === 'en' ? 'uz' : 'en';

  return (
    <button
      type="button"
      className="text-scale-toggle no-print"
      lang={next}
      disabled={pending}
      aria-label={next === 'en' ? 'Switch to English' : 'O‘zbekchaga o‘tish'}
      onClick={() => {
        document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        startTransition(() => router.refresh());
      }}
    >
      <Languages className="size-3.5" aria-hidden="true" />
      <span>{next === 'en' ? 'English' : 'O‘zbekcha'}</span>
    </button>
  );
}
