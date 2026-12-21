-- Optional attachment on a class task: an external link (Drive, PDF, …) or a
-- file uploaded to the class-tasks bucket. attachment_name is set for uploads.
ALTER TABLE public.class_tasks
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS attachment_name TEXT;

DO $$ BEGIN
  ALTER TABLE public.class_tasks
    ADD CONSTRAINT class_tasks_attachment_url_check CHECK (
      attachment_url IS NULL OR attachment_url ~* '^https?://'
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.class_tasks
    ADD CONSTRAINT class_tasks_attachment_name_needs_url CHECK (
      attachment_name IS NULL OR attachment_url IS NOT NULL
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 4 MiB keeps uploads under the 5mb server action body limit (next.config.ts).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'class-tasks',
  'class-tasks',
  true,
  4194304,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$ BEGIN
  CREATE POLICY class_tasks_storage_public_read
    ON storage.objects
    FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'class-tasks');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
