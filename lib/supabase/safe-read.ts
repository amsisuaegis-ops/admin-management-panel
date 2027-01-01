export type SafeReadResult<T> = {
  data: T | null;
  error: unknown | null;
};

/**
 * Isolates a read request from the route render. Supabase normally returns
 * transport and PostgREST failures in an error field, but a rejected fetch can
 * throw before a response object exists. The caller can then render a
 * recoverable partial state instead of failing the whole Server Component.
 */
export async function safeRead<T>(
  request: PromiseLike<{ data: T | null; error: unknown | null }>
): Promise<SafeReadResult<T>> {
  try {
    const result = await request;
    return { data: result.data, error: result.error };
  } catch (error) {
    return { data: null, error };
  }
}
