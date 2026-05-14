import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { searchBase, countBase, getBaseMeta, type BaseItem, type BaseMeta } from "@/lib/identBaseQuery";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Loader2, Pencil, Plus, Search, Trash2, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const PAGE_SIZE = 50;

export default function Base() {
  const { user, isAdmin, loading: authLoading } = useAuth();

  const fileRef = useRef<HTMLInputElement>(null);
  const [baseError, setBaseError] = useState("");
  const [baseLoading, setBaseLoading] = useState(false);

  const [meta, setMeta] = useState<BaseMeta>({});
  const [total, setTotal] = useState(0);

  const [novoEan, setNovoEan] = useState("");
  const [novoCodigo, setNovoCodigo] = useState("");
  const [novaDesc, setNovaDesc] = useState("");
  const [novoMsl, setNovoMsl] = useState("");

  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<BaseItem[]>([]);
  const [resultTotal, setResultTotal] = useState(0);
  const [searching, setSearching] = useState(false);

  const [editId, setEditId] = useState<string | null>(null);
  const [editItem, setEditItem] = useState<BaseItem>({ ean: "", codigo: "", descricao: "", msl: "" });

  const [duplicados, setDuplicados] = useState<BaseItem[][]>([]);
  const [removendoDuplicados, setRemovendoDuplicados] = useState(false);
  const [showDuplicadosDialog, setShowDuplicadosDialog] = useState(false);

  const refreshMeta = async () => {
    const [m, c] = await Promise.all([getBaseMeta(), countBase()]);
    setMeta(m);
    setTotal(c);
  };

  const encontrarDuplicados = async () => {
    try {
      // Buscar todos os itens da base
      const { data, error } = await supabase
        .from("identificacao_base" as any)
        .select("id, ean, codigo, descricao, msl")
        .order("codigo", { ascending: true });
      
      if (error) {
        toast.error("Erro ao buscar duplicados: " + error.message);
        return;
      }

      if (!data || !data.length) {
        toast.info("Base vazia ou sem itens");
        setDuplicados([]);
        return;
      }

      // Normalizar para comparação
      const normalizar = (s: string) => {
        return (s || "")
          .trim()
          .toUpperCase()
          .replace(/\s+/g, "") // Remove todos os espaços
          .normalize("NFD")    // Normaliza acentos
          .replace(/[\u0300-\u036f]/g, "");
      };

      // Agrupar por código normalizado, mantendo os dados originais
      const porCodigo = new Map<string, typeof data>();
      for (const item of data) {
        const codNorm = normalizar(item.codigo);
        if (!codNorm) continue;
        if (!porCodigo.has(codNorm)) {
          porCodigo.set(codNorm, []);
        }
        porCodigo.get(codNorm)!.push(item);
      }

      // Filtrar apenas os que têm mais de 1 item (duplicados)
      const dup: typeof data[] = [];
      for (const [_, items] of porCodigo) {
        if (items.length > 1) {
          dup.push(items);
        }
      }

      setDuplicados(dup);
      if (dup.length === 0) {
        toast.info("Nenhum código duplicado encontrado");
      } else {
        toast.success(`${dup.length} grupo(s) de código(s) duplicado(s) encontrado(s)`);
      }
      setShowDuplicadosDialog(true);
    } catch (e: any) {
      toast.error("Erro: " + (e.message || "desconhecido"));
    }
  };

  const removerDuplicados = async () => {
    if (!isAdmin) {
      toast.error("Apenas administradores podem remover duplicados");
      return;
    }

    if (duplicados.length === 0) {
      toast.error("Nenhum duplicado para remover");
      return;
    }

    if (!confirm(`Tem certeza que deseja remover duplicados? ${duplicados.length} grupo(s) serão processado(s).`)) {
      return;
    }

    setRemovendoDuplicados(true);
    try {
      let removidos = 0;
      let erros = 0;

      for (const grupo of duplicados) {
        if (grupo.length <= 1) continue;

        // Separar itens com EAN preenchido dos que não têm
        const comEan = grupo.filter((item) => (item.ean || "").trim().length > 0);
        const semEan = grupo.filter((item) => !(item.ean || "").trim().length > 0);

        // Estratégia:
        // Se há itens com EAN, manter apenas o primeiro e remover os outros
        // Se nenhum tem EAN, manter apenas o primeiro
        let itemParaManter: typeof grupo[0] | null = null;
        let parRemover: typeof grupo = [];

        if (comEan.length > 0) {
          itemParaManter = comEan[0];
          parRemover = [...comEan.slice(1), ...semEan];
        } else {
          itemParaManter = grupo[0];
          parRemover = grupo.slice(1);
        }

        // Remover os itens duplicados
        for (const item of parRemover) {
          const { error } = await supabase
            .from("identificacao_base" as any)
            .delete()
            .eq("id", item.id);
          
          if (error) {
            erros++;
            console.error("Erro ao remover:", item.id, error);
          } else {
            removidos++;
          }
        }
      }

      toast.success(`${removidos} item(ns) duplicado(s) removido(s)${erros > 0 ? ` (${erros} erro(s))` : ""}`);
      setDuplicados([]);
      setShowDuplicadosDialog(false);
      void reloadList();
      void refreshMeta();
    } catch (e: any) {
      toast.error("Erro ao remover duplicados: " + (e.message || "desconhecido"));
    } finally {
      setRemovendoDuplicados(false);
    }
  };

  const exportarBaseParaXlsx = async () => {
    try {
      // Buscar todos os itens
      const { data, error } = await supabase
        .from("identificacao_base" as any)
        .select("id, ean, codigo, descricao, msl")
        .order("codigo", { ascending: true });
      
      if (error) {
        toast.error("Erro ao exportar: " + error.message);
        return;
      }

      if (!data || !data.length) {
        toast.info("Nenhum item para exportar");
        return;
      }

      // Preparar dados para exportação
      const dadosExportacao = data.map((item) => ({
        EAN: item.ean || "",
        CÓDIGO: item.codigo || "",
        DESCRIÇÃO: item.descricao || "",
        MSL: item.msl || "",
      }));

      // Criar workbook
      const ws = XLSX.utils.json_to_sheet(dadosExportacao);
      
      // Ajustar largura das colunas
      const colWidths = [
        { wch: 15 }, // EAN
        { wch: 20 }, // CÓDIGO
        { wch: 40 }, // DESCRIÇÃO
        { wch: 10 }, // MSL
      ];
      ws["!cols"] = colWidths;

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Base");

      // Salvar arquivo
      const agora = new Date().toISOString().split("T")[0];
      XLSX.writeFile(wb, `base-etiquetas-${agora}.xlsx`);
      
      toast.success(`Base exportada com ${data.length} itens`);
    } catch (e: any) {
      toast.error("Erro ao exportar: " + (e.message || "desconhecido"));
    }
  };

  useEffect(() => { void refreshMeta(); }, []);

  // Busca com debounce — só consulta quando o usuário digita
  useEffect(() => {
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      const { items, total } = await searchBase(busca, page, PAGE_SIZE);
      if (cancelled) return;
      setItems(items);
      setResultTotal(total);
      setSearching(false);
    }, busca.trim() ? 250 : 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [busca, page]);

  useEffect(() => { setPage(0); }, [busca]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const reloadList = async () => {
    const { items, total } = await searchBase(busca, page, PAGE_SIZE);
    setItems(items); setResultTotal(total);
  };

  const startEdit = (it: BaseItem) => { setEditId(it.id!); setEditItem({ ...it }); };
  const cancelEdit = () => setEditId(null);
  const saveEdit = async () => {
    if (!editId) return;
    const it = { ean: editItem.ean.trim(), codigo: editItem.codigo.trim(), descricao: editItem.descricao.trim(), msl: (editItem.msl || "").trim() };
    if (!it.codigo && !it.ean) { toast.error("Informe ao menos EAN ou Código"); return; }
    const { error } = await supabase.from("identificacao_base" as any).update(it).eq("id", editId);
    if (error) { toast.error(error.message); return; }
    setEditId(null);
    toast.success("Item atualizado");
    void reloadList();
  };
  const removerItem = async (it: BaseItem) => {
    if (!isAdmin) { toast.error("Apenas administradores podem remover"); return; }
    const { error } = await supabase.from("identificacao_base" as any).delete().eq("id", it.id!);
    if (error) { toast.error(error.message); return; }
    if (editId === it.id) setEditId(null);
    toast.success("Item removido");
    void reloadList(); void refreshMeta();
  };

  const adicionarManual = async () => {
    const ean = novoEan.trim();
    const codigo = novoCodigo.trim();
    const descricao = novaDesc.trim();
    const msl = novoMsl.trim();
    if (!codigo) { toast.error("Código é obrigatório"); return; }
    if (!descricao) { toast.error("Descrição é obrigatória"); return; }
    if (!msl) { toast.error("MSL é obrigatório"); return; }
    const { error } = await supabase.from("identificacao_base" as any).insert({ ean, codigo, descricao, msl, uploaded_by: user?.email || null });
    if (error) { toast.error(error.message); return; }
    setNovoEan(""); setNovoCodigo(""); setNovaDesc(""); setNovoMsl("");
    toast.success("Item adicionado à base");
    void reloadList(); void refreshMeta();
  };

  const handleFileChange = async (file: File | null) => {
    setBaseError("");
    if (!file) return;
    if (!isAdmin) { toast.error("Apenas administradores podem inserir uma nova base"); if (fileRef.current) fileRef.current.value = ""; return; }
    setBaseLoading(true);
    const t0 = performance.now();
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array", sheets: 0, cellFormula: false, cellHTML: false, cellStyles: false, cellDates: false } as any);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "", blankrows: false, raw: true });
      if (!rows.length) { setBaseError("Planilha vazia"); return; }
      const header = (rows[0] as any[]).map((h) => String(h ?? "").trim().toUpperCase());
      const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const idxOf = (...names: string[]) => {
        const set = names.map((n) => norm(n.toUpperCase()));
        return header.findIndex((h) => set.includes(norm(h)));
      };
      const iEan = idxOf("EAN");
      const iCod = idxOf("CÓDIGO", "CODIGO");
      const iDesc = idxOf("DESCRIÇÃO", "DESCRICAO");
      const iMsl = idxOf("MSL");

      const itens: { ean: string; codigo: string; descricao: string; msl: string; uploaded_by: string | null }[] = [];
      for (let r = 1; r < rows.length; r++) {
        const row = rows[r] as any[];
        if (!row) continue;
        const ean = iEan >= 0 ? String(row[iEan] ?? "").trim() : "";
        const codigo = iCod >= 0 ? String(row[iCod] ?? "").trim() : "";
        if (!ean && !codigo) continue;
        const descricao = iDesc >= 0 ? String(row[iDesc] ?? "").trim() : "";
        const msl = iMsl >= 0 ? String(row[iMsl] ?? "").trim() : "";
        itens.push({ ean, codigo, descricao, msl, uploaded_by: user?.email || null });
      }

      if (!itens.length) { setBaseError("Planilha sem itens válidos (cabeçalho: EAN, CÓDIGO, DESCRIÇÃO, MSL)"); return; }

      const { error: delErr } = await supabase.from("identificacao_base" as any).delete().neq("id", "00000000-0000-0000-0000-000000000000");
      if (delErr) { setBaseError(delErr.message); return; }

      const CHUNK = 1000;
      for (let i = 0; i < itens.length; i += CHUNK) {
        const slice = itens.slice(i, i + CHUNK);
        const { error: insErr } = await supabase.from("identificacao_base" as any).insert(slice);
        if (insErr) { setBaseError(insErr.message); return; }
      }

      const nowIso = new Date().toISOString();
      await supabase.from("identificacao_base_meta" as any)
        .update({ file_name: file.name, uploaded_at: nowIso, uploaded_by: user?.email || null })
        .eq("id", 1);

      toast.success(`Base carregada: ${itens.length} itens em ${Math.round(performance.now() - t0)}ms`);
      void refreshMeta();
      void reloadList();
    } catch (e: any) {
      setBaseError(e.message ?? "Erro ao ler planilha");
    } finally {
      setBaseLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const limparBase = async () => {
    if (!isAdmin) { toast.error("Apenas administradores podem limpar a base"); return; }
    if (!confirm("Tem certeza que deseja limpar TODA a base?")) return;
    const { error } = await supabase.from("identificacao_base" as any).delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) { toast.error(error.message); return; }
    await supabase.from("identificacao_base_meta" as any).update({ file_name: null, uploaded_at: null, uploaded_by: null }).eq("id", 1);
    if (fileRef.current) fileRef.current.value = "";
    toast.success("Base limpa");
    void refreshMeta(); void reloadList();
  };

  const totalPages = Math.max(1, Math.ceil(resultTotal / PAGE_SIZE));

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold uppercase">BASE DE DADOS</h1>
        <p className="text-muted-foreground text-sm mt-1">Gerencie a base de identificação (EAN, CÓDIGO, DESCRIÇÃO, MSL)</p>
      </div>

      <Card className="p-5 border-border/50 shadow-card space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <FileSpreadsheet className="h-5 w-5 text-primary" />
          <span className="font-semibold">Upload da base</span>
          {total > 0 && <Badge variant="secondary">{total.toLocaleString("pt-BR")} itens</Badge>}
          {meta.fileName && <span className="text-xs text-muted-foreground truncate max-w-[280px]">{meta.fileName}</span>}
          {meta.uploadedAt && (
            <Badge variant="outline" className="text-[11px] font-medium">
              Inserida em {new Date(meta.uploadedAt).toLocaleString("pt-BR")}
              {meta.uploadedBy ? ` · por ${meta.uploadedBy.split("@")[0]}` : ""}
            </Badge>
          )}
        </div>

        <div>
          <Label>Arquivo XLSX</Label>
          <div className={`mt-2 border-2 border-dashed border-border rounded-lg p-5 text-center transition-colors ${isAdmin ? "hover:border-primary/50" : "opacity-60"}`}>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              className="hidden"
              id="base-file-input"
              disabled={!isAdmin || baseLoading}
            />
            <label htmlFor="base-file-input" className={isAdmin ? "cursor-pointer block" : "cursor-not-allowed block"}>
              <FileSpreadsheet className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">{baseLoading ? "Importando..." : (meta.fileName || "Clique para selecionar planilha")}</p>
              <p className="text-xs text-muted-foreground mt-1">Colunas: EAN, CÓDIGO, DESCRIÇÃO, MSL</p>
              {!isAdmin && <p className="text-xs text-destructive mt-2">Apenas administradores podem inserir uma nova base</p>}
            </label>
          </div>
          {baseError && <p className="text-xs text-destructive mt-2">{baseError}</p>}
          {total > 0 && isAdmin && (
            <div className="mt-2 flex justify-end">
              <Button variant="ghost" size="sm" onClick={limparBase}>
                <Trash2 className="h-4 w-4 mr-2" /> Limpar base
              </Button>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-border/60 p-3 space-y-3">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">Cadastrar item manualmente</span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <Label className="text-xs">EAN</Label>
              <Input className="mt-1" value={novoEan} onChange={(e) => setNovoEan(e.target.value)} placeholder="EAN (opcional)" />
            </div>
            <div>
              <Label className="text-xs">Código <span className="text-destructive">*</span></Label>
              <Input className="mt-1" value={novoCodigo} onChange={(e) => setNovoCodigo(e.target.value)} placeholder="Código" />
            </div>
            <div className="lg:col-span-2">
              <Label className="text-xs">Descrição <span className="text-destructive">*</span></Label>
              <Input className="mt-1" value={novaDesc} onChange={(e) => setNovaDesc(e.target.value)} placeholder="Descrição" />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <Label className="text-xs">MSL <span className="text-destructive">*</span></Label>
                <Input className="mt-1" value={novoMsl} onChange={(e) => setNovoMsl(e.target.value)} placeholder="1" />
              </div>
              <Button type="button" onClick={adicionarManual} className="self-end">
                <Plus className="h-4 w-4 mr-1" /> Add
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2 items-center">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={encontrarDuplicados}
              className="gap-2"
            >
              <AlertTriangle className="h-4 w-4" />
              Itens Duplicados
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={exportarBaseParaXlsx}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              Exportar Base (XLSX)
            </Button>
          </div>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Pesquisar por código, EAN ou descrição..." value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <div className="text-xs text-muted-foreground flex items-center gap-2">
            {searching && <Loader2 className="h-3 w-3 animate-spin" />}
            {busca.trim()
              ? `${resultTotal.toLocaleString("pt-BR")} resultado(s)`
              : `${total.toLocaleString("pt-BR")} itens na base`}
            <span className="ml-auto inline-flex items-center gap-1">
              <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page === 0 || searching} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span>Página {page + 1} de {totalPages}</span>
              <Button size="icon" variant="ghost" className="h-7 w-7" disabled={page + 1 >= totalPages || searching} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </span>
          </div>
          <div className="rounded-lg border border-border/60 overflow-hidden">
            <div className="max-h-[600px] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead className="w-12 text-xs">#</TableHead>
                    <TableHead className="text-xs">EAN</TableHead>
                    <TableHead className="text-xs">Código</TableHead>
                    <TableHead className="text-xs">Descrição</TableHead>
                    <TableHead className="text-right text-xs">MSL</TableHead>
                    <TableHead className="text-right text-xs w-28">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((b, i) => (
                    <TableRow key={b.id || i}>
                      <TableCell className="text-xs text-muted-foreground">{page * PAGE_SIZE + i + 1}</TableCell>
                      {editId === b.id ? (
                        <>
                          <TableCell><Input className="h-7 text-xs font-mono" value={editItem.ean} onChange={(e) => setEditItem({ ...editItem, ean: e.target.value })} /></TableCell>
                          <TableCell><Input className="h-7 text-xs font-mono" value={editItem.codigo} onChange={(e) => setEditItem({ ...editItem, codigo: e.target.value })} /></TableCell>
                          <TableCell><Input className="h-7 text-xs" value={editItem.descricao} onChange={(e) => setEditItem({ ...editItem, descricao: e.target.value })} /></TableCell>
                          <TableCell className="text-right"><Input className="h-7 text-xs text-right tabular-nums w-16 ml-auto" value={editItem.msl || ""} onChange={(e) => setEditItem({ ...editItem, msl: e.target.value })} /></TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={saveEdit}><Check className="h-3.5 w-3.5" /></Button>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={cancelEdit}><X className="h-3.5 w-3.5" /></Button>
                            </div>
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="font-mono text-xs">{b.ean}</TableCell>
                          <TableCell className="font-mono text-xs">{b.codigo}</TableCell>
                          <TableCell className="text-xs">{b.descricao}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs">{b.msl}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(b)}><Pencil className="h-3.5 w-3.5" /></Button>
                              {isAdmin && (
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => removerItem(b)}><Trash2 className="h-3.5 w-3.5" /></Button>
                              )}
                            </div>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))}
                  {items.length === 0 && !searching && (
                    <TableRow><TableCell colSpan={6} className="text-center text-xs text-muted-foreground">Nenhum item encontrado</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </Card>

      {/* Diálogo de Duplicados */}
      <AlertDialog open={showDuplicadosDialog} onOpenChange={setShowDuplicadosDialog}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Códigos Duplicados
            </AlertDialogTitle>
            <AlertDialogDescription>
              Encontrados {duplicados.length} grupo(s) de código(s) duplicado(s). 
              {duplicados.length > 0 && " Os itens será removido será mantido o com EAN preenchido."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {duplicados.length > 0 && (
            <ScrollArea className="h-[400px] w-full rounded-md border border-border p-4">
              <div className="space-y-4 pr-4">
                {duplicados.map((grupo, idx) => {
                  const comEan = grupo.filter((item) => (item.ean || "").trim().length > 0);
                  const semEan = grupo.filter((item) => !(item.ean || "").trim().length > 0);
                  const itemParaManter = comEan.length > 0 ? comEan[0] : grupo[0];
                  const parRemover = comEan.length > 0 
                    ? [...comEan.slice(1), ...semEan]
                    : grupo.slice(1);

                  return (
                    <div key={idx} className="rounded-lg border-2 border-border/60 p-4 bg-muted/40">
                      <div className="font-semibold text-sm mb-3 flex items-center justify-between">
                        <span>
                          Código: <span className="font-mono text-primary text-base">{grupo[0]?.codigo}</span> 
                          <span className="text-xs text-muted-foreground ml-2">({grupo.length} item(ns))</span>
                        </span>
                      </div>
                      
                      <div className="space-y-2">
                        {/* Item a ser mantido */}
                        <div className="rounded-lg border-2 border-green-500/40 bg-green-500/10 p-3">
                          <div className="flex items-start gap-2 mb-2">
                            <Badge className="bg-green-600 text-white shrink-0">✓ MANTER</Badge>
                          </div>
                          <div className="text-xs space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-green-700">EAN: {itemParaManter?.ean || "(vazio)"}</span>
                            </div>
                            <div className="text-muted-foreground truncate">Código: <span className="font-mono">{itemParaManter?.codigo}</span></div>
                            <div className="text-muted-foreground truncate">Desc: {itemParaManter?.descricao}</div>
                          </div>
                        </div>

                        {/* Itens a serem removidos */}
                        {parRemover.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-xs font-medium text-destructive">A remover ({parRemover.length}):</div>
                            {parRemover.map((item, i) => (
                              <div key={item.id || i} className="rounded-lg border-2 border-destructive/40 bg-destructive/10 p-2">
                                <div className="text-xs space-y-1">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="destructive" className="text-[10px] shrink-0">✕ REMOVER</Badge>
                                    <span className="font-mono text-destructive">EAN: {item.ean || "(vazio)"}</span>
                                  </div>
                                  <div className="text-muted-foreground truncate">Desc: {item.descricao}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}

          {duplicados.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              Nenhum código duplicado encontrado
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            {duplicados.length > 0 && (
              <AlertDialogAction 
                onClick={removerDuplicados}
                disabled={removendoDuplicados}
                className="bg-destructive hover:bg-destructive/90"
              >
                {removendoDuplicados ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Removendo...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4 mr-2" />
                    Remover Duplicados
                  </>
                )}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
