import type { Geo } from '../../shared/types.ts';

/**
 * Local development only: lets the e2e and video scripts seat a relative "far away"
 * by sending `x-moonlight-dev-geo: GB|United Kingdom|London`.
 *
 * Honoured only when NETLIFY_DEV is "true", a flag the Netlify CLI sets for `netlify dev`
 * and that never exists on deployed sites, and never when CONTEXT is "production".
 */
export function devGeo(headers: Record<string, string | string[] | undefined>, env: Record<string, string | undefined>): Geo | null {
  if (env.NETLIFY_DEV !== 'true' || env.CONTEXT === 'production') return null;
  const raw = headers['x-moonlight-dev-geo'];
  if (typeof raw !== 'string' || raw.length > 80) return null;
  const [country, countryName, city] = raw.split('|').map((s) => s.trim());
  if (!/^[A-Z]{2}$/.test(country || '')) return null;
  return { country, countryName: countryName?.slice(0, 40), city: city?.slice(0, 40) };
}
