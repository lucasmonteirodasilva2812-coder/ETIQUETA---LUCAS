// Adapter para Zebra Browser Print
import { PrintConfig, PrintPayload } from './types';
declare const BrowserPrint: any;

export class BrowserPrintAdapter {
  constructor(private config: PrintConfig) {}

  async print(payload: PrintPayload) {
    return new Promise((resolve, reject) => {
      if (!window.BrowserPrint) return reject('BrowserPrint SDK não carregado');
      BrowserPrint.getDefaultDevice('printer', (device: any) => {
        device.send(payload.zpl, (res: any) => resolve(res), (err: any) => reject(err));
      }, reject);
    });
  }
}
