-- WhatsApp phone verification: the member sends a one-time code to the club's
-- number, and Meta's webhook tells us which number it came from.
-- One row per member; starting again replaces it. Only the server
-- (service_role) reads this table; there are no RLS policies.

CREATE TABLE IF NOT EXISTS public.phone_verifications (
  member_id BIGINT PRIMARY KEY REFERENCES public.members (id) ON DELETE CASCADE,
  -- SHA-256 of the code; the code itself is never stored.
  code_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  -- The number the code came from, when it differs from the profile's.
  received_phone TEXT,
  -- WhatsApp's id for a sender whose number is hidden, until they share it.
  whatsapp_user_id TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT phone_verifications_status_check
    CHECK (status IN ('pending', 'needs_contact', 'mismatch', 'taken', 'verified')),
  CONSTRAINT phone_verifications_mismatch_check
    CHECK (status <> 'mismatch' OR received_phone IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS phone_verifications_whatsapp_user_idx
  ON public.phone_verifications (whatsapp_user_id)
  WHERE whatsapp_user_id IS NOT NULL;

ALTER TABLE public.phone_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.phone_verifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.phone_verifications TO service_role;

-- Verified numbers are always saved as +<country><number>, so one number can
-- be verified on one account only.
CREATE UNIQUE INDEX IF NOT EXISTS members_verified_phone_unique
  ON public.members (phone)
  WHERE phone_verified_at IS NOT NULL;
