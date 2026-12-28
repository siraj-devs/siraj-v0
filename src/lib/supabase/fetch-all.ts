/** Supabase returns at most this many rows per request (`max_rows`). */
const PAGE_SIZE = 1000;

/**
 * Reads every row of a query that can pass the per-request limit, page by page.
 * The query must have a stable order, or pages could overlap.
 */
export async function fetchAllRows<T, E>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: E | null }>,
): Promise<{ data: T[]; error: E | null }> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(
      rows.length,
      rows.length + PAGE_SIZE - 1,
    );
    if (error) return { data: [], error };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE_SIZE) return { data: rows, error: null };
  }
}
