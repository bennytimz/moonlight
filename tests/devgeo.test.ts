import { describe, expect, it } from 'vitest';
import { devGeo } from '../netlify/server/devgeo';

const H = { 'x-moonlight-dev-geo': 'GB|United Kingdom|London' };

describe('dev-only location header', () => {
  it('is ignored in production (no NETLIFY_DEV)', () => {
    expect(devGeo(H, {})).toBeNull();
    expect(devGeo(H, { CONTEXT: 'production', NETLIFY: 'true', SITE_ID: 'x' })).toBeNull();
  });
  it('is ignored if NETLIFY_DEV is anything but "true", or the context is production', () => {
    expect(devGeo(H, { NETLIFY_DEV: '1' })).toBeNull();
    expect(devGeo(H, { NETLIFY_DEV: 'true', CONTEXT: 'production' })).toBeNull();
  });
  it('is honoured under netlify dev', () => {
    expect(devGeo(H, { NETLIFY_DEV: 'true', CONTEXT: 'dev' })).toEqual({ country: 'GB', countryName: 'United Kingdom', city: 'London' });
  });
  it('rejects malformed values', () => {
    const env = { NETLIFY_DEV: 'true' };
    expect(devGeo({}, env)).toBeNull();
    expect(devGeo({ 'x-moonlight-dev-geo': 'nowhere' }, env)).toBeNull();
    expect(devGeo({ 'x-moonlight-dev-geo': ['GB|UK|London'] }, env)).toBeNull();
    expect(devGeo({ 'x-moonlight-dev-geo': 'GB|' + 'x'.repeat(100) }, env)).toBeNull();
  });
});
