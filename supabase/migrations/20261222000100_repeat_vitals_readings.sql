-- Keep every blood-pressure reading a patient sends on the same day.
-- The first reading stays `entry_kind = 'task'`. Later ones use 'vitals_repeat', which may occur many times per task.
-- Additive for existing rows. Deploy the application code first: older code infers the old three-column unique index.

ALTER TABLE public.evidence_logs
  DROP CONSTRAINT IF EXISTS evidence_logs_entry_kind_check;

ALTER TABLE public.evidence_logs
  ADD CONSTRAINT evidence_logs_entry_kind_check
  CHECK (entry_kind IN ('task', 'medication_box', 'vitals_repeat'));

DROP INDEX IF EXISTS public.evidence_logs_task_entry_idx;

CREATE UNIQUE INDEX IF NOT EXISTS evidence_logs_single_entry_idx
  ON public.evidence_logs (workspace_id, task_instance_id, entry_kind)
  WHERE entry_kind <> 'vitals_repeat';

CREATE INDEX IF NOT EXISTS evidence_logs_task_created_idx
  ON public.evidence_logs (workspace_id, task_instance_id, created_at);
