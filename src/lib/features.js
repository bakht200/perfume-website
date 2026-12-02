// Build-time feature flags. Set in .env, e.g. VITE_FEATURE_CUSTOM=true.
// custom: "Create your own" (blend builder + perfume requests) — off until it gets its own plan.
export const features = {
  custom: import.meta.env.VITE_FEATURE_CUSTOM === 'true',
}
