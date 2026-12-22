'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { LanguageProvider } from '@/components/language';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { Language } from '@/lib/i18n/translate';

export function Providers({ language, children }: { language: Language; children: ReactNode }) {
  return (
    <LanguageProvider language={language}>
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={250} skipDelayDuration={300}>
        {children}
        <Toaster position="bottom-right" />
      </TooltipProvider>
    </MotionConfig>
    </LanguageProvider>
  );
}
