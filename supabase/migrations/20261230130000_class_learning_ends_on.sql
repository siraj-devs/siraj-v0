-- When a class finishes learning (inclusive). NULL for classes without a set
-- end, which is every class opened before this column existed.

ALTER TABLE public.course_classes
  ADD COLUMN IF NOT EXISTS learning_ends_on DATE;

ALTER TABLE public.course_classes
  DROP CONSTRAINT IF EXISTS course_classes_learning_window;

ALTER TABLE public.course_classes
  ADD CONSTRAINT course_classes_learning_window
  CHECK (learning_ends_on IS NULL OR learning_starts_at <= learning_ends_on);
