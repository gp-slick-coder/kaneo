/** The path of a URL that points into this Kaneo instance, else null. */
export function getInstancePath(value: string) {
  if (!/^(https?:\/\/|\/)/i.test(value)) return null;
  // The configured app URL first: it may have a path prefix.
  for (const base of [import.meta.env.VITE_APP_URL, window.location.origin]) {
    if (!base) continue;
    try {
      const app = new URL(base);
      const url = new URL(value, window.location.origin);
      const prefix = app.pathname.replace(/\/$/, "");
      if (url.origin === app.origin && url.pathname.startsWith(`${prefix}/`)) {
        return url.pathname.slice(prefix.length);
      }
    } catch {}
  }
  return null;
}
