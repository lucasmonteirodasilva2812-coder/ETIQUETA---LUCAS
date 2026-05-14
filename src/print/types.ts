// Tipos e configurações
export type PrintMode = 'zebra-tcp' | 'windows' | 'browser-print';

export interface PrintConfig {
  defaultMode: PrintMode;
  zebraIp?: string;
  zebraPort?: number;
  zebraAgentUrl?: string;
  dpi: number;
  width: number;
  height: number;
  margin?: number;
}

export interface PrintPayload {
  zpl?: string;
  html?: string;
  data?: any;
}
