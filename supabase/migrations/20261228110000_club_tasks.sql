-- The club's own tasks (مهام النادي), given to teams and members. Separate from
-- public.class_tasks, which are repeating homework for a course class.

CREATE TABLE IF NOT EXISTS public.club_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 140),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 3000),
  status TEXT NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'in_progress', 'review', 'done')),
  priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('high', 'medium', 'low')),
  -- A calendar day in Morocco, never an instant.
  due_date DATE,
  -- NULL: a task of the whole club. Deleting a team keeps its tasks.
  team_id UUID REFERENCES public.teams (id) ON DELETE SET NULL,
  created_by BIGINT REFERENCES public.members (id) ON DELETE SET NULL,
  -- Set and cleared with the status by the trigger below.
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS club_tasks_team_idx ON public.club_tasks (team_id);

CREATE TABLE IF NOT EXISTS public.club_task_assignees (
  task_id UUID NOT NULL REFERENCES public.club_tasks (id) ON DELETE CASCADE,
  member_id BIGINT NOT NULL REFERENCES public.members (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, member_id)
);

CREATE INDEX IF NOT EXISTS club_task_assignees_member_idx
  ON public.club_task_assignees (member_id);

-- No policies: only the server (secret key) reads or writes these tables.
ALTER TABLE public.club_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_task_assignees ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- completed_at follows the status.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.club_task_completed_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status <> 'done' THEN
    NEW.completed_at := NULL;
  ELSIF NEW.completed_at IS NULL THEN
    NEW.completed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS club_tasks_completed_at ON public.club_tasks;
CREATE TRIGGER club_tasks_completed_at
  BEFORE INSERT OR UPDATE OF status ON public.club_tasks
  FOR EACH ROW EXECUTE FUNCTION public.club_task_completed_at();

-- ---------------------------------------------------------------------------
-- Leaving a team also leaves its unfinished tasks; finished ones keep their
-- history. Deleting the whole team is different: its tasks stay as they are,
-- and by then the team row is already gone, so nothing is unassigned.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.unassign_former_team_member()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.teams AS t WHERE t.id = OLD.team_id) THEN
    DELETE FROM public.club_task_assignees AS a
    USING public.club_tasks AS task
    WHERE task.id = a.task_id
      AND task.team_id = OLD.team_id
      AND task.status <> 'done'
      AND a.member_id = OLD.member_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS team_members_unassign ON public.team_members;
CREATE TRIGGER team_members_unassign
  AFTER DELETE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.unassign_former_team_member();

-- ---------------------------------------------------------------------------
-- Create (p_id NULL) or update a task together with its assignees. A task of a
-- team can only be given to that team's members; someone who already has the
-- task keeps it when the team stays the same. The status is changed elsewhere.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_club_task(
  p_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_priority TEXT,
  p_due_date DATE,
  p_team_id UUID,
  p_assignee_ids BIGINT[],
  p_member_id BIGINT
) RETURNS UUID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_id UUID;
  v_old_team UUID;
  v_assignees BIGINT[] := COALESCE(p_assignee_ids, '{}');
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT t.id, t.team_id INTO v_id, v_old_team
    FROM public.club_tasks AS t
    WHERE t.id = p_id
    FOR UPDATE;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'club_task_not_found';
    END IF;
  END IF;

  IF p_team_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM unnest(v_assignees) AS picked (member_id)
    WHERE NOT EXISTS (
        SELECT 1 FROM public.team_members AS tm
        WHERE tm.team_id = p_team_id AND tm.member_id = picked.member_id
      )
      AND NOT (
        v_old_team IS NOT DISTINCT FROM p_team_id
        AND EXISTS (
          SELECT 1 FROM public.club_task_assignees AS a
          WHERE a.task_id = v_id AND a.member_id = picked.member_id
        )
      )
  ) THEN
    RAISE EXCEPTION 'club_task_assignee_not_in_team';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO public.club_tasks
      (title, description, priority, due_date, team_id, created_by)
    VALUES
      (p_title, COALESCE(p_description, ''), p_priority, p_due_date, p_team_id, p_member_id)
    RETURNING club_tasks.id INTO v_id;
  ELSE
    UPDATE public.club_tasks AS t
    SET title = p_title,
        description = COALESCE(p_description, ''),
        priority = p_priority,
        due_date = p_due_date,
        team_id = p_team_id,
        updated_at = now()
    WHERE t.id = v_id;
  END IF;

  DELETE FROM public.club_task_assignees AS a
  WHERE a.task_id = v_id AND NOT (a.member_id = ANY (v_assignees));

  INSERT INTO public.club_task_assignees (task_id, member_id)
  SELECT DISTINCT v_id, picked.member_id
  FROM unnest(v_assignees) AS picked (member_id)
  ON CONFLICT (task_id, member_id) DO NOTHING;

  RETURN v_id;
END;
$$;

-- Only the server (secret key) may call this; the publishable key is public.
REVOKE EXECUTE ON FUNCTION public.save_club_task(UUID, TEXT, TEXT, TEXT, DATE, UUID, BIGINT[], BIGINT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_club_task(UUID, TEXT, TEXT, TEXT, DATE, UUID, BIGINT[], BIGINT)
  TO service_role;
