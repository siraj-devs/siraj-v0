-- Students may now edit only today's and yesterday's completions, and tracking
-- starts on the class's learning start date. Same checks as before otherwise.
CREATE OR REPLACE FUNCTION public.enforce_task_completion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task public.class_tasks%ROWTYPE;
  v_today date;
  v_learning_starts_at date;
BEGIN
  SELECT * INTO v_task FROM public.class_tasks WHERE id = NEW.task_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'task_completion_not_due';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.enrollments AS enrollment
    WHERE enrollment.member_id = NEW.student_id
      AND enrollment.class_id = v_task.class_id
      AND enrollment.status <> 'dropped'
  ) THEN
    RAISE EXCEPTION 'task_completion_not_enrolled';
  END IF;

  v_today := (timezone('Africa/Casablanca', clock_timestamp()))::date;

  IF NEW.occurrence_date > v_today THEN
    RAISE EXCEPTION 'task_completion_future';
  END IF;

  -- LATE_COMPLETION_DAYS = 1 (src/lib/tasks/recurrence.ts)
  IF NEW.occurrence_date < (v_today - 1) THEN
    RAISE EXCEPTION 'task_completion_grace';
  END IF;

  SELECT learning_starts_at INTO v_learning_starts_at
  FROM public.course_classes
  WHERE id = v_task.class_id;

  IF v_learning_starts_at IS NOT NULL
    AND NEW.occurrence_date < v_learning_starts_at THEN
    RAISE EXCEPTION 'task_completion_before_start';
  END IF;

  IF NOT public.class_task_is_due_on(
    v_task.recurrence,
    v_task.weekdays,
    v_task.due_date,
    v_task.start_date,
    v_task.end_date,
    v_task.is_active,
    NEW.occurrence_date
  ) THEN
    RAISE EXCEPTION 'task_completion_not_due';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_task_completion() FROM PUBLIC, anon;
