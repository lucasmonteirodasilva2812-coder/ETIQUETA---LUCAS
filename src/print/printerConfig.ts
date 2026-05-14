// Configuração centralizada de impressoras
import { PrintConfig } from './types';

export const printerConfig: PrintConfig = {
  defaultMode: 'zebra-tcp',
  zebraIp: '192.168.0.100', // Exemplo
  zebraPort: 9100,
  zebraAgentUrl: 'http://localhost:3001/print',
  dpi: 203,
  width: 800,
  height: 600,
  margin: 0,
};
