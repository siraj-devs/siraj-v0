-- Club storage (المخزن): items, and every quantity change made to them.
-- The tables are named inventory_* because Supabase owns the `storage` schema.

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  image_url TEXT,
  -- Kept equal to the sum of the item's movements by the functions below.
  quantity INT NOT NULL DEFAULT 0 CHECK (quantity BETWEEN 0 AND 1000000),
  -- Soft delete: archived items leave the list but keep their history.
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id BIGSERIAL PRIMARY KEY,
  item_id UUID NOT NULL REFERENCES public.inventory_items (id) ON DELETE CASCADE,
  -- Positive when added, negative when taken out.
  delta INT NOT NULL CHECK (delta <> 0),
  quantity_after INT NOT NULL CHECK (quantity_after >= 0),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  member_id BIGINT REFERENCES public.members (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS inventory_movements_item_idx
  ON public.inventory_movements (item_id, id DESC);

CREATE INDEX IF NOT EXISTS inventory_movements_member_idx
  ON public.inventory_movements (member_id);

-- No policies: only the server (secret key) reads or writes these tables.
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Add (p_delta > 0) or take out (p_delta < 0). The UPDATE locks the item row,
-- so simultaneous changes run one after the other and the count stays right.
-- Returns the new quantity.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_inventory_movement(
  p_item_id UUID,
  p_delta INT,
  p_note TEXT,
  p_member_id BIGINT
) RETURNS INT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_quantity INT;
BEGIN
  UPDATE public.inventory_items AS i
  SET quantity = i.quantity + p_delta, updated_at = now()
  WHERE i.id = p_item_id
    AND i.archived_at IS NULL
    AND i.quantity + p_delta >= 0
  RETURNING i.quantity INTO v_quantity;

  IF v_quantity IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.inventory_items AS i
      WHERE i.id = p_item_id AND i.archived_at IS NULL
    ) THEN
      RAISE EXCEPTION 'inventory_insufficient_quantity';
    END IF;
    RAISE EXCEPTION 'inventory_item_not_found';
  END IF;

  INSERT INTO public.inventory_movements (item_id, delta, quantity_after, note, member_id)
  VALUES (p_item_id, p_delta, v_quantity, COALESCE(p_note, ''), p_member_id);

  RETURN v_quantity;
END;
$$;

-- ---------------------------------------------------------------------------
-- Create an item. A starting quantity becomes its first movement.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_inventory_item(
  p_name TEXT,
  p_description TEXT,
  p_image_url TEXT,
  p_quantity INT,
  p_note TEXT,
  p_member_id BIGINT
) RETURNS UUID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.inventory_items (name, description, image_url)
  VALUES (p_name, COALESCE(p_description, ''), p_image_url)
  RETURNING inventory_items.id INTO v_id;

  IF p_quantity <> 0 THEN
    PERFORM public.record_inventory_movement(v_id, p_quantity, p_note, p_member_id);
  END IF;

  RETURN v_id;
END;
$$;

-- Only the server (secret key) may call these; the publishable key is public.
REVOKE EXECUTE ON FUNCTION public.record_inventory_movement(UUID, INT, TEXT, BIGINT)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_inventory_item(TEXT, TEXT, TEXT, INT, TEXT, BIGINT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_inventory_movement(UUID, INT, TEXT, BIGINT)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.create_inventory_item(TEXT, TEXT, TEXT, INT, TEXT, BIGINT)
  TO service_role;

-- ---------------------------------------------------------------------------
-- Item images. 4 MiB keeps uploads under the 5mb server action body limit
-- (next.config.ts). A public bucket serves files by URL without a SELECT
-- policy; leaving the policy out stops visitors from listing the files.
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'inventory',
  'inventory',
  true,
  4194304,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
