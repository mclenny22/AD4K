import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { endpoints } from './api';
import type { AdminData, Asset, Project, Tag } from './types';

interface Store {
  data: AdminData;
  /** Reloads everything from /api/admin/bootstrap. */
  refresh: () => Promise<AdminData>;
  /** Local update after a request whose result is already known. */
  update: (change: (data: AdminData) => AdminData) => void;
  tag: (id: string) => Tag | undefined;
  project: (id: string) => Project | undefined;
  image: (id: string) => Asset | undefined;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ initial, children }: { initial: AdminData; children: ReactNode }) {
  const [data, setData] = useState(initial);
  const refresh = useCallback(async () => {
    const next = await endpoints.bootstrap();
    setData(next);
    return next;
  }, []);
  const value = useMemo<Store>(() => ({
    data,
    refresh,
    update: (change) => setData((current) => change(current)),
    tag: (id) => data.tags.find((item) => item.id === id),
    project: (id) => data.projects.find((item) => item.id === id),
    image: (id) => data.images.find((item) => item.id === id),
  }), [data, refresh]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore outside StoreProvider');
  return store;
}
