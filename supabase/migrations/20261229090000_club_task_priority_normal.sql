-- Club task priorities are now normal, medium and high; "low" became "normal",
-- which is also what a new task starts with.

ALTER TABLE public.club_tasks
  DROP CONSTRAINT IF EXISTS club_tasks_priority_check;

UPDATE public.club_tasks SET priority = 'normal' WHERE priority = 'low';

ALTER TABLE public.club_tasks
  ALTER COLUMN priority SET DEFAULT 'normal',
  ADD CONSTRAINT club_tasks_priority_check
    CHECK (priority IN ('high', 'medium', 'normal'));
