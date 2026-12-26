-- Who marked a number verified by hand; NULL when it was done through WhatsApp.
-- Only meaningful while phone_verified_at is set.
ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS phone_verified_by BIGINT
    REFERENCES public.members (id) ON DELETE SET NULL;
