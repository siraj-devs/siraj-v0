-- Class tasks (مهام الدفعة). Phase 1: one checkbox task, shared by the class.
--
-- The app's cohort is public.course_classes (BIGINT), lessons are
-- public.course_contents (BIGINT), and a student is public.members (BIGINT)
-- reached through public.enrollments. Those ids are not UUIDs and login is a
-- cookie session, not Supabase Auth, so student_id references members rather
-- than auth.users.
--
-- Weekday numbers match src/lib/tasks/recurrence.ts WEEKDAYS:
--   0 = Saturday, 1 = Sunday, 2 = Monday, 3 = Tuesday,
--   4 = Wednesday, 5 = Thursday, 6 = Friday.
-- class_task_weekday() is the SQL form of weekdayIndex().
-- LATE_COMPLETION_DAYS = 2 in enforce_task_completion() and in that module.
--
-- Apply on a running local stack:
--   bunx supabase migration up --local
-- or reset: bunx supabase db reset
-- Remote: bun run db:deploy

CREATE OR REPLACE FUNCTION public.class_task_weekday(d date)
RETURNS smallint
LANGUAGE sql
IMMUTABLE
AS $$
  -- PostgreSQL DOW is 0 = Sunday … 6 = Saturday.
  -- Ours is 0 = Saturday … 6 = Friday: (dow + 1) % 7.
  SELECT (((EXTRACT(DOW FROM d))::int + 1) % 7)::smallint;
$$;

CREATE OR REPLACE FUNCTION public.class_task_weekdays_ok(days smallint[])
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  sorted smallint[];
BEGIN
  IF days IS NULL OR cardinality(days) < 1 THEN
    RETURN false;
  END IF;
  IF EXISTS (
    SELECT 1
    FROM unnest(days) AS unpacked(day)
    WHERE unpacked.day IS NULL OR unpacked.day < 0 OR unpacked.day > 6
  ) THEN
    RETURN false;
  END IF;
  SELECT array_agg(unique_days.day ORDER BY unique_days.day)::smallint[]
  INTO sorted
  FROM (
    SELECT DISTINCT unpacked.day
    FROM unnest(days) AS unpacked(day)
  ) AS unique_days;
  RETURN days = sorted;
END;
$$;

CREATE OR REPLACE FUNCTION public.class_task_is_due_on(
  p_recurrence text,
  p_weekdays smallint[],
  p_due_date date,
  p_start_date date,
  p_end_date date,
  p_is_active boolean,
  p_date date
) RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_is_active IS NOT TRUE OR p_date IS NULL THEN
    RETURN false;
  END IF;

  IF p_recurrence = 'once' THEN
    RETURN p_due_date IS NOT NULL AND p_due_date = p_date;
  END IF;

  IF p_recurrence <> 'weekly'
    OR p_start_date IS NULL
    OR p_weekdays IS NULL
  THEN
    RETURN false;
  END IF;

  IF p_date < p_start_date THEN
    RETURN false;
  END IF;

  IF p_end_date IS NOT NULL AND p_date > p_end_date THEN
    RETURN false;
  END IF;

  RETURN public.class_task_weekday(p_date) = ANY (p_weekdays);
END;
$$;

CREATE TABLE IF NOT EXISTS public.class_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id BIGINT NOT NULL REFERENCES public.course_classes (id) ON DELETE CASCADE,
  lesson_id BIGINT REFERENCES public.course_contents (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  recurrence TEXT NOT NULL,
  weekdays SMALLINT[],
  due_date DATE,
  start_date DATE,
  end_date DATE,
  due_time TIME,
  is_active BOOLEAN NOT NULL DEFAULT true,
  position INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT class_tasks_title_not_empty CHECK (length(btrim(title)) > 0),
  CONSTRAINT class_tasks_recurrence_check CHECK (recurrence IN ('once', 'weekly')),
  CONSTRAINT class_tasks_recurrence_rules CHECK (
    (
      recurrence = 'once'
      AND due_date IS NOT NULL
      AND start_date IS NULL
      AND end_date IS NULL
      AND weekdays IS NULL
    )
    OR
    (
      recurrence = 'weekly'
      AND due_date IS NULL
      AND start_date IS NOT NULL
      AND (end_date IS NULL OR end_date >= start_date)
      AND public.class_task_weekdays_ok(weekdays)
    )
  )
);

CREATE INDEX IF NOT EXISTS class_tasks_class_idx
  ON public.class_tasks (class_id, position, id);

-- student_id is public.members.id (the app's student), not auth.users.
CREATE TABLE IF NOT EXISTS public.task_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.class_tasks (id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES public.members (id) ON DELETE CASCADE,
  occurrence_date DATE NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT task_completions_unique UNIQUE (task_id, student_id, occurrence_date)
);

CREATE INDEX IF NOT EXISTS task_completions_student_date_idx
  ON public.task_completions (student_id, occurrence_date);

CREATE INDEX IF NOT EXISTS task_completions_task_idx
  ON public.task_completions (task_id);

COMMENT ON COLUMN public.task_completions.student_id IS
  'public.members.id. Siraj identifies students by members, not auth.users.';

-- Reject a lesson that belongs to another class. Touch updated_at on update.
CREATE OR REPLACE FUNCTION public.class_tasks_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.lesson_id IS NOT NULL THEN
    PERFORM 1
    FROM public.course_contents AS content
    WHERE content.id = NEW.lesson_id
      AND content.class_id = NEW.class_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'class_task_lesson_class_mismatch';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at = now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS class_tasks_before_write ON public.class_tasks;
CREATE TRIGGER class_tasks_before_write
  BEFORE INSERT OR UPDATE ON public.class_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.class_tasks_before_write();

-- Date rules for a completion. Runs for the service role as well as RLS inserts.
-- (a) the task is due that day, (b) the day is not in the future,
-- (c) the day is inside the grace window, (d) start/end or due_date via (a).
CREATE OR REPLACE FUNCTION public.enforce_task_completion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task public.class_tasks%ROWTYPE;
  v_today date;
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

  -- LATE_COMPLETION_DAYS = 2 (src/lib/tasks/recurrence.ts)
  IF NEW.occurrence_date < (v_today - 2) THEN
    RAISE EXCEPTION 'task_completion_grace';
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

DROP TRIGGER IF EXISTS task_completions_enforce ON public.task_completions;
CREATE TRIGGER task_completions_enforce
  BEFORE INSERT OR UPDATE ON public.task_completions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_task_completion();

ALTER TABLE public.class_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_completions ENABLE ROW LEVEL SECURITY;

-- Cookie sessions are not Supabase Auth, so auth.uid() is null for normal
-- requests and these policies deny anon/authenticated access. The Next.js
-- server actions (service role) are the path that checks the session member.
-- They still cannot skip the completion trigger above.
CREATE OR REPLACE FUNCTION public.current_member_id()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT members.id
  FROM public.members
  WHERE auth.uid() IS NOT NULL
    AND (
      members.google_connection = auth.uid()::text
      OR members.dc_connection = auth.uid()::text
    )
  ORDER BY members.id
  LIMIT 1;
$$;

-- Same rule as requirePageEdit("/dashboard/courses"): owner, or an edit grant.
CREATE OR REPLACE FUNCTION public.member_can_manage_class_tasks(p_member_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_member_id IS NOT NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.members
        WHERE members.id = p_member_id
          AND members.role = 'owner'
      )
      OR EXISTS (
        SELECT 1
        FROM public.member_page_permissions
        WHERE member_page_permissions.member_id = p_member_id
          AND member_page_permissions.path = '/dashboard/courses'
          AND member_page_permissions.access = 'edit'
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.member_enrolled_in_class(
  p_member_id bigint,
  p_class_id bigint
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enrollments
    WHERE enrollments.member_id = p_member_id
      AND enrollments.class_id = p_class_id
      AND enrollments.status <> 'dropped'
  );
$$;

DROP POLICY IF EXISTS class_tasks_admin_all ON public.class_tasks;
CREATE POLICY class_tasks_admin_all
  ON public.class_tasks
  FOR ALL
  TO authenticated
  USING (public.member_can_manage_class_tasks(public.current_member_id()))
  WITH CHECK (public.member_can_manage_class_tasks(public.current_member_id()));

DROP POLICY IF EXISTS class_tasks_student_select ON public.class_tasks;
CREATE POLICY class_tasks_student_select
  ON public.class_tasks
  FOR SELECT
  TO authenticated
  USING (
    is_active
    AND public.member_enrolled_in_class(public.current_member_id(), class_id)
  );

DROP POLICY IF EXISTS task_completions_admin_select ON public.task_completions;
CREATE POLICY task_completions_admin_select
  ON public.task_completions
  FOR SELECT
  TO authenticated
  USING (public.member_can_manage_class_tasks(public.current_member_id()));

DROP POLICY IF EXISTS task_completions_student_select ON public.task_completions;
CREATE POLICY task_completions_student_select
  ON public.task_completions
  FOR SELECT
  TO authenticated
  USING (
    student_id = public.current_member_id()
    AND EXISTS (
      SELECT 1
      FROM public.class_tasks AS task
      WHERE task.id = task_completions.task_id
        AND public.member_enrolled_in_class(public.current_member_id(), task.class_id)
    )
  );

DROP POLICY IF EXISTS task_completions_student_insert ON public.task_completions;
CREATE POLICY task_completions_student_insert
  ON public.task_completions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = public.current_member_id()
    AND EXISTS (
      SELECT 1
      FROM public.class_tasks AS task
      WHERE task.id = task_completions.task_id
        AND task.is_active
        AND public.member_enrolled_in_class(public.current_member_id(), task.class_id)
    )
  );

DROP POLICY IF EXISTS task_completions_student_delete ON public.task_completions;
CREATE POLICY task_completions_student_delete
  ON public.task_completions
  FOR DELETE
  TO authenticated
  USING (
    student_id = public.current_member_id()
    AND EXISTS (
      SELECT 1
      FROM public.class_tasks AS task
      WHERE task.id = task_completions.task_id
        AND public.member_enrolled_in_class(public.current_member_id(), task.class_id)
    )
  );

REVOKE ALL ON public.class_tasks FROM PUBLIC, anon;
REVOKE ALL ON public.task_completions FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_tasks TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_completions TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.class_task_weekday(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.class_task_weekdays_ok(smallint[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.class_task_is_due_on(text, smallint[], date, date, date, boolean, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.class_tasks_before_write() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.enforce_task_completion() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_member_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.member_can_manage_class_tasks(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.member_enrolled_in_class(bigint, bigint) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.class_task_weekday(date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.class_task_weekdays_ok(smallint[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.class_task_is_due_on(text, smallint[], date, date, date, boolean, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.class_tasks_before_write() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enforce_task_completion() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_member_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.member_can_manage_class_tasks(bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.member_enrolled_in_class(bigint, bigint) TO authenticated, service_role;
