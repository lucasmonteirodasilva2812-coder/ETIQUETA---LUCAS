// Função utilitária para gerar ZPL para etiquetas Zebra
// Personalize conforme o layout da sua etiqueta

// Função utilitária para gerar ZPL para etiquetas Zebra (layout avançado)
import type { EtiquetaData } from "../components/EtiquetaZebra";

export function gerarEtiquetaZPL(d: EtiquetaData, printerDpi: 203 | 300 = 203, printerDarkness = 27, printSpeed = 2): string {
  const zs = (s: string) => (s || "").replace(/[\^~]/g, "");
  const fmtBR = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const qty = fmtBR(d.quantidade);
  const user = zs((d.usuario || "").split("@")[0]).substring(0, 22);
  const desc = zs(d.descricao || "").substring(0, 55);
  const processo = zs(d.processo || "").substring(0, 18);
  const msl = zs(d.msl || "1");
  const dataVenc = zs(d.dataVenc || "-");
  const pn = zs(d.partNumber);
  const qrIdData = `${pn};${d.quantidade};${zs(d.id)}`;
  const r = printerDpi / 203;
  const s = (v: number) => Math.round(v * r);
  const pw = s(800);
  const ll = s(400);
  const bt = printerDpi >= 300 ? 2 : 3;
  const qrMod = printerDpi >= 300 ? 5 : 4;
  const qrModSm = printerDpi >= 300 ? 4 : 3;
  const fw = (w: number) => printerDpi >= 300 ? s(w) : s(Math.round(w * 1.08));
  return [
    `~SD${printerDarkness}`,
    "^XA", "^CI28", "^MMT",
    `^PW${pw}`, `^LL${ll}`, "^LS0",
    `^PR${printSpeed},${printSpeed},${printSpeed}`,
    `^FO0,0^GB${pw},${ll},${bt}^FS`,
    `^FO0,${s(52)}^GB${pw},${bt},${bt}^FS`,
    `^FO${s(6)},${s(10)}^A0N,${s(22)},${fw(18)}^FDgrupo^FS`,
    `^FO${s(58)},${s(8)}^A0N,${s(30)},${fw(26)}^FDMultilaser^FS`,
    `^FO${s(200)},${s(12)}^FB${s(420)},1,0,C^A0N,${s(22)},${fw(18)}^FDETIQUETA DE IDENTIFICACAO DE PRODUTO^FS`,
    `^FO${s(168)},${s(52)}^GB${bt},${s(348)},${bt}^FS`,
    `^FO${s(30)},${s(72)}^BQN,2,${qrMod}^FDQA,${qrIdData}^FS`,
    `^FO0,${s(208)}^GB${s(168)},${bt},${bt}^FS`,
    `^FO${s(12)},${s(214)}^GB${s(144)},${s(84)},${bt},B,4^FS`,
    `^FO${s(36)},${s(222)}^A0N,${s(20)},${fw(18)}^FDDT VENC.^FS`,
    `^FO${s(36)},${s(246)}^A0N,${s(26)},${fw(22)}^FD${dataVenc}^FS`,
    `^FO0,${s(306)}^GB${s(168)},${bt},${bt}^FS`,
    `^FO${s(12)},${s(316)}^GB${s(144)},${s(60)},${bt},B,4^FS`,
    `^FO${s(28)},${s(330)}^A0N,${s(28)},${fw(24)}^FDMSL^FS`,
    `^FO${s(94)},${s(326)}^A0N,${s(36)},${fw(32)}^FD${msl}^FS`,
    `^FO${s(172)},${s(58)}^A0N,${s(20)},${fw(18)}^FDPART NUMBER:^FS`,
    `^FO${s(172)},${s(80)}^A0N,${s(54)},${fw(46)}^FD${pn}^FS`,
    `^FO${s(172)},${s(136)}^FB${s(454)},2,0,L^A0N,${s(18)},${fw(16)}^FD${desc}^FS`,
    `^FO${s(172)},${s(164)}^GB${s(456)},${bt},${bt}^FS`,
    `^FO${s(172)},${s(170)}^A0N,${s(20)},${fw(18)}^FDQUANTIDADE:^FS`,
    `^FO${s(172)},${s(192)}^A0N,${s(56)},${fw(48)}^FD${qty}^FS`,
    `^FO${s(562)},${s(246)}^A0N,${s(20)},${fw(18)}^FDST^FS`,
    `^FO${s(172)},${s(260)}^GB${s(456)},${bt},${bt}^FS`,
    `^FO${s(172)},${s(266)}^A0N,${s(22)},${fw(20)}^FD* ID: ${zs(d.id)}^FS`,
    `^FO${s(172)},${s(290)}^GB${s(456)},${bt},${bt}^FS`,
    `^FO${s(172)},${s(296)}^A0N,${s(22)},${fw(20)}^FD${user}^FS`,
    `^FO${s(430)},${s(296)}^A0N,${s(22)},${fw(20)}^FD${zs(d.dataHora)}^FS`,
    `^FO${s(632)},${s(52)}^GB${bt},${s(348)},${bt}^FS`,
    `^FO${s(656)},${s(86)}^BQN,2,${qrModSm}^FDQA,${pn}^FS`,
    `^FO${s(632)},${s(216)}^GB${s(168)},${bt},${bt}^FS`,
    `^FO${s(656)},${s(240)}^BQN,2,${qrModSm}^FDQA,${String(d.quantidade)}^FS`,
    `^FO${s(632)},${s(360)}^GB${s(168)},${bt},${bt}^FS`,
    ...(processo ? [`^FO${s(634)},${s(364)}^FB${s(162)},2,0,C^A0N,${s(20)},${fw(18)}^FD${processo}^FS`] : []),
    "^XZ",
  ].join("\n");
}
