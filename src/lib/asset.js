// Adds the deploy base path (e.g. "/perfume-website/") to a root-relative public path.
// Absolute URLs and data/blob URLs are returned unchanged.
export function asset(path) {
  if (!path || /^(https?:|data:|blob:)/.test(path)) return path
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}
