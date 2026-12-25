-- Changing a verified number: the profile keeps the verified one, and this is
-- the new one being verified. NULL when verifying the profile's own number.
ALTER TABLE public.phone_verifications
  ADD COLUMN IF NOT EXISTS new_phone TEXT;
