// `base` is set in astro.config.mjs (GitHub Pages project path, e.g. "/arjun-thakur").
// Every site-absolute link or asset must go through `href()` so the base path is kept.
const base = import.meta.env.BASE_URL.replace(/\/+$/, "");

export function href(path = "/"): string {
  return `${base}/${path.replace(/^\/+/, "")}`;
}
