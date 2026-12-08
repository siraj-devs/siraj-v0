-- Optional until a member is saved from the dashboard form.
ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS gender TEXT;

ALTER TABLE public.members
  DROP CONSTRAINT IF EXISTS members_gender_check;

ALTER TABLE public.members
  ADD CONSTRAINT members_gender_check
  CHECK (gender IS NULL OR gender IN ('male', 'female'));
