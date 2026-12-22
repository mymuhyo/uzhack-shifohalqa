import { getActivityDashboard, saveStepCount } from '../../../../../lib/activity-store';
import { defaultDailyStepGoal, mobileStepsInputSchema } from '../../../../../lib/adherence';
import { resolveMobilePatientActor } from '../../../../../lib/auth';
import { mobileJson, readMobileBody } from '../../../../../lib/mobile-demo';
import { loggedFallback, logServerError } from '../../../../../lib/log-error';

export async function POST(request: Request) {
  try {
    const auth = await resolveMobilePatientActor(request);
    if (!auth.ok) return mobileJson({ error: auth.error }, auth.status);
    const body = await readMobileBody(request);
    if (!body.ok) return mobileJson({ error: body.status === 413 ? 'too_large' : 'invalid' }, body.status);
    const parsed = mobileStepsInputSchema.safeParse(body.body);
    if (!parsed.success) return mobileJson({ error: 'invalid' }, 400);
    if (parsed.data.source === 'demo_sim' && auth.actor.isDemo !== true) {
      return mobileJson({ error: 'forbidden' }, 403);
    }

    const status = await saveStepCount(auth.actor, parsed.data);
    if (status === 'not_found') return mobileJson({ error: 'not_found' }, 404);

    const dashboard = await getActivityDashboard(auth.actor).catch(loggedFallback('mobile.steps.getActivityDashboard', null));
    const goal = dashboard?.dailyStepGoal ?? defaultDailyStepGoal;
    return mobileJson({
      status,
      count: parsed.data.count,
      goal,
      achieved: parsed.data.count >= goal,
      source: parsed.data.source,
    });
  } catch (error) {
    logServerError('mobile.steps.POST', error);
    return mobileJson({ error: 'unavailable' }, 503);
  }
}
