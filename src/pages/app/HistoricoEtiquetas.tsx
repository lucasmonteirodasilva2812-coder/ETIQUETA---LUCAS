import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { History, Search, Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";

interface Registro {
  id: string;
  etiqueta_id: string;
  codigo: string;
  descricao: string | null;
  quantidade: number;
  processo: string | null;
  dt_venc: string | null;
  msl: string | null;
  usuario_email: string | null;
  impresso_em: string;
}

const formatarDataVenc = (valor: string | null) => {
  if (!valor) return "";
  const [ano, mes, dia] = valor.split("-");
  if (!ano || !mes || !dia) return valor;
  return `${dia}/${mes}/${ano}`;
};

const hasMissingDtVencColumn = (message: string) =>
  /dt_venc/i.test(message) && /(schema cache|does not exist)/i.test(message);

export default function HistoricoEtiquetas() {
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<Registro[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(false);

  const load = async () => {
    setCarregando(true);
    const PAGE = 1000;
    let from = 0;
    let includeDtVenc = true;
    const all: Registro[] = [];
    // eslint-disable-next-line no-constant-condition
    while (true) {
      let { data, error } = await supabase
        .from("etiquetas_historico" as any)
        .select(includeDtVenc
          ? "id, etiqueta_id, codigo, descricao, quantidade, processo, dt_venc, msl, usuario_email, impresso_em"
          : "id, etiqueta_id, codigo, descricao, quantidade, processo, msl, usuario_email, impresso_em")
        .order("impresso_em", { ascending: false })
        .range(from, from + PAGE - 1);

      if (error && includeDtVenc && hasMissingDtVencColumn(error.message)) {
        includeDtVenc = false;
        continue;
      }

      if (error) { toast.error(error.message); break; }

      if (!includeDtVenc) {
        data = (data ?? []).map((row) => ({ dt_venc: null, ...row }));
      }

      const chunk = (data ?? []) as any as Registro[];
      all.push(...chunk);
      if (chunk.length < PAGE) break;
      from += PAGE;
    }
    setRows(all);
    setCarregando(false);
  };

  useEffect(() => { if (user) load(); }, [user]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.codigo, r.descricao, r.etiqueta_id, r.usuario_email, r.processo, formatarDataVenc(r.dt_venc)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [rows, busca]);

  const exportarCSV = () => {
    const header = ["Data/Hora", "Codigo", "Descricao", "Quantidade", "ID Etiqueta", "Processo", "DT VENC", "MSL", "Usuario"];
    const lines = [header.join(";")];
    for (const r of filtrados) {
      const dt = new Date(r.impresso_em).toLocaleString("pt-BR");
      const cells = [dt, r.codigo, r.descricao || "", String(r.quantidade), r.etiqueta_id, r.processo || "", formatarDataVenc(r.dt_venc), r.msl || "", r.usuario_email || ""];
      lines.push(cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"));
    }
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `historico-etiquetas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="text-muted-foreground">Carregando…</div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <History className="h-7 w-7 text-primary" />
            Histórico de Impressão
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Todas as etiquetas geradas e impressas no aplicativo</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{filtrados.length} de {rows.length}</Badge>
          <Button variant="outline" size="sm" onClick={load} disabled={carregando}>
            <RefreshCw className={`h-4 w-4 mr-2 ${carregando ? "animate-spin" : ""}`} /> Atualizar
          </Button>
          <Button size="sm" onClick={exportarCSV} disabled={!filtrados.length}>
            <Download className="h-4 w-4 mr-2" /> Exportar CSV
          </Button>
        </div>
      </div>

      <Card className="p-4 border-border/50 shadow-card space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar por código, descrição, ID, usuário…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="rounded-md border border-border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Data/Hora</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Qtde</TableHead>
                <TableHead>ID Etiqueta</TableHead>
                <TableHead>Processo</TableHead>
                <TableHead>DT VENC</TableHead>
                <TableHead>MSL</TableHead>
                <TableHead>Usuário</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrados.slice(0, 1000).map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-xs tabular-nums">
                    {new Date(r.impresso_em).toLocaleString("pt-BR")}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.codigo}</TableCell>
                  <TableCell className="text-xs max-w-[280px] truncate" title={r.descricao || ""}>{r.descricao}</TableCell>
                  <TableCell className="text-right tabular-nums text-xs">{Number(r.quantidade).toLocaleString("pt-BR")}</TableCell>
                  <TableCell className="font-mono text-xs">{r.etiqueta_id}</TableCell>
                  <TableCell className="text-xs">{r.processo}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap">{formatarDataVenc(r.dt_venc) || "—"}</TableCell>
                  <TableCell className="text-xs">{r.msl}</TableCell>
                  <TableCell className="text-xs">{(r.usuario_email || "").split("@")[0]}</TableCell>
                </TableRow>
              ))}
              {filtrados.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground text-sm py-8">
                    Nenhum registro encontrado
                  </TableCell>
                </TableRow>
              )}
              {filtrados.length > 1000 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-xs text-muted-foreground">
                    Exibindo 1000 de {filtrados.length} — refine a busca
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
