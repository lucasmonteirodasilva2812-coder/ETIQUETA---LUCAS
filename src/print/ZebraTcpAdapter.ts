// Adapter para envio TCP/ZPL
import { PrintConfig, PrintPayload } from './types';

export class ZebraTcpAdapter {
  constructor(private config: PrintConfig) {}

  async print(payload: PrintPayload) {
    // Gera ZPL
    const zpl = payload.zpl || '';
    // Envia para agente local Node.js
    const res = await fetch(this.config.zebraAgentUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zpl, ip: this.config.zebraIp, port: this.config.zebraPort || 9100 })
    });
    if (!res.ok) throw new Error('Falha ao enviar para impressora Zebra');
    return true;
  }
}
