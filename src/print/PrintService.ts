// Serviço de transporte de impressão
// Salva e recupera IP da impressora Zebra no localStorage
export function setZebraPrinterIp(ip: string) {
  localStorage.setItem('zebra_printer_ip', ip);
}

export function getZebraPrinterIp(): string | null {
  return localStorage.getItem('zebra_printer_ip');
}

// Envia ZPL para agente local Zebra TCP
export async function printViaZebraTCP({ zpl, ip, port = 9100, agentUrl = 'http://localhost:9200/print' }: { zpl: string, ip?: string, port?: number, agentUrl?: string }) {
  const zebraIp = ip || getZebraPrinterIp();
  if (!zebraIp) throw new Error('IP da impressora Zebra não configurado');
  const res = await fetch(agentUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ IP: zebraIp, Porta: port, ZPL: zpl })
  });
  if (!res.ok) throw new Error('Falha ao enviar para impressora Zebra');
  return true;
}

export async function printViaBrowserPrint({ zpl }: { zpl: string }) {
  return new Promise((resolve, reject) => {
    if (!window.BrowserPrint) return reject('BrowserPrint SDK não carregado');
    window.BrowserPrint.getDefaultDevice('printer', (device: any) => {
      device.send(zpl, (res: any) => resolve(res), (err: any) => reject(err));
    }, reject);
  });
}

export async function printViaWindows({ html }: { html: string }) {
  const printWindow = window.open('', '_blank', 'width=800,height=600');
  if (!printWindow) throw new Error('Não foi possível abrir janela de impressão');
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  printWindow.close();
  return true;
}// Serviço central de impressão
import { ZebraTcpAdapter } from './ZebraTcpAdapter';
import { WindowsPrintAdapter } from './WindowsPrintAdapter';
import { BrowserPrintAdapter } from './BrowserPrintAdapter';
import { PrintConfig, PrintMode, PrintPayload } from './types';

export class PrintService {
  private config: PrintConfig;
  private zebraTcp: ZebraTcpAdapter;
  private windows: WindowsPrintAdapter;
  private browserPrint: BrowserPrintAdapter;

  constructor(config: PrintConfig) {
    this.config = config;
    this.zebraTcp = new ZebraTcpAdapter(config);
    this.windows = new WindowsPrintAdapter(config);
    this.browserPrint = new BrowserPrintAdapter(config);
  }

  async print(payload: PrintPayload, mode?: PrintMode) {
    const selectedMode = mode || this.config.defaultMode;
    try {
      switch (selectedMode) {
        case 'zebra-tcp':
          return await this.zebraTcp.print(payload);
        case 'windows':
          return await this.windows.print(payload);
        case 'browser-print':
          return await this.browserPrint.print(payload);
        default:
          throw new Error('Modo de impressão não suportado');
      }
    } catch (e) {
      // Fallback automático
      if (selectedMode !== 'windows') {
        try {
          return await this.windows.print(payload);
        } catch {}
      }
      throw e;
    }
  }
}
