/**
 * Where a failed company sign-in returns to. It keeps what the page needs to
 * carry on afterwards; Better Auth appends `error` to the query.
 */
export function buildErrorCallbackUrl(
  pageUrl: string,
  params: { invitationId?: string; email?: string; redirect?: string },
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value) query.set(key, value);
  return query.size > 0 ? `${pageUrl}?${query}` : pageUrl;
}
