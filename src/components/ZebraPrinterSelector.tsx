import { useBrowserPrint } from "../hooks/useBrowserPrint";

export function ZebraPrinterSelector() {
  const {
    printers,
    selected,
    selectPrinter,
    loading,
    error,
    refreshPrinters,
  } = useBrowserPrint();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium">Impressora Zebra:</span>
        {loading && <span className="text-xs">Carregando...</span>}
        <button onClick={refreshPrinters} className="text-xs underline">Atualizar</button>
      </div>
      {error && <div className="text-xs text-red-500">{error}</div>}
      <select
        className="border rounded px-2 py-1 text-xs"
        value={selected}
        onChange={e => selectPrinter(e.target.value)}
      >
        <option value="">Selecione a impressora</option>
        {printers.map((p) => (
          <option key={p.name} value={p.name}>{p.name}</option>
        ))}
      </select>
    </div>
  );
}
