-- Club teams (الفرق) and who is in them. A member can be in several teams, and
-- a team can have several leads. Starts empty: teams are created in the app.

CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  -- Key of an icon in src/lib/teams/types.ts (validated in the app).
  icon TEXT NOT NULL DEFAULT 'users' CHECK (char_length(icon) BETWEEN 1 AND 40),
  tone TEXT NOT NULL DEFAULT 'amber'
    CHECK (tone IN ('amber', 'emerald', 'sky', 'violet', 'rose', 'slate')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS teams_name_unique
  ON public.teams (lower(name));

CREATE TABLE IF NOT EXISTS public.team_members (
  team_id UUID NOT NULL REFERENCES public.teams (id) ON DELETE CASCADE,
  member_id BIGINT NOT NULL REFERENCES public.members (id) ON DELETE CASCADE,
  is_lead BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, member_id)
);

CREATE INDEX IF NOT EXISTS team_members_member_idx
  ON public.team_members (member_id);

-- No policies: only the server (secret key) reads or writes these tables.
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Create (p_id NULL) or update a team together with its full member list, so a
-- failure never leaves it half saved. p_lead_ids must be part of p_member_ids.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_team(
  p_id UUID,
  p_name TEXT,
  p_icon TEXT,
  p_tone TEXT,
  p_member_ids BIGINT[],
  p_lead_ids BIGINT[]
) RETURNS UUID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO public.teams (name, icon, tone)
    VALUES (p_name, p_icon, p_tone)
    RETURNING teams.id INTO v_id;
  ELSE
    UPDATE public.teams AS t
    SET name = p_name, icon = p_icon, tone = p_tone, updated_at = now()
    WHERE t.id = p_id
    RETURNING t.id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'team_not_found';
    END IF;
  END IF;

  DELETE FROM public.team_members AS tm
  WHERE tm.team_id = v_id
    AND NOT (tm.member_id = ANY (COALESCE(p_member_ids, '{}')));

  INSERT INTO public.team_members (team_id, member_id, is_lead)
  SELECT DISTINCT v_id, picked.member_id,
    picked.member_id = ANY (COALESCE(p_lead_ids, '{}'))
  FROM unnest(COALESCE(p_member_ids, '{}')) AS picked (member_id)
  ON CONFLICT (team_id, member_id) DO UPDATE SET is_lead = EXCLUDED.is_lead;

  RETURN v_id;
END;
$$;

-- Only the server (secret key) may call this; the publishable key is public.
REVOKE EXECUTE ON FUNCTION public.save_team(UUID, TEXT, TEXT, TEXT, BIGINT[], BIGINT[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_team(UUID, TEXT, TEXT, TEXT, BIGINT[], BIGINT[])
  TO service_role;
