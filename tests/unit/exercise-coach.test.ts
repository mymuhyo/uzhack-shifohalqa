import { expect, it, vi } from 'vitest';
import { answerExerciseCoach, exerciseCoachInputSchema } from '../../src/lib/ai/exercise-coach';

it('answers every coach request from rules without calling a configured AI provider', () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal('fetch', fetch);
  vi.stubEnv('AI_COMPLETION_PROVIDER', 'auto');
  vi.stubEnv('AI_GATEWAY_API_KEY', 'gateway-test-key');
  try {
    expect(answerExerciseCoach({ sample: 'chair_stand' })).toMatchObject({ source: 'deterministic_coach', severity: 'ok' });
    const measured = exerciseCoachInputSchema.parse({
      movement: 'chair_stand', targetAngle: 100, targetReps: 5, validReps: 4, shallowReps: 1, minAngle: 95,
    });
    expect(answerExerciseCoach(measured)).toMatchObject({
      source: 'deterministic_coach', errorCodes: expect.arrayContaining(['below_target_reps']),
    });
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});

it('rejects extra data in a public sample request', () => {
  expect(exerciseCoachInputSchema.safeParse({ sample: 'chair_stand', video: 'private' }).success).toBe(false);
});
