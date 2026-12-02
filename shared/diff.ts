// Tiny two-level delta format for WebSocket updates.
// A patch lists changed top-level keys; objects in DEEP are diffed one level down.

export interface Patch {
  s?: Record<string, unknown>; // set path -> value ("players.p_x" or "phase")
  d?: string[]; // deleted paths
}

const DEEP = new Set(['players', 'r']);

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function diff(prev: Record<string, any> | null | undefined, next: Record<string, any> | null | undefined): Patch | null {
  if (!prev || !next) return next ? { s: { '': next } } : { s: { '': null } };
  const p: Patch = {};
  const set = (k: string, v: unknown) => ((p.s ??= {})[k] = v);
  for (const k of Object.keys(next)) {
    const a = prev[k];
    const b = next[k];
    if (same(a, b)) continue;
    if (DEEP.has(k) && a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      for (const kk of Object.keys(b)) if (!same(a[kk], b[kk])) set(`${k}.${kk}`, b[kk]);
      for (const kk of Object.keys(a)) if (!(kk in b)) (p.d ??= []).push(`${k}.${kk}`);
    } else set(k, b);
  }
  for (const k of Object.keys(prev)) if (!(k in next)) (p.d ??= []).push(k);
  return p.s || p.d ? p : null;
}

export function apply<T extends Record<string, any>>(base: T | null, patch: Patch): T | null {
  if (patch.s && '' in patch.s) return patch.s[''] as T | null;
  const out: Record<string, any> = { ...(base ?? {}) };
  for (const [path, v] of Object.entries(patch.s ?? {})) {
    const i = path.indexOf('.');
    if (i < 0) out[path] = v;
    else {
      const k = path.slice(0, i);
      out[k] = { ...(out[k] ?? {}), [path.slice(i + 1)]: v };
    }
  }
  for (const path of patch.d ?? []) {
    const i = path.indexOf('.');
    if (i < 0) delete out[path];
    else {
      const k = path.slice(0, i);
      if (out[k]) {
        out[k] = { ...out[k] };
        delete out[k][path.slice(i + 1)];
      }
    }
  }
  return out as T;
}
