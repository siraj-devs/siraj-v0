-- Whether each participant is in the class's WhatsApp group, tracked by course
-- managers and class supervisors: not invited yet → invited → joined.

DO $$ BEGIN
  CREATE TYPE public.enrollment_whatsapp_status AS ENUM (
    'not_invited',
    'invited',
    'joined'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS whatsapp_status public.enrollment_whatsapp_status
    NOT NULL DEFAULT 'not_invited';
