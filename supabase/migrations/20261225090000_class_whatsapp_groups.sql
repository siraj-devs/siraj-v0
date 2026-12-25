-- WhatsApp invite links: one group for men and one for women in each class.
-- Kept out of course_classes because class rows are sent to public pages.
-- Only the server (service_role) reads this table; there are no RLS policies.

CREATE TABLE IF NOT EXISTS public.class_whatsapp_groups (
  class_id BIGINT NOT NULL REFERENCES public.course_classes (id) ON DELETE CASCADE,
  gender TEXT NOT NULL,
  invite_url TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (class_id, gender),
  CONSTRAINT class_whatsapp_groups_gender_check
    CHECK (gender IN ('male', 'female')),
  CONSTRAINT class_whatsapp_groups_url_check
    CHECK (invite_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9_-]+$')
);

ALTER TABLE public.class_whatsapp_groups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.class_whatsapp_groups FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_whatsapp_groups TO service_role;

-- The participant opened the invite link from the app. This does not prove
-- they joined: an admin still has to accept the request in WhatsApp.
ALTER TYPE public.enrollment_whatsapp_status
  ADD VALUE IF NOT EXISTS 'link_opened' BEFORE 'joined';
