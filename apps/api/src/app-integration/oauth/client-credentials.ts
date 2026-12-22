/**
 * Reads client credentials from HTTP Basic (RFC 6749 §2.3.1, form-encoded
 * parts) or from the request body. Null when they are malformed or both
 * methods are used at once.
 */
export function readClientCredentials(
  authorization: string | undefined,
  params: Record<string, unknown>,
): { clientId: string; clientSecret?: string; basic: boolean } | null {
  const bodyId = typeof params.client_id === "string" ? params.client_id : "";
  const bodySecret =
    typeof params.client_secret === "string" ? params.client_secret : "";
  const basic = authorization?.match(/^Basic\s+(\S+)$/i)?.[1];
  if (basic) {
    if (bodySecret) return null;
    const decoded = Buffer.from(basic, "base64").toString("utf8");
    const separator = decoded.indexOf(":");
    if (separator < 1) return null;
    try {
      const clientId = decodeURIComponent(
        decoded.slice(0, separator).replaceAll("+", " "),
      );
      const clientSecret = decodeURIComponent(
        decoded.slice(separator + 1).replaceAll("+", " "),
      );
      if (bodyId && bodyId !== clientId) return null;
      return { clientId, clientSecret: clientSecret || undefined, basic: true };
    } catch {
      return null;
    }
  }
  if (!bodyId || bodyId.length > 128 || bodySecret.length > 256) return null;
  return {
    clientId: bodyId,
    clientSecret: bodySecret || undefined,
    basic: false,
  };
}
