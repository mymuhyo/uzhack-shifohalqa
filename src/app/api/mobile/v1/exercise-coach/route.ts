import { answerExerciseCoach, exerciseCoachInputSchema } from '@/lib/ai/exercise-coach';
import { resolveMobilePatientActor } from '@/lib/auth';
import { mobileJson, readMobileBody } from '@/lib/mobile-demo';
import { logServerError } from '@/lib/log-error';

export async function POST(request: Request) {
  try {
    const auth = await resolveMobilePatientActor(request);
    if (!auth.ok) return mobileJson({ error: auth.error }, auth.status);
    const raw = await readMobileBody(request);
    if (!raw.ok) return mobileJson({ error: raw.status === 413 ? 'too_large' : 'invalid' }, raw.status === 413 ? 413 : 400);
    const input = exerciseCoachInputSchema.safeParse(raw.body);
    if (!input.success) return mobileJson({ error: 'invalid' }, 400);
    const advice = answerExerciseCoach(input.data);
    return mobileJson(advice);
  } catch (error) {
    logServerError('mobile.exercise-coach.POST', error);
    return mobileJson({ error: 'unavailable' }, 503);
  }
}
