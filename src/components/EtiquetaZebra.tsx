import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { gerarEtiquetaZPL } from "@/utils/zpl";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Printer, X, ChevronLeft, ChevronRight, Settings } from "lucide-react";

export interface EtiquetaData {
  id: string;
  partNumber: string;
  descricao: string;
  quantidade: number;
  processo: string;
  dataVenc?: string;
  msl?: string;
  usuario: string;
  dataHora: string;
}

import type { PrintMode } from "./PrintModeSelector";
interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data: EtiquetaData | null;
  list?: EtiquetaData[];
  onConfirmPrint: () => void;
  onCancel: () => void;
  printMode?: PrintMode;
  zebraPrinter?: string;
}

const fmtBR = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

type QRSet = { id: string; pn: string; qtd: string };

interface PrinterProfile { name: string; dpi: 203 | 300; speed: number; darkness: number; }
// Parâmetros otimizados para alta qualidade em ZD220 e ZT410
const DEFAULT_PROFILE: PrinterProfile = { name: "", dpi: 300, speed: 2, darkness: 30 };

// Perfis específicos para impressoras Zebra
const ZEBRA_PROFILES: Record<string, Partial<PrinterProfile>> = {
  "ZD220": { dpi: 203, speed: 2, darkness: 30 },
  "ZT410": { dpi: 300, speed: 2, darkness: 28 },
};

function loadProfiles(): Record<string, PrinterProfile> {
  try {
    const raw = localStorage.getItem("zebra_profiles");
    if (raw) return JSON.parse(raw) as Record<string, PrinterProfile>;
    const ip = localStorage.getItem("zebra_printer_ip") ?? "";
    if (!ip) return {};
    // Detecta modelo pelo IP salvo (ou personalize conforme necessário)
    let model = localStorage.getItem("zebra_printer_model") || "";
    let base: Partial<PrinterProfile> = {};
    if (model && ZEBRA_PROFILES[model]) base = ZEBRA_PROFILES[model];
    return { [ip]: {
      name: ip,
      dpi: Number(localStorage.getItem("zebra_printer_dpi") ?? (base.dpi ?? 300)) as 203 | 300,
      speed: Number(localStorage.getItem("zebra_print_speed") ?? (base.speed ?? 2)),
      darkness: Number(localStorage.getItem("zebra_darkness") ?? (base.darkness ?? 30)),
    }};
  } catch { return {}; }
}

export default function EtiquetaZebra({ open, onOpenChange, data, list, onConfirmPrint, onCancel, printMode = "windows", zebraPrinter = "" }: Props) {
  const items: EtiquetaData[] = useMemo(
    () => (list && list.length ? list : (data ? [data] : [])),
    [list, data]
  );
  const [previewIdx, setPreviewIdx] = useState(0);
  const [qrs, setQrs] = useState<QRSet[]>([]);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const [showIpConfig, setShowIpConfig] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, PrinterProfile>>(loadProfiles);
  const [printerIp, setPrinterIp] = useState<string>(() => localStorage.getItem("zebra_printer_ip") ?? "");
  const [printerIpInput, setPrinterIpInput] = useState(printerIp);

  const currentProfile: PrinterProfile = profiles[printerIp] ?? { ...DEFAULT_PROFILE, name: printerIp };
  const printerDpi = currentProfile.dpi;
  const printSpeed = currentProfile.speed;
  const printerDarkness = currentProfile.darkness;

  const updateProfile = (ip: string, patch: Partial<PrinterProfile>) => {
    if (!ip) return;
    setProfiles(prev => {
      const existing = prev[ip] ?? { ...DEFAULT_PROFILE, name: ip };
      const next = { ...prev, [ip]: { ...existing, ...patch } };
      localStorage.setItem("zebra_profiles", JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => { setPreviewIdx(0); }, [items.length]);

  const itemsKey = useMemo(
    () => items.map((d) => `${d.id}|${d.partNumber}|${d.quantidade}`).join("~"),
    [items]
  );

  useEffect(() => {
    let cancelled = false;
    if (!items.length) { setQrs([]); return; }
    const opts = { margin: 0, width: 300, errorCorrectionLevel: "M" as const };
    Promise.all(items.map(async (d) => {
      const [id, pn, qtd] = await Promise.all([
        QRCode.toDataURL(`${d.partNumber};${d.quantidade};${d.id}`, opts),
        QRCode.toDataURL(d.partNumber, opts),
        QRCode.toDataURL(String(d.quantidade), opts),
      ]);
      return { id, pn, qtd } as QRSet;
    })).then((all) => { if (!cancelled) setQrs(all); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  // Sanitiza texto para uso em campos ZPL (remove ^ e ~)
  const zs = (s: string) => (s || "").replace(/[\^~]/g, "");

  // Usa função utilitária centralizada para gerar ZPL idêntico ao Conferência SMD
  const buildZpl = (d: EtiquetaData): string => {
    return gerarEtiquetaZPL(d, printerDpi, printerDarkness, printSpeed);
  };
      // box DT VENC
      `^FO${s(12)},${s(214)}^GB${s(144)},${s(84)},${bt},B,4^FS`,
      `^FO${s(36)},${s(222)}^A0N,${s(20)},${fw(18)}^FDDT VENC.^FS`,
      `^FO${s(36)},${s(246)}^A0N,${s(26)},${fw(22)}^FD${dataVenc}^FS`,
      // linha separadora
      `^FO0,${s(306)}^GB${s(168)},${bt},${bt}^FS`,
      // box MSL
      `^FO${s(12)},${s(316)}^GB${s(144)},${s(60)},${bt},B,4^FS`,
      `^FO${s(28)},${s(330)}^A0N,${s(28)},${fw(24)}^FDMSL^FS`,
      `^FO${s(94)},${s(326)}^A0N,${s(36)},${fw(32)}^FD${msl}^FS`,
      // centro: Part Number
      `^FO${s(172)},${s(58)}^A0N,${s(20)},${fw(18)}^FDPART NUMBER:^FS`,
      `^FO${s(172)},${s(80)}^A0N,${s(54)},${fw(46)}^FD${pn}^FS`,
      `^FO${s(172)},${s(136)}^FB${s(454)},2,0,L^A0N,${s(18)},${fw(16)}^FD${desc}^FS`,
      `^FO${s(172)},${s(164)}^GB${s(456)},${bt},${bt}^FS`,
      // centro: Quantidade
      `^FO${s(172)},${s(170)}^A0N,${s(20)},${fw(18)}^FDQUANTIDADE:^FS`,
      `^FO${s(172)},${s(192)}^A0N,${s(56)},${fw(48)}^FD${qty}^FS`,
      `^FO${s(562)},${s(246)}^A0N,${s(20)},${fw(18)}^FDST^FS`,
      `^FO${s(172)},${s(260)}^GB${s(456)},${bt},${bt}^FS`,
      // centro: ID
      `^FO${s(172)},${s(266)}^A0N,${s(22)},${fw(20)}^FD* ID: ${zs(d.id)}^FS`,
      `^FO${s(172)},${s(290)}^GB${s(456)},${bt},${bt}^FS`,
      // centro: footer
      `^FO${s(172)},${s(296)}^A0N,${s(32)},${fw(28)}^FD${user}^FS`,
      `^FO${s(430)},${s(296)}^A0N,${s(22)},${fw(20)}^FD${zs(d.dataHora)}^FS`,
      // borda coluna direita
      `^FO${s(632)},${s(52)}^GB${bt},${s(348)},${bt}^FS`,
      // QR PN (topo col direita)
      `^FO${s(656)},${s(86)}^BQN,2,${qrModSm}^FDQA,${pn}^FS`,
      `^FO${s(632)},${s(216)}^GB${s(168)},${bt},${bt}^FS`,
      // QR QTD (meio col direita)
      `^FO${s(656)},${s(240)}^BQN,2,${qrModSm}^FDQA,${String(d.quantidade)}^FS`,
      `^FO${s(632)},${s(360)}^GB${s(168)},${bt},${bt}^FS`,
      // processo (rodapé col direita)
      ...(processo ? [`^FO${s(634)},${s(364)}^FB${s(162)},2,0,C^A0N,${s(20)},${fw(18)}^FD${processo}^FS`] : []),
      "^XZ",
    ].join("\n");
  };

  // Envia ZPL via agente local (TCP direto -> qualidade idêntica ao SAP)
  const sendViaAgent = async (zpl: string): Promise<boolean> => {
    if (!printerIp) return false;
    try {
      const res = await fetch("http://127.0.0.1:9200/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zpl, ip: printerIp, port: 9100 }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  // Função de impressão
  const handlePrint = async () => {
    if (!items.length) return;
    const zpl = buildZpl(items[previewIdx]);
    const ok = await sendViaAgent(zpl);
    if (ok) {
      onConfirmPrint();
    } else {
      alert("Falha ao enviar para impressora Zebra. Verifique IP e conexão.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Etiqueta Zebra</DialogTitle>
        </DialogHeader>
        {/* Pré-visualização da etiqueta pode ser renderizada aqui usando printAreaRef e qrs */}
        <div ref={printAreaRef} style={{ minHeight: 200, marginBottom: 16 }}>
          {/* Renderização visual da etiqueta (opcional) */}
          <div>
            <strong>Part Number:</strong> {items[previewIdx]?.partNumber}<br />
            <strong>Descrição:</strong> {items[previewIdx]?.descricao}<br />
            <strong>Quantidade:</strong> {items[previewIdx]?.quantidade}<br />
            <strong>ID:</strong> {items[previewIdx]?.id}<br />
            <strong>Usuário:</strong> {items[previewIdx]?.usuario}<br />
            <strong>Data/Hora:</strong> {items[previewIdx]?.dataHora}<br />
            <strong>MSL:</strong> {items[previewIdx]?.msl}<br />
            <strong>Processo:</strong> {items[previewIdx]?.processo}<br />
            <strong>Data Venc.:</strong> {items[previewIdx]?.dataVenc}<br />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}><X className="h-4 w-4 mr-2" />Cancelar</Button>
          <Button onClick={handlePrint} className="bg-orange-500 hover:bg-orange-600 text-white"><Printer className="h-4 w-4 mr-2" />Imprimir</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
  const [showIpConfig, setShowIpConfig] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, PrinterProfile>>(loadProfiles);
  const [printerIp, setPrinterIp] = useState<string>(() => localStorage.getItem("zebra_printer_ip") ?? "");
  const [printerIpInput, setPrinterIpInput] = useState(printerIp);

  const currentProfile: PrinterProfile = profiles[printerIp] ?? { ...DEFAULT_PROFILE, name: printerIp };
  const printerDpi = currentProfile.dpi;
  const printSpeed = currentProfile.speed;
  const printerDarkness = currentProfile.darkness;

  const updateProfile = (ip: string, patch: Partial<PrinterProfile>) => {
    if (!ip) return;
    setProfiles(prev => {
      const existing = prev[ip] ?? { ...DEFAULT_PROFILE, name: ip };
      const next = { ...prev, [ip]: { ...existing, ...patch } };
      localStorage.setItem("zebra_profiles", JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => { setPreviewIdx(0); }, [items.length]);

  const itemsKey = useMemo(
    () => items.map((d) => `${d.id}|${d.partNumber}|${d.quantidade}`).join("~"),
    [items]
  );

  useEffect(() => {
    let cancelled = false;
    if (!items.length) { setQrs([]); return; }
    const opts = { margin: 0, width: 300, errorCorrectionLevel: "M" as const };
    Promise.all(items.map(async (d) => {
      const [id, pn, qtd] = await Promise.all([
        QRCode.toDataURL(`${d.partNumber};${d.quantidade};${d.id}`, opts),
        QRCode.toDataURL(d.partNumber, opts),
        QRCode.toDataURL(String(d.quantidade), opts),
      ]);
      return { id, pn, qtd } as QRSet;
    })).then((all) => { if (!cancelled) setQrs(all); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  // Sanitiza texto para uso em campos ZPL (remove ^ e ~)
  const zs = (s: string) => (s || "").replace(/[\^~]/g, "");

  // Gera ZPL adaptado ao DPI configurado (203 ou 300 DPI)
  // 203 DPI = 8 dots/mm → 100x50mm = 800x400 dots
  // 300 DPI = 11.81 dots/mm → 100x50mm ≈ 1181x591 dots
  const buildZpl = (d: EtiquetaData): string => {
    const qty = fmtBR(d.quantidade);
    const user = zs((d.usuario || "").split("@")[0]).substring(0, 22);
    const desc = zs(d.descricao || "").substring(0, 55);
    const processo = zs(d.processo || "").substring(0, 18);
    const msl = zs(d.msl || "1");
    const dataVenc = zs(d.dataVenc || "-");
    const pn = zs(d.partNumber);
    const qrIdData = `${pn};${d.quantidade};${zs(d.id)}`;
    // Escala todos os dots proporcionalmente ao DPI selecionado
    // 203 DPI = 8 dots/mm | 300 DPI = 11.81 dots/mm
    const r = printerDpi / 203;
    const s = (v: number) => Math.round(v * r);
    const pw = s(800);
    // Ajuste: aumenta altura para garantir borda inferior
    const ll = s(408); // era 400, agora 408 (aprox. +1mm)
    // Em 203 DPI: bordas mais espessas (3 dots) para peso visual equivalente a 300 DPI (2 dots)
    const bt = printerDpi >= 300 ? 2 : 3;
    // Módulo QR: 203 DPI usa módulo maior para melhor leitura
    const qrMod = printerDpi >= 300 ? 5 : 4;
    const qrModSm = printerDpi >= 300 ? 4 : 3;
    // Em 203 DPI, alarga levemente a fonte para peso visual mais próximo de 300 DPI
    const fw = (w: number) => printerDpi >= 300 ? s(w) : s(Math.round(w * 1.08));
    return [
      `~SD${printerDarkness}`,
      "^XA", "^CI28", "^MMT",
      `^PW${pw}`, `^LL${ll}`, "^LS0",
      `^PR${printSpeed},${printSpeed},${printSpeed}`,
      // borda externa
      `^FO0,0^GB${pw},${ll},${bt}^FS`,
      // linha header
      `^FO0,${s(52)}^GB${pw},${bt},${bt}^FS`,
      // header: grupoMultilaser
      `^FO${s(6)},${s(10)}^A0N,${s(22)},${fw(18)}^FDgrupo^FS`,
      `^FO${s(58)},${s(8)}^A0N,${s(30)},${fw(26)}^FDMultilaser^FS`,
      `^FO${s(200)},${s(12)}^FB${s(420)},1,0,C^A0N,${s(22)},${fw(18)}^FDETIQUETA DE IDENTIFICACAO DE PRODUTO^FS`,
      // borda coluna esquerda
      `^FO${s(168)},${s(52)}^GB${bt},${s(348)},${bt}^FS`,
      // QR ID (topo col esquerda)
      `^FO${s(30)},${s(72)}^BQN,2,${qrMod}^FDQA,${qrIdData}^FS`,
      // linha separadora
      `^FO0,${s(208)}^GB${s(168)},${bt},${bt}^FS`,
      // box DT VENC
      `^FO${s(12)},${s(214)}^GB${s(144)},${s(84)},${bt},B,4^FS`,
      `^FO${s(36)},${s(222)}^A0N,${s(20)},${fw(18)}^FDDT VENC.^FS`,
      `^FO${s(36)},${s(246)}^A0N,${s(26)},${fw(22)}^FD${dataVenc}^FS`,
      // linha separadora
      `^FO0,${s(306)}^GB${s(168)},${bt},${bt}^FS`,
      // box MSL
      `^FO${s(12)},${s(316)}^GB${s(144)},${s(60)},${bt},B,4^FS`,
      `^FO${s(28)},${s(330)}^A0N,${s(28)},${fw(24)}^FDMSL^FS`,
      `^FO${s(94)},${s(326)}^A0N,${s(36)},${fw(32)}^FD${msl}^FS`,
      // centro: Part Number
      `^FO${s(172)},${s(58)}^A0N,${s(20)},${fw(18)}^FDPART NUMBER:^FS`,
      `^FO${s(172)},${s(80)}^A0N,${s(54)},${fw(46)}^FD${pn}^FS`,
      `^FO${s(172)},${s(136)}^FB${s(454)},2,0,L^A0N,${s(18)},${fw(16)}^FD${desc}^FS`,
      `^FO${s(172)},${s(164)}^GB${s(456)},${bt},${bt}^FS`,
      // centro: Quantidade
      `^FO${s(172)},${s(170)}^A0N,${s(20)},${fw(18)}^FDQUANTIDADE:^FS`,
      `^FO${s(172)},${s(192)}^A0N,${s(56)},${fw(48)}^FD${qty}^FS`,
      `^FO${s(562)},${s(246)}^A0N,${s(20)},${fw(18)}^FDST^FS`,
      `^FO${s(172)},${s(260)}^GB${s(456)},${bt},${bt}^FS`,
      // centro: ID
      `^FO${s(172)},${s(266)}^A0N,${s(22)},${fw(20)}^FD* ID: ${zs(d.id)}^FS`,
      `^FO${s(172)},${s(290)}^GB${s(456)},${bt},${bt}^FS`,
      // centro: footer
      `^FO${s(172)},${s(296)}^A0N,${s(22)},${fw(20)}^FD${user}^FS`,
      `^FO${s(430)},${s(296)}^A0N,${s(22)},${fw(20)}^FD${zs(d.dataHora)}^FS`,
      // borda coluna direita
      `^FO${s(632)},${s(52)}^GB${bt},${s(348)},${bt}^FS`,
      // QR PN (topo col direita)
      `^FO${s(656)},${s(86)}^BQN,2,${qrModSm}^FDQA,${pn}^FS`,
      `^FO${s(632)},${s(216)}^GB${s(168)},${bt},${bt}^FS`,
      // QR QTD (meio col direita)
      `^FO${s(656)},${s(240)}^BQN,2,${qrModSm}^FDQA,${String(d.quantidade)}^FS`,
      `^FO${s(632)},${s(360)}^GB${s(168)},${bt},${bt}^FS`,
      // processo (rodapé col direita)
      ...(processo ? [`^FO${s(634)},${s(364)}^FB${s(162)},2,0,C^A0N,${s(20)},${fw(18)}^FD${processo}^FS`] : []),
      "^XZ",
    ].join("\n");
  };

  // Envia ZPL via agente local (TCP direto -> qualidade idêntica ao SAP)
  const sendViaAgent = async (zpl: string): Promise<boolean> => {
    if (!printerIp) return false;
    try {
      const res = await fetch("http://127.0.0.1:9200/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zpl, ip: printerIp, port: 9100 }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  // Envia ZPL via Zebra Browser Print (serviço local em 127.0.0.1:9100)
  const sendToZebraBrowserPrint = async (zpl: string): Promise<boolean> => {
    try {
      const res = await fetch("http://127.0.0.1:9100/available", { method: "GET" });
      if (!res.ok) return false;
      const json = await res.json();
      const printer = (json?.printer ?? [])[0];
      if (!printer) return false;
      const writeRes = await fetch("http://127.0.0.1:9100/write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device: printer, data: zpl }),
      });
      return writeRes.ok;
    } catch {
      return false;
    }
  };

  const handlePrint = async () => {
    if (!items.length || !qrs.length) return;

    // Zebra Browser Print
    if (printMode === "zebra-browserprint") {
      if (!(window as any).BrowserPrint) {
        alert("Zebra Browser Print is not available. Please install the driver or reload the page.");
        return;
      }
      const zpl = buildZpl(items[previewIdx]);
      (window as any).BrowserPrint.getDefaultDevice("printer", (printer: any) => {
        if (!printer) {
          alert("No Zebra printer found.");
          return;
        }
        printer.send(zpl, () => {
          onConfirmPrint();
        }, (err: any) => {
          alert("Failed to print on Zebra: " + err);
        });
      }, (err: any) => {
        alert("Error finding Zebra printer: " + err);
      });
      return;
    }

    // Windows/Driver (default)
    const w = window.open("", "_blank", "width=440,height=260");
    if (!w) return;
    const pagesHtml = items.map((d, i) => {
      const qr = qrs[i] ?? {} as QRSet;
      return `<div class="sheet"><div class="page">
        <div class='header'>
          <div class='header-left'><span class='brand-thin'>grupo</span><span class='brand-bold'>Multilaser</span></div>
          <div class='header-vsep'></div>
          <div class='header-title'>ETIQUETA DE IDENTIFICAÇÃO DE PRODUTO</div>
          <div></div>
        </div>
        <div class='body'>
          <div class='col-left'>
            <div class='qr-id'>${qr.id ? `<img src="${qr.id}" alt='' />` : ""}<div class='qr-id-sep'></div></div>
            <div class='dt-venc'>
              <div class='dt-venc-box'>
                <div class='dt-label'>DT VENC.</div>
                <div class='dt-val'>${d.dataVenc || "-"}</div>
              </div>
            </div>
            <div class='msl-wrap'>
              <div class='msl-box'><span class='msl-l'>MSL</span><span class='msl-v'>${d.msl || "1"}</span></div>
            </div>
          </div>
          <div class='col-center'>
            <div class='pn-area'>
              <div class='lbl'>Part Number:</div>
              <div class='pn-value'>${d.partNumber}</div>
              <div class='desc'>${d.descricao}</div>
              <div class='pn-sep'></div>
            </div>
            <div class='qtd-area'>
              <div class='lbl'>Quantidade:</div>
              <div class='qtd-row'><div class='qtd-value'>${fmtBR(d.quantidade)}</div><div class='qtd-unit'>ST</div></div>
              <div class='id-row'>▤ ID: ${d.id}</div>
            </div>
            <div class='footer-row'><div>${(d.usuario || "").split("@")[0]}</div><div>${d.dataHora}</div></div>
          </div>
          <div class='col-right'>
            <div class='qr-pn'>${qr.pn ? `<img src="${qr.pn}" alt='' />` : ""}<div class='qr-pn-sep'></div></div>
            <div class='qr-qtd'>${qr.qtd ? `<img src="${qr.qtd}" alt='' />` : ""}</div>
            <div class='processo'>${d.processo ? `<div class='processo-text'>${d.processo}</div>` : ""}</div>
          </div>
        </div>
      </div></div>`;
    }).join("\n");
    w.document.write(`<!doctype html><html><head><meta charset='utf-8'/><title>Etiquetas (${items.length})</title></head><body>${pagesHtml}<script>window.onload=function(){window.focus();window.print();setTimeout(function(){window.close();},300);};</script></body></html>`);
    w.document.close();
    setTimeout(() => onConfirmPrint(), 400);
  };

  if (!items.length) return null;

  // 100x50 mm @ 4px/mm = 400x200
  const W = 400, H = 200;

  const renderEtq = (d: EtiquetaData, qr?: QRSet) => (
    <div
      className="etq-wrap"
      style={{
        width: `${W}px`,
        height: `${H}px`,
        background: "#fff",
        color: "#000",
        fontFamily: "Helvetica, Arial, sans-serif",
        display: "grid",
        gridTemplateRows: "26px 1fr",
        border: "1px solid #000",
        borderRadius: 4,
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      {/* ===== Header ===== */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "84px 1px 1fr 76px",
          alignItems: "center",
          background: "#fff",
          borderBottom: "1px solid #000",
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "1px",
        }}
      >
        <div style={{ fontSize: "8px", letterSpacing: 0, padding: "0 1px", display: "flex", alignItems: "center", overflow: "hidden", whiteSpace: "nowrap" }}>
          <span style={{ fontWeight: 400 }}>grupo</span>
          <span style={{ fontWeight: 900 }}>Multilaser</span>
        </div>
        <div style={{ width: "1px", background: "transparent", alignSelf: "stretch", margin: "3px 0" }} />
        <div style={{ textAlign: "center", padding: "0 4px", whiteSpace: "nowrap", overflow: "hidden", fontSize: "10px", fontWeight: 700, letterSpacing: "0", minWidth: 0 }}>ETIQUETA DE IDENTIFICAÇÃO DE PRODUTO</div>
        <div />
      </div>

      {/* ===== Body ===== */}
      <div style={{ display: "grid", gridTemplateColumns: "84px 1fr 76px", height: "100%" }}>
        {/* Coluna esquerda */}
        <div style={{ borderRight: "1px solid #000", display: "grid", gridTemplateRows: "72px 46px 1fr", overflow: "hidden" }}>
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4px" }}>
            {qr?.id && <img src={qr.id} alt="" style={{ width: 56, height: 56, display: "block" }} />}
            <div style={{ position: "absolute", left: 4, right: 4, bottom: 0, borderBottom: "1px solid #000" }} />
          </div>
          <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 2px" }}>
            <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, border: "1px solid #000", borderRadius: 5, padding: "2px 4px", lineHeight: 1, width: 72, boxSizing: "border-box" }}>
              <div style={{ fontSize: "7px", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 2 }}>
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                DT VENC.
              </div>
              <div style={{ fontSize: "9px", fontWeight: 700 }}>{d.dataVenc || "-"}</div>
            </div>
            <div style={{ position: "absolute", left: 4, right: 4, bottom: 0, borderBottom: "1px solid #000" }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "0 2px" }}>
            <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, border: "1px solid #000", borderRadius: 5, padding: "3px 8px", lineHeight: 1, width: 72, boxSizing: "border-box" }}>
              <span style={{ fontSize: "10px", fontWeight: 700 }}>MSL</span>
              <span style={{ fontSize: "13px", fontWeight: 800 }}>{d.msl || "1"}</span>
            </div>
          </div>
        </div>

        {/* Coluna centro */}
        <div style={{ display: "grid", gridTemplateRows: "72px 1fr 22px" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start", padding: "2px 5px 0" }}>
            <div style={{ fontSize: "10px", letterSpacing: "1.5px", textAlign: "left" }}>Part Number:</div>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "flex-start" }}>
              <div style={{ fontSize: "20px", fontFamily: "'Roboto Condensed', Arial Narrow, Arial, sans-serif", fontWeight: 900, lineHeight: 1, textAlign: "left" }}>{d.partNumber}</div>
            </div>
            <div style={{ fontSize: "12px", fontWeight: 300, fontFamily: "'Roboto', 'Arial', sans-serif", color: "#000", textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", paddingBottom: 2, letterSpacing: "0.5px" }}>{d.descricao}</div>
            <div style={{ borderBottom: "1px solid #000", marginLeft: 2, marginRight: 6 }} />
          </div>
          <div style={{ display: "grid", gridTemplateRows: "auto 1fr auto", padding: "2px 5px" }}>
            <div style={{ fontSize: "10px", letterSpacing: "1.5px", textAlign: "left" }}>Quantidade:</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", borderBottom: "1px solid #000", marginRight: 5, marginLeft: 2 }}>
              <div style={{ fontSize: "22px", fontFamily: "'Roboto Condensed', Arial Narrow, Arial, sans-serif", fontWeight: 900, lineHeight: 1, textAlign: "left" }}>{fmtBR(d.quantidade)}</div>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#000", alignSelf: "flex-end", paddingBottom: 2, marginLeft: "auto" }}>ST</div>
            </div>
            <div style={{ fontWeight: 700, fontSize: "9px", textAlign: "left", paddingTop: 2, paddingBottom: 2, borderBottom: "1px solid #000", marginRight: 5, marginLeft: 2 }}>▤ ID: {d.id}</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", padding: "0 5px", fontSize: "9px", fontWeight: 400, color: "#000", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="#000" style={{ display: "block", flexShrink: 0 }}><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
              {(d.usuario || "").split("@")[0]}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2" style={{ display: "block", flexShrink: 0 }}><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              {d.dataHora}
            </div>
          </div>
        </div>

        {/* Coluna direita */}
        <div style={{ borderLeft: "1px solid #000", display: "grid", gridTemplateRows: "72px 1fr 22px" }}>
          <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "flex-end", padding: "2px 10px 2px 2px", overflow: "hidden" }}>
            {qr?.pn && <img src={qr.pn} alt="" style={{ width: 48, height: 48, display: "block", objectFit: "contain", flex: "0 0 auto" }} />}
            <div style={{ position: "absolute", bottom: 0, left: 4, right: 4, borderBottom: "1px solid #000" }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", borderBottom: "1px solid #000", padding: "2px 10px 2px 2px", overflow: "hidden" }}>
            {qr?.qtd && <img src={qr.qtd} alt="" style={{ width: 48, height: 48, display: "block", objectFit: "contain", flex: "0 0 auto" }} />}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            {d.processo ? (
              <div style={{ fontSize: "9px", fontWeight: 400, color: "#000", lineHeight: 1.05, textAlign: "center" }}>
                {d.processo}
            </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );

  const cur = items[Math.min(previewIdx, items.length - 1)];
  const curQr = qrs[Math.min(previewIdx, qrs.length - 1)];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onCancel(); onOpenChange(v); }}>
      <DialogContent className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Pré-visualização da Etiqueta (100×50 mm)
            {items.length > 1 && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {previewIdx + 1} / {items.length}
              </span>
            )}
            {printerIp && (
              <span className="ml-1 text-xs font-normal px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                {currentProfile.name || printerIp} · {printerDpi} DPI · {printSpeed} ips
              </span>
            )}
            <button
              title="Configurar impressoras"
              onClick={() => { setPrinterIpInput(printerIp); setShowIpConfig((v) => !v); }}
              className="ml-auto p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            >
              <Settings className="h-4 w-4" />
            </button>
          </DialogTitle>
          {showIpConfig && (
            <div className="flex flex-col gap-2 pt-1 border rounded-md p-2 bg-muted/30">
              {/* Seletor de impressora salva */}
              {Object.keys(profiles).length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-xs text-muted-foreground font-medium mr-1">Impressoras:</span>
                  {(Object.entries(profiles) as [string, PrinterProfile][]).map(([ip, prof]) => (
                    <button
                      key={ip}
                      onClick={() => {
                        setPrinterIp(ip);
                        setPrinterIpInput(ip);
                        localStorage.setItem("zebra_printer_ip", ip);
                      }}
                      className={`px-2 py-0.5 rounded border text-xs font-semibold transition-colors ${
                        printerIp === ip ? "bg-orange-500 text-white border-orange-500" : "border-border text-muted-foreground hover:border-foreground"
                      }`}
                    >{prof.name || ip} ({prof.dpi} DPI)</button>
                  ))}
                </div>
              )}
              {/* IP + Nome */}
              <div className="flex items-center gap-2">
                <Input
                  className="h-8 text-sm"
                  placeholder="IP (ex: 10.70.16.27)"
                  value={printerIpInput}
                  onChange={(e) => setPrinterIpInput(e.target.value)}
                />
                <Input
                  className="h-8 text-sm w-28"
                  placeholder="Nome (ex: ZT410)"
                  value={currentProfile.name}
                  onChange={(e) => updateProfile(printerIpInput.trim() || printerIp, { name: e.target.value })}
                />
                <Button size="sm" className="h-8" onClick={() => {
                  const v = printerIpInput.trim();
                  if (!v) return;
                  setPrinterIp(v);
                  localStorage.setItem("zebra_printer_ip", v);
                  updateProfile(v, {});
                  setShowIpConfig(false);
                }}>OK</Button>
              </div>
              {/* DPI / Velocidade / Escuridão */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="text-muted-foreground font-medium">DPI:</span>
                {([203, 300] as const).map((dpi) => (
                  <button key={dpi}
                    onClick={() => updateProfile(printerIp, { dpi })}
                    className={`px-2 py-0.5 rounded border font-semibold transition-colors ${
                      printerDpi === dpi ? "bg-orange-500 text-white border-orange-500" : "border-border text-muted-foreground hover:border-foreground"
                    }`}
                  >{dpi}</button>
                ))}
                <span className="text-muted-foreground font-medium ml-2">Vel:</span>
                {([2, 3, 4, 6] as const).map((sp) => (
                  <button key={sp}
                    onClick={() => updateProfile(printerIp, { speed: sp })}
                    className={`px-2 py-0.5 rounded border font-semibold transition-colors ${
                      printSpeed === sp ? "bg-orange-500 text-white border-orange-500" : "border-border text-muted-foreground hover:border-foreground"
                    }`}
                  >{sp} ips</button>
                ))}
                <span className="text-muted-foreground font-medium ml-2">Escuridão:</span>
                <input type="number" min={1} max={30}
                  className="w-12 h-6 border rounded text-xs text-center bg-background"
                  value={printerDarkness}
                  onChange={(e) => updateProfile(printerIp, { darkness: Math.min(30, Math.max(1, Number(e.target.value))) })}
                />
              </div>
            </div>
          )}
        </DialogHeader>

        <div className="flex justify-center bg-muted/40 p-3 rounded-md">
          {/* Preview espelha exatamente o print: mesmo scale(0.94) aplicado na impressão */}
          <div style={{ width: W, height: H, display: "flex", alignItems: "flex-start", justifyContent: "center", background: "#fff", border: "1px dashed hsl(var(--border))" }}>
            <div style={{ transform: "scale(0.94)", transformOrigin: "top center" }}>
              {renderEtq(cur, curQr)}
            </div>
          </div>
        </div>

        {items.length > 1 && (
          <div className="flex items-center justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))} disabled={previewIdx === 0}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs text-muted-foreground tabular-nums">Etiqueta {previewIdx + 1} de {items.length}</span>
            <Button variant="outline" size="sm" onClick={() => setPreviewIdx((i) => Math.min(items.length - 1, i + 1))} disabled={previewIdx >= items.length - 1}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Área oculta com TODAS as etiquetas para impressão */}
        <div style={{ position: "absolute", left: -99999, top: -99999 }}>
          <div ref={printAreaRef}>
            {items.map((d, i) => (
              <div key={d.id + i} className="etq-page">{renderEtq(d, qrs[i])}</div>
            ))}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancel}>
            <X className="h-4 w-4 mr-2" /> Cancelar
          </Button>
          <Button autoFocus onClick={handlePrint} className="bg-orange-500 hover:bg-orange-600 text-white">
            <Printer className="h-4 w-4 mr-2" /> Imprimir {items.length > 1 ? `${items.length} etiquetas` : "e gravar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
