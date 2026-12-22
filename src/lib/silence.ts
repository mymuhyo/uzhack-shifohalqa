import { z } from 'zod';
import type { SqlQuery, TransactionSqlAdapter } from './db';

const silenceRow = z.object({ patientId: z.uuid(), silentDays: z.number().int() });

/**
 * Full days since a patient last answered a task, reported a symptom or saved an exercise.
 * Automatic step counts are left out: a phone can sync them while the patient stays silent.
 * The day the plan starts and today are both incomplete, so neither is counted.
 */
export function silentDaysQuery(
  sql: TransactionSqlAdapter,
  scope: { workspaceId: string; doctorId: string | null; patientId?: string | null },
): SqlQuery {
  const patientId = scope.patientId ?? null;
  return sql`
    SELECT plan.patient_id AS "patientId",
           ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Tashkent')::date
             - GREATEST(plan.start_date, (answers.last_at AT TIME ZONE 'Asia/Tashkent')::date) - 1)::int AS "silentDays"
    FROM public.plans AS plan
    CROSS JOIN LATERAL (
      SELECT max(answer.created_at) AS last_at
      FROM (
        SELECT evidence.created_at
        FROM public.plan_items AS item
        JOIN public.task_instances AS task ON task.workspace_id = item.workspace_id AND task.plan_item_id = item.id
        JOIN public.evidence_logs AS evidence
          ON evidence.workspace_id = task.workspace_id AND evidence.task_instance_id = task.id
        WHERE item.workspace_id = plan.workspace_id AND item.plan_id = plan.id
        UNION ALL
        SELECT symptom.created_at
        FROM public.urgent_symptoms AS symptom
        WHERE symptom.workspace_id = plan.workspace_id AND symptom.patient_id = plan.patient_id
        UNION ALL
        SELECT attempt.created_at
        FROM public.exercise_prescriptions AS prescription
        JOIN public.exercise_attempts AS attempt
          ON attempt.workspace_id = prescription.workspace_id AND attempt.prescription_id = prescription.id
        WHERE prescription.workspace_id = plan.workspace_id AND prescription.patient_id = plan.patient_id
      ) AS answer
    ) AS answers
    WHERE plan.workspace_id = ${scope.workspaceId}
      AND plan.doctor_id = ${scope.doctorId}::uuid
      AND (${patientId}::uuid IS NULL OR plan.patient_id = ${patientId}::uuid)
  `;
}

export function parseSilentDays(rows: readonly unknown[]): Map<string, number> {
  return new Map(z.array(silenceRow).parse(rows).map((row) => [row.patientId, Math.max(0, row.silentDays)]));
}
