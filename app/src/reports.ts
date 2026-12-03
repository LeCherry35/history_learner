import { useEffect, useSyncExternalStore } from 'react';
import { api } from './api';

/** Reported ids, shared by all components and loaded once per page. */
let ids = new Set<string>();
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const set = (list: string[]) => {
  ids = new Set(list);
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useReports() {
  const current = useSyncExternalStore(subscribe, () => ids);
  useEffect(() => {
    loading ??= api.reports().then(set, () => {
      loading = null;
    });
  }, []);
  return {
    isReported: (id: string) => current.has(id),
    toggle: (id: string) => api.report(id, !current.has(id)).then(set, () => {}),
  };
}
