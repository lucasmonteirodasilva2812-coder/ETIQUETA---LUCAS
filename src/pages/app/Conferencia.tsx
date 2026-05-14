import { useEffect, useMemo, useRef, useState, FormEvent } from "react";
import { get as idbGet } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSearchParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScanBarcode, CheckCircle2, Loader2, AlertOctagon, Square, FlaskConical, Save, Trash2, RefreshCcw, Printer } from "lucide-react";
import { toast } from "sonner";
import { fmtNum } from "@/lib/utils";
import { DiffBadge, CountCell } from "@/components/DiffBadge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FileCheck2 } from "lucide-react";
import EtiquetaZebra, { type EtiquetaData } from "@/components/EtiquetaZebra";

const detectarTurno = (d: Date) => {
  const minutes = d.getHours() * 60 + d.getMinutes();
  // 1º Turno: 07:00 às 15:30
  if (minutes >= 7 * 60 && minutes < 15 * 60 + 30) return "1º Turno (07:00 às 15:30)";
  // 2º Turno: 15:30 às 23:30
  if (minutes >= 15 * 60 + 30 && minutes < 23 * 60 + 30) return "2º Turno (15:30 às 23:30)";
  return "Fora de turno";
};

interface Material { id?: string; ordem: number; codigo: string; quantidade: string; }
const emptyMateriais = (): Material[] =>
  Array.from({ length: 5 }, (_, i) => ({ ordem: i + 1, codigo: "", quantidade: "" }));

export default function Conferencia() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const remessaIdFromUrl = params.get("remessa");

  const [remessas, setRemessas] = useState<any[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [itens, setItens] = useState<any[]>([]);
  const [bipagens, setBipagens] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<Record<string, string>>({});

  const [codigo, setCodigo] = useState("");
  const [qtd, setQtd] = useState("");
  const [numEtiquetas, setNumEtiquetas] = useState("1");
  const [etqQueue, setEtqQueue] = useState<EtiquetaData[]>([]);
  const [etqIndex, setEtqIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [closingBip, setClosingBip] = useState(false);

  const [confDivergencia, setConfDivergencia] = useState<"sim" | "nao">("nao");
  const [confDivergenciaComentario, setConfDivergenciaComentario] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  const [materiais, setMateriais] = useState<Material[]>(emptyMateriais());
  const [savingMateriais, setSavingMateriais] = useState(false);

  // Buscas
  const [searchItens, setSearchItens] = useState("");
  const [searchHistorico, setSearchHistorico] = useState("");

  // Recontagem divergentes
  const [recontaCodigo, setRecontaCodigo] = useState("");
  const [recontaQtd, setRecontaQtd] = useState("");
  const [recontando, setRecontando] = useState(false);

  // Etiqueta Zebra
  const [etqOpen, setEtqOpen] = useState(false);
  const [etqData, setEtqData] = useState<EtiquetaData | null>(null);
  const [reprintMode, setReprintMode] = useState(false);

  const selectedRef = useRef<string | null>(null);
  useEffect(() => { selectedRef.current = selected; }, [selected]);
  const syncSobrasRef = useRef(false);

  // Base de identificação (EAN/Código/Descrição/MSL) — hidratada da IndexedDB
  const [identBase, setIdentBase] = useState<any[]>(() => {
    try { return JSON.parse(localStorage.getItem("ident_base_v2") || localStorage.getItem("ident_base") || "[]"); } catch { return []; }
  });
  useEffect(() => {
    (async () => {
      try {
        const b = await idbGet<any[]>("ident_base_v2");
        if (Array.isArray(b) && b.length) setIdentBase(b);
      } catch {}
    })();
  }, []);
  const findBaseItem = (cod: string) => {
    if (!cod) return undefined;
    return identBase.find((b: any) => String(b?.codigo ?? "").trim() === cod || String(b?.ean ?? "").trim() === cod);
  };

  const load = async () => {
    const { data } = await supabase
      .from("remessas")
      .select("*")
      .eq("status", "em_conferencia")
      .order("prioridade", { ascending: true })
      .order("created_at", { ascending: true });
    setRemessas(data ?? []);

    const { data: profs } = await supabase.from("profiles").select("user_id, display_name, email");
    const map: Record<string, string> = {};
    profs?.forEach((p) => (map[p.user_id] = p.display_name || p.email));
    setUsuarios(map);
  };

  const loadItens = async (id: string) => {
    const { data } = await supabase.from("remessa_itens").select("*").eq("remessa_id", id).order("codigo");
    let itensData = data ?? [];

    // Auto-restauração: se qtd_esperada foi zerada indevidamente mas há um valor original preservado, restaura.
    const aRestaurar = itensData.filter((i: any) =>
      Number(i.qtd_esperada) === 0 &&
      i.qtd_esperada_original != null &&
      Number(i.qtd_esperada_original) > 0
    );
    if (aRestaurar.length) {
      try {
        await Promise.all(
          aRestaurar.map((i: any) =>
            supabase.from("remessa_itens").update({ qtd_esperada: i.qtd_esperada_original } as any).eq("id", i.id)
          )
        );
        itensData = itensData.map((i: any) =>
          aRestaurar.some((r: any) => r.id === i.id) ? { ...i, qtd_esperada: i.qtd_esperada_original } : i
        );
        toast.success(`Sistema restaurado em ${aRestaurar.length} item(ns) da remessa`);
      } catch (err: any) {
        console.error("Falha ao restaurar qtd_esperada", err);
      }
    }

    setItens(itensData);
  };
  const loadBipagens = async (id: string) => {
    const { data } = await supabase.from("conferencias").select("*").eq("remessa_id", id).order("created_at", { ascending: false });
    setBipagens(data ?? []);
  };
  const loadMateriais = async (id: string) => {
    const { data } = await supabase.from("materiais_amostras").select("*").eq("remessa_id", id).order("ordem");
    if (data && data.length) {
      const arr = emptyMateriais();
      data.forEach((m: any) => {
        const idx = (m.ordem ?? 1) - 1;
        if (idx >= 0 && idx < 5) arr[idx] = { id: m.id, ordem: m.ordem, codigo: m.codigo ?? "", quantidade: String(m.quantidade ?? "") };
      });
      setMateriais(arr);
    } else {
      setMateriais(emptyMateriais());
    }
  };

  useEffect(() => { load(); }, []);

  // Auto-selecionar remessa via URL ou primeira disponível
  useEffect(() => {
    if (!remessas.length) { setSelected(null); return; }
    if (remessaIdFromUrl && remessas.find((r) => r.id === remessaIdFromUrl)) {
      setSelected(remessaIdFromUrl);
    } else if (!selected || !remessas.find((r) => r.id === selected)) {
      setSelected(remessas[0].id);
    }
  }, [remessas, remessaIdFromUrl]);

  // Realtime — depende de "selected"
  useEffect(() => {
    const ch = supabase
      .channel(`conf_${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "remessas" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "remessa_itens" }, (payload) => {
        const row: any = payload.new ?? payload.old;
        if (!row || row.remessa_id !== selectedRef.current) return;
        if (payload.eventType === "INSERT") {
          setItens((prev) => prev.some((i) => i.id === row.id) ? prev : [...prev, row].sort((a, b) => a.codigo.localeCompare(b.codigo)));
        } else if (payload.eventType === "UPDATE") {
          setItens((prev) => prev.map((i) => (i.id === row.id ? { ...i, ...row } : i)));
        } else if (payload.eventType === "DELETE") {
          setItens((prev) => prev.filter((i) => i.id !== row.id));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conferencias" }, (payload) => {
        const row: any = payload.new ?? payload.old;
        if (!row || row.remessa_id !== selectedRef.current) return;
        if (payload.eventType === "INSERT") {
          setBipagens((prev) => prev.some((b) => b.id === row.id) ? prev : [row, ...prev]);
        } else if (payload.eventType === "UPDATE") {
          setBipagens((prev) => prev.map((b) => (b.id === row.id ? { ...b, ...row } : b)));
        } else if (payload.eventType === "DELETE") {
          setBipagens((prev) => prev.filter((b) => b.id !== row.id));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "materiais_amostras" }, (payload) => {
        const row: any = payload.new ?? payload.old;
        if (!row || row.remessa_id !== selectedRef.current) return;
        loadMateriais(selectedRef.current);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  // Recuperação ao voltar foco/aba/conexão — evita ficar dessincronizado
  useEffect(() => {
    const refresh = () => {
      load();
      const id = selectedRef.current;
      if (id) { loadItens(id); loadBipagens(id); loadMateriais(id); }
    };
    const onVis = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, []);

  useEffect(() => {
    if (selected) {
      loadItens(selected); loadBipagens(selected); loadMateriais(selected);
      // garante que o nome de qualquer usuário que apareça no histórico seja resolvido
      (async () => {
        const { data: profs } = await supabase.from("profiles").select("user_id, display_name, email");
        const map: Record<string, string> = {};
        profs?.forEach((p) => (map[p.user_id] = p.display_name || p.email));
        setUsuarios(map);
      })();
      const r = remessas.find((x) => x.id === selected);
      if (r) {
        setConfDivergencia(r.conferencia_divergencia ? "sim" : "nao");
        setConfDivergenciaComentario(r.conferencia_divergencia_comentario ?? "");
      }
    }
  }, [selected, remessas]);

  const remessaAtual = remessas.find((r) => r.id === selected);

  // Soma das bipagens por código (suporta multi-usuário)
  const conferidoPorCodigo = useMemo(() => {
    const map: Record<string, number> = {};
    bipagens.forEach((b) => { map[b.codigo] = (map[b.codigo] ?? 0) + Number(b.quantidade); });
    return map;
  }, [bipagens]);

  const itensComConferido = useMemo(() => itens.map((i) => ({
    ...i,
    conferido: conferidoPorCodigo[i.codigo] ?? 0,
  })), [itens, conferidoPorCodigo]);

  const codigosRemessa = useMemo(() => new Set(itens.map((i) => i.codigo)), [itens]);

  const progresso = useMemo(() => {
    const totalItens = itens.length;
    const conferidos = itensComConferido.filter((i) => i.conferido >= Number(i.qtd_esperada) && Number(i.qtd_esperada) > 0).length;
    const pct = totalItens ? Math.round((conferidos / totalItens) * 100) : 0;
    return { totalItens, conferidos, pct };
  }, [itens, itensComConferido]);

  const itensFiltrados = useMemo(() => {
    if (!searchItens.trim()) return itensComConferido;
    const q = searchItens.toLowerCase();
    return itensComConferido.filter((i) => i.codigo.toLowerCase().includes(q) || (i.descricao ?? "").toLowerCase().includes(q));
  }, [itensComConferido, searchItens]);

  const bipagensFiltradas = useMemo(() => {
    if (!searchHistorico.trim()) return bipagens;
    const q = searchHistorico.toLowerCase();
    return bipagens.filter((b) => {
      if (b.codigo.toLowerCase().includes(q)) return true;
      const etqId = String((b as any).etiqueta_id || "").toLowerCase();
      if (etqId.includes(q)) return true;
      if (b.id.toLowerCase().includes(q)) return true;
      return false;
    });
  }, [bipagens, searchHistorico]);

  // Resolve código a partir do bipe: se vier no formato "X;EAN;Y;Z",
  // extrai o EAN (2º segmento) e busca o código correspondente na base local
  const resolveCodigo = (input: string): string => {
    const raw = input.trim();
    if (!raw) return "";
    let ean = raw;
    const sepMatch = raw.match(/[;>]/);
    if (sepMatch) {
      const sep = sepMatch[0];
      const parts = raw.split(sep).map((s) => s.trim()).filter(Boolean);
      if (parts.length >= 2) ean = parts[1];
    }
    try {
      const arr = JSON.parse(localStorage.getItem("ident_base_v2") || localStorage.getItem("ident_base") || "[]");
      if (Array.isArray(arr)) {
        // 1) match exato por EAN
        let hit = arr.find((b: any) => String(b?.ean ?? "").trim() === ean);
        // 2) match por código exato
        if (!hit) hit = arr.find((b: any) => String(b?.codigo ?? "").trim() === ean);
        // 3) código termina com o EAN (ex.: EAN "1303620" => código "H1303620")
        if (!hit && ean) hit = arr.find((b: any) => {
          const c = String(b?.codigo ?? "").trim();
          return c.length > ean.length && c.endsWith(ean);
        });
        if (hit?.codigo) return String(hit.codigo);
      }
    } catch {}
    // fallback: tenta achar item da remessa cujo código termine com o EAN
    if (ean) {
      const it = itens.find((i) => i.codigo.length > ean.length && i.codigo.endsWith(ean));
      if (it) return it.codigo;
    }
    return ean;
  };

  // Prévia do item bipado
  const previa = useMemo(() => {
    if (!codigo.trim()) return null;
    const cod = resolveCodigo(codigo);
    if (!cod) return null;
    const item = itens.find((i) => i.codigo === cod);
    if (!item) return { naoConsta: true as const, codigo: cod };
    const conferido = conferidoPorCodigo[cod] ?? 0;
    const esperado = Number(item.qtd_esperada);
    return {
      naoConsta: false as const,
      codigo: cod,
      descricao: item.descricao,
      esperado,
      conferido,
      faltante: Math.max(0, esperado - conferido),
    };
  }, [codigo, itens, conferidoPorCodigo]);

  const itensDivergentes = useMemo(() => itensComConferido.filter((i) => i.conferido !== Number(i.qtd_esperada)), [itensComConferido]);

  useEffect(() => {
    if (!selected || !bipagens.length || syncSobrasRef.current) return;
    const codigosAtuais = new Set(itens.map((i) => i.codigo));
    const sobras = Object.values(bipagens.reduce((acc: Record<string, { codigo: string; quantidade: number }>, b: any) => {
      if (codigosAtuais.has(b.codigo)) return acc;
      acc[b.codigo] ??= { codigo: b.codigo, quantidade: 0 };
      acc[b.codigo].quantidade += Number(b.quantidade || 0);
      return acc;
    }, {})) as Array<{ codigo: string; quantidade: number }>;
    if (!sobras.length) return;

    syncSobrasRef.current = true;
    (async () => {
      try {
        const inseridos: any[] = [];
        for (const sobra of sobras) {
          const { data: existente } = await supabase
            .from("remessa_itens")
            .select("*")
            .eq("remessa_id", selected)
            .eq("codigo", sobra.codigo)
            .maybeSingle();

          if (existente) {
            // Item já existe na remessa — NÃO sobrescrever qtd_esperada (Sistema).
            // Apenas atualizar qtd_conferida (Físico) com a soma das bipagens.
            await supabase.from("remessa_itens").update({ qtd_conferida: sobra.quantidade } as any).eq("id", existente.id);
            inseridos.push({ ...existente, qtd_conferida: sobra.quantidade });
            continue;
          }

          const baseItem = findBaseItem(sobra.codigo);
          const { data: novo, error } = await supabase.from("remessa_itens").insert({
            remessa_id: selected,
            codigo: sobra.codigo,
            descricao: (baseItem?.descricao || sobra.codigo).trim(),
            qtd_esperada: 0,
            qtd_conferida: sobra.quantidade,
          } as any).select().single();
          if (error) throw error;
          if (novo) inseridos.push(novo);
        }
        if (inseridos.length) {
          setItens((prev) => [...prev.filter((i) => !inseridos.some((s) => s.codigo === i.codigo)), ...inseridos].sort((a, b) => a.codigo.localeCompare(b.codigo)));
        }
      } catch (err: any) {
        toast.error(err.message ?? "Erro ao inserir sobras na remessa");
      } finally {
        syncSobrasRef.current = false;
      }
    })();
  }, [selected, bipagens, itens]);

  const sincronizarFisicoItem = async (itemId: string, codigoItem: string, extraQtd = 0) => {
    if (!selected) return 0;
    const { data } = await supabase
      .from("conferencias")
      .select("quantidade")
      .eq("remessa_id", selected)
      .eq("codigo", codigoItem);
    const total = (data ?? []).reduce((acc: number, b: any) => acc + Number(b.quantidade || 0), extraQtd);
    await supabase.from("remessa_itens").update({ qtd_conferida: total } as any).eq("id", itemId);
    setItens((prev) => prev.map((i) => (i.id === itemId ? { ...i, qtd_conferida: total } : i)));
    return total;
  };

  const bipar = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !user || !codigo.trim()) return;
    const quantidade = Number(qtd);
    if (!quantidade || quantidade <= 0) { toast.error("Quantidade inválida"); return; }
    const nEtq = Math.max(1, Math.floor(Number(numEtiquetas) || 1));

    const cod = resolveCodigo(codigo);
    if (!cod) { toast.error("Código inválido"); return; }
    const item = itens.find((i) => i.codigo === cod);
    const baseItem = findBaseItem(cod);

    // Prioridade: dados da remessa em conferência. MSL sempre da base de Identificação.
    // Se o código NÃO existir na remessa, usa os dados da base de Identificação.
    const partNumber = item?.codigo || baseItem?.codigo || cod;
    const descricao = (item?.descricao || baseItem?.descricao || "").trim();
    const msl = (baseItem?.msl || "1").trim();

    const pad = (n: number, l = 2) => String(n).padStart(l, "0");
    const queue: EtiquetaData[] = [];
    for (let k = 0; k < nEtq; k++) {
      const now = new Date(Date.now() + k * 1000);
      const idLabel =
        String(now.getFullYear()).slice(-2) + pad(now.getMonth() + 1) + pad(now.getDate()) +
        pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
      const dataHora =
        `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
      queue.push({
        id: idLabel,
        partNumber,
        descricao,
        quantidade,
        processo: (remessaAtual?.categoria || remessaAtual?.numero || "CONFERÊNCIA").toString().trim(),
        dataVenc: "",
        msl,
        usuario: user?.email || "",
        dataHora,
      });
    }
    setEtqQueue(queue);
    setEtqIndex(0);
    setEtqData(queue[0]);
    setEtqOpen(true);
  };

  const confirmarImpressaoEGravar = async () => {
    if (!etqData || !selected || !user) return;
    if (reprintMode) {
      setEtqOpen(false);
      setEtqData(null);
      setReprintMode(false);
      toast.success(`Etiqueta reimpressa — ${etqData.partNumber}`);
      return;
    }
    setSubmitting(true);
    let item = itens.find((i) => i.codigo === etqData.partNumber);

    if (!item) {
      const { data: existente } = await supabase
        .from("remessa_itens")
        .select("*")
        .eq("remessa_id", selected)
        .eq("codigo", etqData.partNumber)
        .maybeSingle();
      if (existente) item = existente;
      if (existente) {
        setItens((prev) => prev.some((i) => i.id === existente.id) ? prev : [...prev, existente].sort((a, b) => a.codigo.localeCompare(b.codigo)));
      }
    }

    // Se o código não consta na remessa, cria como SOBRA: Sistema = 0
    if (!item) {
      const baseItem = findBaseItem(etqData.partNumber);
      const descricao = (etqData.descricao || baseItem?.descricao || etqData.partNumber).trim();
      const { data: novo, error: eItem } = await supabase
        .from("remessa_itens")
        .insert({
          remessa_id: selected,
          codigo: etqData.partNumber,
          descricao,
          qtd_esperada: 0,
          qtd_conferida: etqData.quantidade,
        } as any)
        .select()
        .single();
      if (eItem) { setSubmitting(false); toast.error(eItem.message); return; }
      item = novo;
      setItens((prev) => prev.some((i) => i.id === novo.id) ? prev : [...prev, novo].sort((a, b) => a.codigo.localeCompare(b.codigo)));
    }

    const { data: novaBipagem, error: e1 } = await supabase.from("conferencias").insert({
      remessa_id: selected,
      item_id: item?.id ?? null,
      codigo: etqData.partNumber,
      quantidade: etqData.quantidade,
      user_id: user.id,
      etiqueta_id: etqData.id,
    } as any).select().single();
    setSubmitting(false);
    if (e1) { toast.error(e1.message); return; }
    if (novaBipagem) setBipagens((prev) => prev.some((b) => b.id === novaBipagem.id) ? prev : [novaBipagem, ...prev]);

    const fisico = await sincronizarFisicoItem(item!.id, etqData.partNumber);

    toast.success(`Etiqueta ${etqIndex + 1}/${etqQueue.length} — +${etqData.quantidade} em ${item!.codigo}${Number(item!.qtd_esperada) === 0 ? ` (SOBRA | Físico ${fmtNum(fisico)})` : ""}`);

    // Avança na fila
    const nextIdx = etqIndex + 1;
    if (nextIdx < etqQueue.length) {
      setEtqIndex(nextIdx);
      setEtqData(etqQueue[nextIdx]);
    } else {
      setEtqOpen(false);
      setEtqData(null);
      setEtqQueue([]);
      setEtqIndex(0);
      setCodigo("");
      setQtd("");
    }
  };

  const cancelarEtiqueta = () => {
    setEtqOpen(false);
    setEtqData(null);
    setReprintMode(false);
    setEtqQueue([]);
    setEtqIndex(0);
    toast.info("Bipagem cancelada — nada foi gravado");
  };

  const reimprimirEtiqueta = (b: any) => {
    const baseItem = findBaseItem(b.codigo);
    const item = itens.find((i) => i.codigo === b.codigo);
    const etiquetaId = (b as any).etiqueta_id || (() => {
      const d = new Date(b.created_at);
      const p = (n: number) => String(n).padStart(2, "0");
      return String(d.getFullYear()).slice(-2) + p(d.getMonth() + 1) + p(d.getDate()) +
        p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
    })();
    const d = new Date(b.created_at);
    const p = (n: number) => String(n).padStart(2, "0");
    const dataHora = `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
    setReprintMode(true);
    setEtqData({
      id: etiquetaId,
      partNumber: b.codigo,
      descricao: (baseItem?.descricao || item?.descricao || "").trim(),
      quantidade: Number(b.quantidade),
      processo: (remessaAtual?.categoria || remessaAtual?.numero || "CONFERÊNCIA").toString().trim(),
      dataVenc: "",
      msl: (baseItem?.msl || "1").trim(),
      usuario: usuarios[b.user_id] || "",
      dataHora,
    });
    setEtqOpen(true);
  };

  const apagarBipagem = async (id: string) => {
    const { error } = await supabase.from("conferencias").delete().eq("id", id);
    if (error) toast.error(error.message); else toast.success("Bipagem removida");
  };

  const zerarItemParaRecontagem = async (codigoItem: string) => {
    if (!selected) return;
    const { error } = await supabase
      .from("conferencias")
      .delete()
      .eq("remessa_id", selected)
      .eq("codigo", codigoItem);
    if (error) { toast.error(error.message); return; }
    await supabase.from("remessa_itens")
      .update({ qtd_conferida: 0 })
      .eq("remessa_id", selected)
      .eq("codigo", codigoItem);
    toast.success(`Item ${codigoItem} zerado — pronto para recontagem`);
  };

  const zerarTodosDivergentes = async () => {
    if (!selected || !itensDivergentes.length) return;
    const codigos = itensDivergentes.map((i) => i.codigo);
    const { error } = await supabase
      .from("conferencias")
      .delete()
      .eq("remessa_id", selected)
      .in("codigo", codigos);
    if (error) { toast.error(error.message); return; }
    await supabase.from("remessa_itens")
      .update({ qtd_conferida: 0 })
      .eq("remessa_id", selected)
      .in("codigo", codigos);
    toast.success(`${codigos.length} itens zerados para recontagem`);
  };

  const recontarItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !user || !recontaCodigo.trim()) return;
    const quantidade = Number(recontaQtd);
    if (!quantidade || quantidade <= 0) { toast.error("Quantidade inválida"); return; }
    setRecontando(true);
    const item = itens.find((i) => i.codigo === recontaCodigo.trim());
    const { error } = await supabase.from("conferencias").insert({
      remessa_id: selected,
      item_id: item?.id ?? null,
      codigo: recontaCodigo.trim(),
      quantidade,
      user_id: user.id,
    });
    setRecontando(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Recontagem registrada");
    setRecontaCodigo(""); setRecontaQtd("");
  };

  const salvarMetaConferencia = async () => {
    if (!selected) return;
    if (confDivergencia === "sim" && !confDivergenciaComentario.trim()) {
      toast.error("Informe o comentário da divergência"); return;
    }
    setSavingMeta(true);
    const { error } = await supabase.from("remessas").update({
      conferencia_divergencia: confDivergencia === "sim",
      conferencia_divergencia_comentario: confDivergencia === "sim" ? confDivergenciaComentario.trim() : null,
    } as any).eq("id", selected);
    setSavingMeta(false);
    if (error) toast.error(error.message); else toast.success("Dados da conferência salvos");
  };

  const salvarMateriais = async () => {
    if (!selected) return;
    setSavingMateriais(true);
    try {
      await supabase.from("materiais_amostras").delete().eq("remessa_id", selected);
      const validos = materiais.filter((m) => m.codigo.trim() || Number(m.quantidade) > 0);
      if (validos.length) {
        const { error } = await supabase.from("materiais_amostras").insert(
          validos.map((m) => ({
            remessa_id: selected, ordem: m.ordem,
            codigo: m.codigo.trim() || null, quantidade: Number(m.quantidade) || 0,
          }))
        );
        if (error) throw error;
      }
      toast.success("Materiais de amostras salvos");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar materiais");
    } finally {
      setSavingMateriais(false);
    }
  };

  const finalizarConferencia = async () => {
    if (!selected) return;
    setFinishing(true);
    // Sincroniza qtd_conferida com a soma real antes de finalizar
    for (const i of itensComConferido) {
      await supabase.from("remessa_itens").update({ qtd_conferida: i.conferido }).eq("id", i.id);
    }
    const divergentes = itensComConferido.filter((i) => i.conferido !== Number(i.qtd_esperada));
    if (divergentes.length) {
      await supabase.from("divergencias").insert(divergentes.map((i) => ({
        remessa_id: selected, item_id: i.id, codigo: i.codigo, descricao: i.descricao,
        qtd_esperada: i.qtd_esperada, qtd_conferida: i.conferido,
        diferenca: i.conferido - Number(i.qtd_esperada),
        remessa_numero: remessaAtual?.numero ?? null, remessa_categoria: remessaAtual?.categoria ?? null,
      })));
    }
    const now = new Date();
    await supabase.from("remessas").update({
      status: "finalizada", finalizada_em: now.toISOString(),
      conferencia_termino: now.toISOString(), conferencia_turno_fim: detectarTurno(now),
    } as any).eq("id", selected);
    toast.success("Conferência finalizada");
    setFinishing(false);
  };

  const finalizarBipagem = async () => {
    if (!selected || !user) return;
    setClosingBip(true);
    for (const i of itensComConferido) {
      await supabase.from("remessa_itens").update({ qtd_conferida: i.conferido }).eq("id", i.id);
    }
    const divergentes = itensComConferido.filter((i) => i.conferido !== Number(i.qtd_esperada));
    await supabase.from("divergencias").delete().eq("remessa_id", selected).eq("status", "pendente");

    if (divergentes.length) {
      const nowIso = new Date().toISOString();
      const { error } = await supabase.from("divergencias").insert(divergentes.map((i) => ({
        remessa_id: selected, item_id: i.id, codigo: i.codigo, descricao: i.descricao,
        qtd_esperada: i.qtd_esperada, qtd_conferida: i.conferido,
        diferenca: i.conferido - Number(i.qtd_esperada),
        remessa_numero: remessaAtual?.numero ?? null, remessa_categoria: remessaAtual?.categoria ?? null,
        finalizado_por: user.id, finalizado_em: nowIso,
      })));
      if (error) { toast.error(error.message); setClosingBip(false); return; }
      toast.success(`Bipagem finalizada — ${divergentes.length} divergência(s) registrada(s)`);
    } else {
      toast.success("Bipagem finalizada — sem divergências");
    }
    setClosingBip(false);
  };

  const updateMaterial = (idx: number, field: "codigo" | "quantidade", value: string) => {
    setMateriais((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold">Processo em Conferência</h1>
        <p className="text-muted-foreground text-sm mt-1">Múltiplos usuários podem conferir a mesma remessa — quantidades são somadas</p>
      </div>

      <Card className="p-5 border-primary/40 shadow-card bg-primary/10">
        <Label className="text-xs text-muted-foreground">Remessa em conferência</Label>
        <Select value={selected ?? ""} onValueChange={setSelected}>
          <SelectTrigger className="mt-2"><SelectValue placeholder="Nenhuma remessa em conferência" /></SelectTrigger>
          <SelectContent>
            {remessas.map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.numero} • {r.categoria}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {remessaAtual && (
          <>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Remessa</p>
                <p className="font-bold text-lg">{remessaAtual.numero}</p>
                <p className="text-xs text-muted-foreground">{fmtNum(progresso.conferidos)}/{fmtNum(progresso.totalItens)} itens</p>
              </div>
              <div className="sm:col-span-2 flex flex-col justify-center">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Progresso</span><span>{progresso.pct}%</span>
                </div>
                <Progress value={progresso.pct} className="h-3" />
                <p className="text-xs text-muted-foreground mt-2">Você: <span className="text-foreground font-medium">{user?.email}</span></p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
              <div className="rounded-md border border-border/60 p-3">
                <p className="text-xs text-muted-foreground">Início</p>
                <p className="font-medium">{remessaAtual.conferencia_inicio ? new Date(remessaAtual.conferencia_inicio).toLocaleString("pt-BR") : "—"}</p>
              </div>
              <div className="rounded-md border border-border/60 p-3">
                <p className="text-xs text-muted-foreground">Turno de Início</p>
                <p className="font-medium">{remessaAtual.conferencia_turno_inicio ?? "—"}</p>
              </div>
              <div className="rounded-md border border-border/60 p-3">
                <p className="text-xs text-muted-foreground">Término</p>
                <p className="font-medium">{remessaAtual.conferencia_termino ? new Date(remessaAtual.conferencia_termino).toLocaleString("pt-BR") : "—"}</p>
              </div>
              <div className="rounded-md border border-border/60 p-3">
                <p className="text-xs text-muted-foreground">Turno de Fim</p>
                <p className="font-medium">{remessaAtual.conferencia_turno_fim ?? "—"}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[260px]">
                <Label>Divergência</Label>
                <RadioGroup value={confDivergencia} onValueChange={(v: any) => setConfDivergencia(v)} className="flex gap-4 mt-2">
                  <div className="flex items-center gap-2"><RadioGroupItem value="nao" id="cdn" /><Label htmlFor="cdn" className="cursor-pointer">Não</Label></div>
                  <div className="flex items-center gap-2"><RadioGroupItem value="sim" id="cds" /><Label htmlFor="cds" className="cursor-pointer">Sim</Label></div>
                </RadioGroup>
              </div>
              <Button onClick={salvarMetaConferencia} disabled={savingMeta} variant="outline">
                {savingMeta ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Salvar
              </Button>
            </div>

            {confDivergencia === "sim" && (
              <div className="mt-3">
                <Label>Comentários para divergências</Label>
                <Textarea className="mt-2" rows={3} value={confDivergenciaComentario} onChange={(e) => setConfDivergenciaComentario(e.target.value)} placeholder="Descreva a divergência..." />
              </div>
            )}
          </>
        )}
      </Card>

      {/* Bipagem */}
      <Card className="p-5 border-border/50 shadow-card">
        <form onSubmit={bipar} className="grid sm:grid-cols-[1fr_120px_120px_auto] gap-3 items-end">
          <div>
            <Label htmlFor="codigo">Código (bipe ou digite)</Label>
            <Input id="codigo" autoFocus value={codigo} onChange={(e) => { setCodigo(e.target.value); setNumEtiquetas("1"); }} placeholder="EAN / SKU" disabled={!selected} className="mt-2 font-mono" />
          </div>
          <div>
            <Label htmlFor="qtd">Qtde por etiqueta</Label>
            <Input
              id="qtd"
              inputMode="numeric"
              value={qtd ? Number(qtd).toLocaleString("pt-BR") : ""}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "");
                setQtd(digits);
              }}
              disabled={!selected}
              className="mt-2"
              placeholder=""
            />
          </div>
          <div>
            <Label htmlFor="netq">Nº de etiquetas</Label>
            <Input id="netq" type="number" min={1} value={numEtiquetas} onChange={(e) => setNumEtiquetas(e.target.value)} disabled={!selected} className="mt-2" />
          </div>
          <Button type="submit" disabled={submitting || !selected} className="gradient-primary text-primary-foreground shadow-glow">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanBarcode className="h-4 w-4 mr-2" />}
            Bipar
          </Button>
        </form>

        {/* Prévia do item */}
        {previa && (
          <div className={`mt-4 rounded-md border p-3 text-sm ${previa.naoConsta ? "bg-destructive/10 border-destructive/50 text-destructive" : "bg-muted/40 border-border"}`}>
            {previa.naoConsta ? (
              <div className="flex items-center gap-2 font-semibold"><AlertOctagon className="h-4 w-4" /> <span><strong>{previa.codigo}</strong> não consta na remessa</span></div>
            ) : (
              <div className="grid sm:grid-cols-4 gap-3">
                <div><p className="text-xs text-muted-foreground">Código</p><p className="font-mono">{previa.codigo}</p></div>
                <div><p className="text-xs text-muted-foreground">Pedido (esperado)</p><p className="font-bold">{fmtNum(previa.esperado)}</p></div>
                <div><p className="text-xs text-muted-foreground">Conferido</p><p className="font-bold text-success">{fmtNum(previa.conferido)}</p></div>
                <div><p className="text-xs text-muted-foreground">Faltante</p>
                  <p className={`font-bold ${previa.faltante > 0 ? "text-destructive" : "text-success"}`}>{fmtNum(previa.faltante)}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Tabela importada (com busca) */}
      <Card className="p-0 overflow-hidden border-border/50 shadow-card">
        <div className="p-4 border-b border-border bg-card flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-semibold">Arquivo da Remessa</h2>
            <Badge variant="secondary">{fmtNum(itens.length)} itens</Badge>
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  disabled={!itensDivergentes.length}
                  className="bg-orange-500 text-white hover:bg-orange-600 disabled:bg-orange-500/50 ml-2"
                >
                  <RefreshCcw className="h-4 w-4 mr-2" />
                  Recontar Divergentes ({itensDivergentes.length})
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl">
                <DialogHeader>
                  <DialogTitle>Recontar itens divergentes</DialogTitle>
                </DialogHeader>
                <form onSubmit={recontarItem} className="grid sm:grid-cols-[1fr_120px_auto] gap-3 items-end">
                  <div>
                    <Label>Código</Label>
                    <Input value={recontaCodigo} onChange={(e) => setRecontaCodigo(e.target.value)} className="mt-2 font-mono" placeholder="EAN / SKU" />
                  </div>
                  <div>
                    <Label>Quantidade</Label>
                    <Input type="number" min={1} value={recontaQtd} onChange={(e) => setRecontaQtd(e.target.value)} className="mt-2" />
                  </div>
                  <Button type="submit" disabled={recontando}>
                    {recontando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Adicionar"}
                  </Button>
                </form>
                <div className="flex items-center justify-between mt-2">
                  <p className="text-xs text-muted-foreground">
                    Ao zerar, as bipagens do item são apagadas para você conferir todo o material novamente.
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="destructive" disabled={!itensDivergentes.length}>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Zerar todos divergentes
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Zerar todos os itens divergentes?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Todas as bipagens dos {itensDivergentes.length} itens divergentes serão apagadas.
                          Você poderá conferir o material novamente do zero.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={zerarTodosDivergentes}>Zerar tudo</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
                <div className="overflow-x-auto max-h-[360px] overflow-y-auto mt-2">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead>
                        <TableHead>Descrição</TableHead>
                        <TableHead className="text-right">Esperado</TableHead>
                        <TableHead className="text-right">Conferido</TableHead>
                        <TableHead className="text-right">Dif.</TableHead>
                        <TableHead className="text-right">Ação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {itensDivergentes.length === 0 ? (
                        <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Sem divergências</TableCell></TableRow>
                      ) : itensDivergentes.map((i) => (
                        <TableRow key={i.id}>
                          <TableCell className="font-mono text-xs">
                            <button className="underline hover:text-primary" onClick={() => setRecontaCodigo(i.codigo)} type="button">{i.codigo}</button>
                          </TableCell>
                          <TableCell className="text-xs">{i.descricao}</TableCell>
                          <TableCell className="text-right">{fmtNum(i.qtd_esperada)}</TableCell>
                          <TableCell className="text-right">{fmtNum(i.conferido)}</TableCell>
                          <TableCell className="text-right"><DiffBadge value={i.conferido - Number(i.qtd_esperada)} /></TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => zerarItemParaRecontagem(i.codigo)}
                              className="text-destructive border-destructive/40 hover:bg-destructive/10"
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" />
                              Zerar
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Input placeholder="Buscar produto..." value={searchItens} onChange={(e) => setSearchItens(e.target.value)} className="max-w-xs" />
          </div>
        </div>
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right whitespace-nowrap">Sistema</TableHead>
                <TableHead className="w-[140px]">Progresso</TableHead>
                <TableHead className="text-right">Conferido (Σ)</TableHead>
                <TableHead className="text-right">Dif.</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itensFiltrados.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-10">{itens.length ? "Nenhum item encontrado" : "Selecione uma remessa"}</TableCell></TableRow>
              ) : itensFiltrados.map((i) => {
                const ok = i.conferido === Number(i.qtd_esperada) && Number(i.qtd_esperada) > 0;
                const div = i.conferido !== Number(i.qtd_esperada) && i.conferido > 0;
                const dif = i.conferido - Number(i.qtd_esperada);
                const esperadoNum = Number(i.qtd_esperada) || 0;
                const pctItem = esperadoNum > 0 ? Math.min(100, Math.round((i.conferido / esperadoNum) * 100)) : 0;
                return (
                  <TableRow key={i.id} className={div ? "bg-destructive/10" : ok ? "bg-success/5" : ""}>
                    <TableCell className="font-mono text-xs">{i.codigo}</TableCell>
                    <TableCell className="text-xs">{i.descricao}</TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">{fmtNum(i.qtd_esperada)}</TableCell>
                    <TableCell className="w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                          <div className="h-full bg-[hsl(210_100%_50%)] transition-all" style={{ width: `${pctItem}%` }} />
                        </div>
                        <span className="text-[10px] text-muted-foreground tabular-nums w-8 text-right">{pctItem}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <CountCell value={i.conferido} highlight={ok ? "ok" : i.conferido > Number(i.qtd_esperada) ? "over" : div ? "danger" : "none"} />
                    </TableCell>
                    <TableCell className="text-right"><DiffBadge value={dif} /></TableCell>
                    <TableCell>
                      {ok ? <Badge className="bg-success text-success-foreground">OK</Badge>
                        : div ? <Badge variant="destructive">Div.</Badge>
                        : <Badge variant="secondary">—</Badge>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Histórico de Conferência (com busca + apagar próprio) */}
      <Card className="p-0 overflow-hidden border-border/50 shadow-card">
        <div className="p-4 border-b border-border bg-card flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">Histórico de Conferência</h2>
            <Badge variant="secondary">{fmtNum(bipagens.length)} {bipagens.length === 1 ? "registro" : "registros"}</Badge>
          </div>
          <Input placeholder="Buscar por código ou ID da etiqueta..." value={searchHistorico} onChange={(e) => setSearchHistorico(e.target.value)} className="max-w-xs" />
        </div>
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow>
                <TableHead>Data/Hora</TableHead>
                <TableHead>ID Etiqueta</TableHead>
                <TableHead>Código</TableHead>
                <TableHead className="text-right">Qtde</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bipagensFiltradas.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-10">Nenhuma bipagem</TableCell></TableRow>
              ) : bipagensFiltradas.map((b) => {
                const naoConsta = !codigosRemessa.has(b.codigo);
                const isOwn = b.user_id === user?.id;
                const etiquetaId = (b as any).etiqueta_id || (() => {
                  const d = new Date(b.created_at);
                  const p = (n: number) => String(n).padStart(2, "0");
                  return String(d.getFullYear()).slice(-2) + p(d.getMonth() + 1) + p(d.getDate()) +
                    p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
                })();
                return (
                  <TableRow key={b.id} className={naoConsta ? "bg-warning/10 hover:bg-warning/20" : ""}>
                    <TableCell className="text-xs">{new Date(b.created_at).toLocaleString("pt-BR")}</TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground" title={b.id}>{etiquetaId}</TableCell>
                    <TableCell className="font-mono text-xs">{b.codigo}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{fmtNum(b.quantidade)}</TableCell>
                    <TableCell className="text-xs">{usuarios[b.user_id] ?? "—"}</TableCell>
                    <TableCell>
                      {naoConsta ? (
                        <Badge className="bg-warning text-warning-foreground gap-1 text-[10px]">
                          <AlertOctagon className="h-3 w-3" /> NÃO CONSTA
                        </Badge>
                      ) : (
                        <Badge variant="secondary">OK</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => reimprimirEtiqueta(b)} title="Reimprimir etiqueta">
                          <Printer className="h-4 w-4 text-primary" />
                        </Button>
                        {isOwn && remessaAtual?.status === "em_conferencia" && (
                          <Button size="sm" variant="ghost" onClick={() => apagarBipagem(b.id)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Materiais de Amostras */}
      <Card className="p-5 border-border/50 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">Materiais de Amostras</h2>
            <span className="text-xs text-muted-foreground">Até 5 itens</span>
          </div>
          <Button onClick={salvarMateriais} disabled={savingMateriais || !selected} variant="outline" size="sm">
            {savingMateriais ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Salvar
          </Button>
        </div>
        <div className="space-y-2">
          {materiais.map((m, idx) => (
            <div key={idx} className="grid grid-cols-[40px_1fr_140px] gap-2 items-center">
              <span className="text-xs text-muted-foreground text-center">#{m.ordem}</span>
              <Input placeholder="Código" value={m.codigo} onChange={(e) => updateMaterial(idx, "codigo", e.target.value)} disabled={!selected} className="font-mono" />
              <Input type="number" min={0} placeholder="Qtde" value={m.quantidade} onChange={(e) => updateMaterial(idx, "quantidade", e.target.value)} disabled={!selected} />
            </div>
          ))}
        </div>
      </Card>

      {selected && progresso.totalItens > 0 && (
        <div className="flex flex-wrap justify-end gap-3">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="lg" variant="secondary" disabled={closingBip}>
                {closingBip ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileCheck2 className="h-4 w-4 mr-2" />}
                Finalizar Bipagem
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Finalizar bipagem?</AlertDialogTitle>
                <AlertDialogDescription>
                  Será gerado um snapshot dos itens divergentes na aba <strong>Gestão de Divergências</strong>.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={finalizarBipagem}>Confirmar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button size="lg" onClick={finalizarConferencia} disabled={finishing} className="bg-success text-success-foreground hover:bg-success/90">
            {finishing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
            <Square className="h-4 w-4 mr-2" />
            Conferência Finalizada
          </Button>
        </div>
      )}

      <EtiquetaZebra
        open={etqOpen}
        onOpenChange={setEtqOpen}
        data={etqData}
        onConfirmPrint={confirmarImpressaoEGravar}
        onCancel={cancelarEtiqueta}
      />
    </div>
  );
}
