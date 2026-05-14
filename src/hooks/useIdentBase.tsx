import { useEffect, useState } from "react";
import { identBaseStore } from "@/lib/identBaseStore";
import { useAuth } from "@/contexts/AuthContext";

export function useIdentBase() {
  const { user } = useAuth();
  const [, setTick] = useState(0);

  useEffect(() => {
    const unsub = identBaseStore.subscribe(() => setTick((n) => n + 1));
    void identBaseStore.hydrateFromIdb();
    if (user?.id) identBaseStore.ensureLoaded(user.id);
    return () => { unsub(); };
  }, [user?.id]);

  const s = identBaseStore.getSnapshot();
  return {
    base: s.base,
    meta: s.meta,
    loading: s.loading,
    loadedOnce: s.loadedOnce,
    error: s.error,
    reload: () => identBaseStore.reload(user?.id),
    setMetaLocal: identBaseStore.setMetaLocal,
    clearLocal: identBaseStore.clearLocal,
  };
}
