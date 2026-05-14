# Sistema de Impressão Zebra/Windows

## Modos suportados

1. **Zebra TCP/ZPL**
   - Geração de etiquetas em ZPL
   - Envio via TCP/IP (porta 9100) usando agente Node.js (`print-agent/zebra-agent.js`)
   - Compatível Zebra ZD220/ZT410
   - Impressão silenciosa

2. **Windows/Driver**
   - Impressão via `window.print()`
   - Compatível com qualquer impressora instalada

3. **Zebra Browser Print**
   - Integração com SDK oficial Zebra Browser Print (`public/browserprint.js`)
   - Detecção automática de impressoras Zebra
   - Envio direto de ZPL

## Arquitetura

- `src/print/PrintService.ts` — Serviço central de impressão
- `src/print/ZebraTcpAdapter.ts` — Adapter TCP/ZPL
- `src/print/WindowsPrintAdapter.ts` — Adapter impressão Windows
- `src/print/BrowserPrintAdapter.ts` — Adapter Browser Print
- `src/print/zplGenerator.ts` — Geração de ZPL
- `src/print/types.ts` — Tipos e contratos
- `src/print/printerConfig.ts` — Configuração centralizada
- `print-agent/zebra-agent.js` — Agente Node.js para envio TCP
- `public/browserprint.js` — SDK Browser Print (baixar oficial)

## Como usar

1. **Agente Node.js**
   - Rode `npm install express body-parser` em `print-agent/`
   - Execute `node zebra-agent.js`
   - Configure IP da impressora Zebra em `printerConfig.ts`

2. **Browser Print**
   - Baixe e coloque o SDK oficial em `public/browserprint.js`
   - Inclua `<script src="/browserprint.js"></script>` no `index.html`

3. **Uso no app**
   - Importe e use `PrintService` e `generateZPL`
   - Configure modo de impressão e dados conforme necessidade

## Observações
- Não altera layout, telas ou componentes visuais
- Arquitetura modular e limpa
- Fallback automático entre modos
- Compatível Zebra ZD220/ZT410
