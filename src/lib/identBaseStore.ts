import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";

export interface BaseItem {
  id?: string;
  ean: string;
  codigo: string;
  descricao: string;
  msl?: string;
}
export interface BaseMeta {
  fileName?: string;
  uploadedAt?: string;
  uploadedBy?: string;
}

const BASE_CACHE_KEY = "ident_base_v2";
const BASE_META_CACHE_KEY = "ident_base_meta_v2";
const BASE_SELECT = "id, ean, codigo, descricao, msl";

type Listener = () => void;

interface State {
  base: BaseItem[];
  meta: BaseMeta;
  loading: boolean;
  loadedOnce: boolean;
  error: string | null;
  loadedFor: string | null;
}

const state: State = {
  base: [],
  meta: {},
  loading: false,
  loadedOnce: false,
  error: null,
  loadedFor: null,
};

const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());

const toBaseItems = (rows: unknown): BaseItem[] => {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: typeof r.id === "string" ? r.id : undefined,
      ean: typeof r.ean === "string" ? r.ean : "",
      codigo: typeof r.codigo === "string" ? r.codigo : "",
      descricao: typeof r.descricao === "string" ? r.descricao : "",
      msl: typeof r.msl === "string" ? r.msl : "",
    };
  });
};

const persistBase = (items: BaseItem[]) => {
  void idbSet(BASE_CACHE_KEY, items);
  try { localStorage.setItem(BASE_CACHE_KEY, JSON.stringify(items)); } catch { /* ignore */ }
};
const persistMeta = (meta: BaseMeta) => {
  try { localStorage.setItem(BASE_META_CACHE_KEY, JSON.stringify(meta)); } catch { /* ignore */ }
};

const readCachedBaseSync = (): BaseItem[] => {
  try {
    const raw = localStorage.getItem(BASE_CACHE_KEY) || localStorage.getItem("ident_base") || "[]";
    const v = JSON.parse(raw);
    return Array.isArray(v) ? toBaseItems(v) : [];
  } catch { return []; }
};
const readCachedMetaSync = (): BaseMeta => {
  try {
    const v = JSON.parse(localStorage.getItem(BASE_META_CACHE_KEY) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch { return {}; }
};

// Hidrata sincronamente do localStorage para nunca exibir vazio entre navegações
state.base = readCachedBaseSync();
state.meta = readCachedMetaSync();

let inflight: Promise<void> | null = null;

const fetchAll = async (): Promise<{ base: BaseItem[]; meta: BaseMeta | null }> => {
  const PAGE = 1000;
  const MAX_RETRIES = 4;

  const fetchRange = async (from: number, to: number, withCount: boolean) => {
    let lastErr: any = null;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      const { data, error, count } = await supabase
        .from("identificacao_base" as any)
        .select(BASE_SELECT, withCount && attempt === 0 ? { count: "exact" } : (undefined as any))
        .order("codigo", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);
      if (!error) return { data: toBaseItems(data), count: count ?? null };
      lastErr = error;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
    throw lastErr;
  };

  const all: BaseItem[] = [];
  const first = await fetchRange(0, PAGE - 1, true);
  all.push(...first.data);
  const total = first.count ?? first.data.length;
  let from = PAGE;
  while (from < total) {
    const res = await fetchRange(from, from + PAGE - 1, false);
    if (res.data.length === 0) break;
    all.push(...res.data);
    from += PAGE;
  }

  const { data: metaRow } = await supabase
    .from("identificacao_base_meta" as any)
    .select("file_name, uploaded_at, uploaded_by")
    .eq("id", 1)
    .maybeSingle();

  let meta: BaseMeta | null = null;
  if (metaRow) {
    const m = metaRow as unknown as Record<string, unknown>;
    meta = {
      fileName: typeof m.file_name === "string" ? m.file_name : "",
      uploadedAt: typeof m.uploaded_at === "string" ? m.uploaded_at : undefined,
      uploadedBy: typeof m.uploaded_by === "string" ? m.uploaded_by : undefined,
    };
  }
  return { base: all, meta };
};

export const identBaseStore = {
  getSnapshot: () => state,
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  hydrateFromIdb: async () => {
    if (state.base.length > 0) return;
    try {
      const cached = await idbGet<BaseItem[]>(BASE_CACHE_KEY);
      if (Array.isArray(cached) && cached.length && state.base.length === 0) {
        state.base = toBaseItems(cached);
        emit();
      }
    } catch { /* ignore */ }
  },
  ensureLoaded: (userId: string | null | undefined) => {
    if (!userId) return;
    if (state.loadedFor === userId && state.loadedOnce) return;
    void identBaseStore.reload(userId);
  },
  /**
   * Recarrega em background. NUNCA esvazia a base existente em caso de erro,
   * e só substitui o array após um carregamento completo bem sucedido.
   */
  reload: async (userId?: string | null) => {
    if (inflight) return inflight;
    state.loading = true;
    state.error = null;
    emit();
    inflight = (async () => {
      try {
        const { base, meta } = await fetchAll();
        state.base = base;
        if (meta) state.meta = meta;
        state.loadedOnce = true;
        if (userId) state.loadedFor = userId;
        persistBase(base);
        if (meta) persistMeta(meta);
      } catch (e: any) {
        state.error = e?.message || "Erro ao carregar base";
        // mantém state.base anterior intacto — sem oscilação
      } finally {
        state.loading = false;
        inflight = null;
        emit();
      }
    })();
    return inflight;
  },
  setMetaLocal: (meta: BaseMeta) => {
    state.meta = meta;
    persistMeta(meta);
    emit();
  },
  clearLocal: () => {
    state.base = [];
    state.meta = {};
    state.loadedOnce = true;
    persistBase([]);
    persistMeta({});
    void idbDel(BASE_CACHE_KEY);
    emit();
  },
};
