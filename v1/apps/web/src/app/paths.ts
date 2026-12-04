/** The app may be served from a sub-path (GitHub Pages serves it at /Peripheral/). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** An in-app path such as `/settings`, as a URL the browser can load. */
export function toHref(path: string): string {
  return `${BASE}${path}` || '/';
}

/** The current location as an in-app path. */
export function currentPath(): string {
  const { pathname } = window.location;
  const path = BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname;
  return path || '/';
}
