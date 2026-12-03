import { useSyncExternalStore } from 'react';

const subs = new Set<() => void>();
const getPath = () => location.pathname;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => subs.forEach((f) => f()));

export function navigate(to: string, replace = false) {
  if (replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  window.scrollTo(0, 0);
  subs.forEach((f) => f());
}

export function usePath() {
  return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), getPath);
}
