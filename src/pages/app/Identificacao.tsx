import { useEffect, useRef, useState, FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { findByCodeOrEan, getBaseMeta, countBase, type BaseItem, type BaseMeta } from "@/lib/identBaseQuery";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { History, Tag, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import EtiquetaZebra, { type EtiquetaData } from "@/components/EtiquetaZebra";
import PrintModeSelector, { PrintMode } from "@/components/PrintModeSelector";

interface Registro {
  id: string;
  etiqueta_id: string;
  codigo: string;
  descricao: string | null;
  quantidade: number;
  processo: string | null;
  msl: string | null;
  usuario_email: string | null;
  impresso_em: string;
}

export default function Identificacao() {
    // Print mode selector state
    const [printMode, setPrintMode] = useState<PrintMode>(() => (localStorage.getItem("print_mode") as PrintMode) || "windows");
    const [printerList, setPrinterList] = useState<string[]>([]);
    const [selectedPrinter, setSelectedPrinter] = useState<string>(() => localStorage.getItem("zebra_printer") || "");

    // Persistência
    useEffect(() => {
      localStorage.setItem("print_mode", printMode);
      if (printMode === "zebra-browserprint") localStorage.setItem("zebra_printer", selectedPrinter);
    }, [printMode, selectedPrinter]);

    // Carregar impressoras Zebra Browser Print
    useEffect(() => {
      if (printMode !== "zebra-browserprint") return;
      const loadPrinters = () => {
        if (!(window as any).BrowserPrint) return;
        (window as any).BrowserPrint.getPrinters((printers: any[]) => {
          const names = printers.map((p) => p.name);
          setPrinterList(names);
          if (names.length && !names.includes(selectedPrinter)) setSelectedPrinter(names[0]);
        }, () => setPrinterList([]), "printer");
      };
      if (!(window as any).BrowserPrint) {
        const script = document.createElement("script");
        script.src = "/browserprint.js";
        script.onload = loadPrinters;
        document.body.appendChild(script);
      } else {
        loadPrinters();
      }
    }, [printMode]);
  const { user } = useAuth();

  const [meta, setMeta] = useState<BaseMeta>({});
  const [total, setTotal] = useState<number>(0);

  const [codigo, setCodigo] = useState("");
  const codigoLimpoRef = useRef("");
  const bloqueioBipagemRef = useRef(false);
  const bloqueioTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const qtdRef = useRef<HTMLInputElement>(null);
  const numEtiquetasRef = useRef<HTMLInputElement>(null);
  const eanRef = useRef<HTMLInputElement>(null);
  const pendingQtdJumpRef = useRef(false);
  const [qtd, setQtd] = useState("");
  const [processo, setProcesso] = useState("");
  const processoRef = useRef(processo);
  useEffect(() => { processoRef.current = processo; }, [processo]);
  const [ean, setEan] = useState("");
  const eanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [numEtiquetas, setNumEtiquetas] = useState("1");

  const [itemBase, setItemBase] = useState<BaseItem | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const [etqOpen, setEtqOpen] = useState(false);
  const [etqData, setEtqData] = useState<EtiquetaData | null>(null);
  const [etqList, setEtqList] = useState<EtiquetaData[]>([]);
  const [isReimpressao, setIsReimpressao] = useState(false);

  const [ultimas, setUltimas] = useState<Registro[]>([]);

  // Debounce do fim do scan: 300ms após o último char, libera o bloqueio.
  // Se pendingQtdJumpRef=true, pula para qtde após liberar.
  const finalizarBloqueioBipagem = () => {
    if (bloqueioTimerRef.current) clearTimeout(bloqueioTimerRef.current);
    bloqueioTimerRef.current = setTimeout(() => {
      bloqueioBipagemRef.current = false;
      if (pendingQtdJumpRef.current) {
        pendingQtdJumpRef.current = false;
        setQtd("");
        qtdRef.current?.focus();
      }
    }, 300);
  };

  const aplicarCodigo = (valor: string) => {
    codigoLimpoRef.current = valor;
    setCodigo(valor);
  };

  const processarEan = async (raw: string) => {
    const valor = raw.trim();
    if (!valor) return;
    // Extrai o segundo segmento separado por ";"
    const partes = valor.split(";").map((s) => s.trim()).filter(Boolean);
    const segmento = partes.length >= 2 ? partes[1] : valor;
    // Determina prefixo pelo processo atual
    const proc = processoRef.current.trim().toUpperCase();
    let codigoBusca: string;
    if (proc.startsWith("HSB")) {
      codigoBusca = "HMB" + segmento;
    } else if (proc.startsWith("HSS")) {
      codigoBusca = "TMB" + segmento;
    } else {
      codigoBusca = segmento;
    }
    setLookupLoading(true);
    const item = await findByCodeOrEan(codigoBusca);
    setLookupLoading(false);
    setEan("");
    if (item) {
      aplicarCodigo(item.codigo);
      setItemBase(item);
      setQtd("");
      qtdRef.current?.focus();
    } else {
      toast.error(`Código ${codigoBusca} não encontrado na base`);
    }
  };

  useEffect(() => {
    void getBaseMeta().then(setMeta);
    void countBase().then(setTotal);
  }, []);

  const loadUltimas = async () => {
    const { data, error } = await supabase
      .from("etiquetas_historico" as any)
      .select("id, etiqueta_id, codigo, descricao, quantidade, processo, msl, usuario_email, impresso_em")
      .order("impresso_em", { ascending: false })
      .limit(20);
    if (error) return;
    setUltimas((data ?? []) as any as Registro[]);
  };

  useEffect(() => { if (user?.id) void loadUltimas(); }, [user?.id]);

  // Lookup com debounce ao digitar/bipar o código
  useEffect(() => {
    const c = codigo.trim();
    if (!c) { setItemBase(null); setLookupLoading(false); return; }
    setLookupLoading(true);
    const t = setTimeout(async () => {
      const it = await findByCodeOrEan(c);
      setItemBase(it);
      setLookupLoading(false);
    }, 200);
    return () => clearTimeout(t);
  }, [codigo]);

  const gerarEtiqueta = async (e: FormEvent) => {
    e.preventDefault();
    const cod = codigo.trim();
    if (!cod) { toast.error("Informe o código"); return; }
    const quantidade = Number(qtd);
    if (!quantidade || quantidade <= 0) { toast.error("Quantidade inválida"); return; }
    const nEtq = Math.max(1, Math.floor(Number(numEtiquetas) || 1));
    if (nEtq > 200) { toast.error("Máximo de 200 etiquetas por geração"); return; }

    const item = itemBase ?? (await findByCodeOrEan(cod));
    if (!item) { toast.error("Código não encontrado na base. Cadastre-o na aba Base."); return; }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const pad3 = (n: number) => String(n).padStart(3, "0");
    // baseId = 12 chars; sufixo = 3 chars → ID sempre fixo em 15 chars
    const baseId =
      String(now.getFullYear()).slice(-2) + pad(now.getMonth() + 1) + pad(now.getDate()) +
      pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
    const ms = pad3(now.getMilliseconds());
    const dataHora =
      `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

    const lista: EtiquetaData[] = Array.from({ length: nEtq }, (_, i) => ({
      id: nEtq > 1 ? `${baseId}${pad3(i + 1)}` : `${baseId}${ms}`,
      partNumber: item.codigo || cod,
      descricao: item.descricao ?? "",
      quantidade,
      processo: (processo || "").trim(),
      dataVenc: "",
      msl: (item.msl || "1").trim(),
      usuario: user?.email || "",
      dataHora,
    }));

    setIsReimpressao(false);
    setEtqList(lista);
    setEtqData(lista[0]);
    setEtqOpen(true);
    setTimeout(() => {
      if (eanRef.current) eanRef.current.blur();
    }, 100);
  };

  const confirmarImpressao = async () => {
    if (etqList.length > 0 && !isReimpressao) {
      const rows = etqList.map((d) => ({
        etiqueta_id: d.id,
        codigo: d.partNumber,
        descricao: d.descricao,
        quantidade: d.quantidade,
        processo: d.processo || null,
        msl: d.msl || null,
        usuario_id: user?.id || null,
        usuario_email: user?.email || null,
      }));
      const { error } = await supabase.from("etiquetas_historico" as any).insert(rows);
      if (error) {
        if ((error as any).code === "23505" || /duplicate|unique/i.test(error.message)) {
          toast.error("ID de etiqueta já existe. Gere novamente.");
        } else {
          toast.error("Erro ao gravar histórico: " + error.message);
        }
        return;
      }
    }
    setEtqOpen(false);
    setEtqData(null);
    setEtqList([]);
    if (!isReimpressao) {
      setCodigo(""); setQtd(""); setNumEtiquetas("1");
      setItemBase(null);
    }
    setIsReimpressao(false);
    toast.success("Etiqueta impressa");
    setTimeout(() => {
      eanRef.current?.focus();
    }, 200);
    void loadUltimas();
  };

  const reimprimir = (r: Registro) => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const dataHora = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const d: EtiquetaData = {
      id: r.etiqueta_id,
      partNumber: r.codigo,
      descricao: r.descricao || "",
      quantidade: Number(r.quantidade) || 0,
      processo: r.processo || "",
      dataVenc: "",
      msl: r.msl || "1",
      usuario: r.usuario_email || user?.email || "",
      dataHora,
    };
    setIsReimpressao(true);
    setEtqList([d]);
    setEtqData(d);
    setEtqOpen(true);
  };

  const cancelar = () => { setEtqOpen(false); setEtqData(null); setEtqList([]); setIsReimpressao(false); };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Seletor de modo de impressão */}
      <div className="max-w-md mx-auto">
        <PrintModeSelector
          value={printMode}
          onChange={setPrintMode}
          printerList={printerList}
          selectedPrinter={selectedPrinter}
          onPrinterChange={setSelectedPrinter}
        />
      </div>

      <div className="flex items-end justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold uppercase">IDENTIFICAÇÃO DE MATERIAIS</h1>
          <p className="text-muted-foreground text-sm mt-1">Gere etiquetas a partir da base cadastrada</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {total > 0 && <Badge variant="secondary">{total.toLocaleString("pt-BR")} itens na base</Badge>}
          {meta.uploadedAt && (
            <Badge variant="outline" className="text-[11px]">
              Base de {new Date(meta.uploadedAt).toLocaleString("pt-BR")}
            </Badge>
          )}
        </div>
      </div>

      {/* Geração de etiqueta */}
      <Card className="p-5 border-border/50 shadow-card">
        <form onSubmit={gerarEtiqueta} className="space-y-3">
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <Label className="text-sm">Process</Label>
              <Input className="mt-1.5 h-9" value={processo} onChange={(e) => setProcesso(e.target.value)} placeholder="Enter process" />
            </div>
            <div>
              <Label className="text-sm">EAN (scan)</Label>
              <Input
                ref={eanRef}
                className="mt-1.5 h-9"
                value={ean}
                onChange={(e) => {
                  const v = e.target.value;
                  setEan(v);
                  if (v.includes(";")) {
                    if (eanTimerRef.current) clearTimeout(eanTimerRef.current);
                    eanTimerRef.current = setTimeout(() => void processarEan(v), 250);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (eanTimerRef.current) clearTimeout(eanTimerRef.current);
                    void processarEan(ean);
                  }
                }}
                placeholder="Scan EAN code"
              />
            </div>
            <div>
              <Label className="text-sm">Code <span className="text-destructive">*</span></Label>
              <Input
                className="mt-1.5 h-9"
                value={codigo}
                onChange={(e) => {
                  const v = e.target.value;
                  const idx = v.search(/[<\t\n\r|;#]/);
                  if (idx >= 0) {
                    bloqueioBipagemRef.current = true;
                    const limpo = v.slice(0, idx).trim();
                    e.currentTarget.value = limpo;
                    aplicarCodigo(limpo);
                    pendingQtdJumpRef.current = true;
                    finalizarBloqueioBipagem();
                    return;
                  }
                  if (bloqueioBipagemRef.current) {
                    e.currentTarget.value = codigoLimpoRef.current;
                    aplicarCodigo(codigoLimpoRef.current);
                    finalizarBloqueioBipagem();
                    return;
                  }
                  aplicarCodigo(v);
                }}
                onPaste={(e) => {
                  const txt = e.clipboardData.getData("text");
                  const idx = txt.search(/[<\t\n\r|;#]/);
                  if (idx >= 0) {
                    e.preventDefault();
                    aplicarCodigo(txt.slice(0, idx).trim());
                  }
                }}
                placeholder="Scan or type code"
                autoFocus
              />
              <div className="text-xs mt-1 truncate min-h-[1rem]">
                {lookupLoading ? (
                  <span className="text-muted-foreground inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> buscando...</span>
                ) : codigo.trim() && itemBase ? (
                  <span className="text-muted-foreground">{itemBase.descricao}</span>
                ) : codigo.trim() && !itemBase ? (
                  <span className="text-destructive">Código não encontrado</span>
                ) : null}
              </div>
            </div>
            <div>
              <Label className="text-sm">Quantity <span className="text-destructive">*</span></Label>
              <Input
                ref={qtdRef}
                className="mt-1.5 h-9"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={qtd}
                onChange={(e) => setQtd(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    numEtiquetasRef.current?.focus();
                  }
                }}
                placeholder="0"
              />
            </div>
            <div>
              <Label className="text-sm"># Labels <span className="text-destructive">*</span></Label>
              <Input
                className="mt-1.5 h-9"
                type="number"
                min={1}
                max={200}
                value={numEtiquetas}
                onChange={(e) => setNumEtiquetas(e.target.value)}
                placeholder="1"
                ref={numEtiquetasRef}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    // já submete o form normalmente
                  }
                }}
              />
            </div>
          </div>
          <Button type="submit" className="w-full gradient-primary text-primary-foreground shadow-glow h-10">
            <Tag className="h-4 w-4 mr-2" /> Gerar Etiqueta
          </Button>
        </form>
      </Card>

      {/* Últimas impressões */}
      <Card className="p-5 border-border/50 shadow-card space-y-3">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-primary" />
          <span className="font-semibold">Últimas impressões</span>
          <Badge variant="secondary">{ultimas.length}</Badge>
        </div>
        <div className="rounded-lg border border-border/60 overflow-hidden">
          <div className="max-h-[420px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead className="text-xs">Data/Hora</TableHead>
                  <TableHead className="text-xs">ID Etiqueta</TableHead>
                  <TableHead className="text-xs">Código</TableHead>
                  <TableHead className="text-xs">Descrição</TableHead>
                  <TableHead className="text-right text-xs">Qtd</TableHead>
                  <TableHead className="text-xs">Processo</TableHead>
                  <TableHead className="text-xs">Usuário</TableHead>
                  <TableHead className="text-right text-xs">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ultimas.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(r.impresso_em).toLocaleString("pt-BR")}</TableCell>
                    <TableCell className="font-mono text-xs">{r.etiqueta_id}</TableCell>
                    <TableCell className="font-mono text-xs">{r.codigo}</TableCell>
                    <TableCell className="text-xs">{r.descricao}</TableCell>
                    <TableCell className="text-right tabular-nums text-xs">{Number(r.quantidade).toLocaleString("pt-BR")}</TableCell>
                    <TableCell className="text-xs">{r.processo || "—"}</TableCell>
                    <TableCell className="text-xs">{(r.usuario_email || "").split("@")[0]}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => reimprimir(r)}>
                        <Printer className="h-3 w-3 mr-1" /> Reimprimir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {ultimas.length === 0 && (
                  <TableRow><TableCell colSpan={8} className="text-center text-xs text-muted-foreground">Nenhuma impressão registrada</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </Card>

      <EtiquetaZebra
        open={etqOpen}
        onOpenChange={setEtqOpen}
        data={etqData}
        list={etqList}
        onConfirmPrint={confirmarImpressao}
        onCancel={cancelar}
        printMode={printMode}
        zebraPrinter={selectedPrinter}
      />
    </div>
  );
}
