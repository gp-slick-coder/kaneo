import { HttpError } from "@/lib/http-error";

// A preview may be about a minute old, and is not worth a retry.
export const previewQueryOptions = {
  staleTime: 60_000,
  refetchOnMount: true,
  retry: false,
} as const;

/**
 * Resolves to null for a link this user gets no preview of, which is expected
 * and therefore not reported as an error.
 */
export async function nullIfUnavailable<T>(request: Promise<T>) {
  try {
    return await request;
  } catch (error) {
    if (
      error instanceof HttpError &&
      [400, 403, 404, 409].includes(error.status)
    ) {
      return null;
    }
    throw error;
  }
}
