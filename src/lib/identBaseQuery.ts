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

const SELECT = "id, ean, codigo, descricao, msl";

const toItems = (rows: unknown): BaseItem[] => {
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

/** Busca exata por código ou EAN. Retorna o primeiro match. */
export async function findByCodeOrEan(code: string): Promise<BaseItem | null> {
  const c = code.trim();
  if (!c) return null;
  const { data, error } = await supabase
    .from("identificacao_base" as any)
    .select(SELECT)
    .or(`codigo.eq.${c},ean.eq.${c}`)
    .limit(1);
  if (error) return null;
  const arr = toItems(data);
  return arr[0] ?? null;
}

/** Busca paginada por código, EAN ou descrição (ilike). */
export async function searchBase(
  query: string,
  page = 0,
  pageSize = 50
): Promise<{ items: BaseItem[]; total: number }> {
  const q = query.trim();
  const from = page * pageSize;
  const to = from + pageSize - 1;
  let req = supabase
    .from("identificacao_base" as any)
    .select(SELECT, { count: "exact" })
    .order("codigo", { ascending: true });
  if (q) {
    const safe = q.replace(/[%,]/g, " ").trim();
    req = req.or(`codigo.ilike.%${safe}%,ean.ilike.%${safe}%,descricao.ilike.%${safe}%`);
  }
  const { data, count, error } = await req.range(from, to);
  if (error) return { items: [], total: 0 };
  return { items: toItems(data), total: count ?? 0 };
}

/** Apenas o total de itens da base. */
export async function countBase(): Promise<number> {
  const { count } = await supabase
    .from("identificacao_base" as any)
    .select("id", { count: "exact", head: true });
  return count ?? 0;
}

export async function getBaseMeta(): Promise<BaseMeta> {
  const { data } = await supabase
    .from("identificacao_base_meta" as any)
    .select("file_name, uploaded_at, uploaded_by")
    .eq("id", 1)
    .maybeSingle();
  if (!data) return {};
  const m = data as unknown as Record<string, unknown>;
  return {
    fileName: typeof m.file_name === "string" ? m.file_name : "",
    uploadedAt: typeof m.uploaded_at === "string" ? m.uploaded_at : undefined,
    uploadedBy: typeof m.uploaded_by === "string" ? m.uploaded_by : undefined,
  };
}
