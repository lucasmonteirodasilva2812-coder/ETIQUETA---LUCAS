// Adapter para impressão Windows
import { PrintConfig, PrintPayload } from './types';

export class WindowsPrintAdapter {
  constructor(private config: PrintConfig) {}

  async print(payload: PrintPayload) {
    // Renderiza HTML e chama window.print()
    const printWindow = window.open('', '_blank', 'width=400,height=600');
    if (!printWindow) throw new Error('Não foi possível abrir janela de impressão');
    printWindow.document.write(payload.html || '');
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
    return true;
  }
}
