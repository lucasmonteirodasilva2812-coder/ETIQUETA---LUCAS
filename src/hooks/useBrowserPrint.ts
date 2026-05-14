import { useEffect, useState, useCallback } from "react";
import { loadBrowserPrintScript } from "../lib/browserprint";

export interface ZebraPrinter {
  name: string;
  connection: string;
  deviceType: string;
  send: (zpl: string, cb?: (res: any) => void) => void;
}


export function useBrowserPrint(printMode?: string) {
  const [printers, setPrinters] = useState<ZebraPrinter[]>([]);
  const [selected, setSelected] = useState<string>(() => localStorage.getItem("zebra_printer") || "");
  const [printerObj, setPrinterObj] = useState<ZebraPrinter | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Carrega o SDK e busca impressoras
  const refreshPrinters = useCallback(async () => {
    if (printMode !== 'zebra-browserprint') return;
    setLoading(true);
    setError(null);
    try {
      await loadBrowserPrintScript();
      if (!window.BrowserPrint) throw new Error('BrowserPrint SDK não carregado.');
      window.BrowserPrint.getPrinters((list: any[]) => {
        setPrinters(list || []);
        if (list && list.length > 0) {
          const sel = selected || list[0].name;
          setSelected(sel);
          localStorage.setItem("zebra_printer", sel);
          const found = list.find((p) => p.name === sel);
          setPrinterObj(found || null);
        } else {
          setPrinterObj(null);
        }
        setLoading(false);
      }, (err: any) => {
        setError("Nenhuma impressora Zebra encontrada.");
        setPrinters([]);
        setPrinterObj(null);
        setLoading(false);
      }, "zebra");
    } catch (e: any) {
      setError(e.message || "Erro ao carregar BrowserPrint");
      setPrinters([]);
      setPrinterObj(null);
      setLoading(false);
    }
  }, [selected, printMode]);

  useEffect(() => {
    refreshPrinters();
    // eslint-disable-next-line
  }, []);

  // Troca impressora
  const selectPrinter = (name: string) => {
    setSelected(name);
    localStorage.setItem("zebra_printer_name", name);
    const found = printers.find((p) => p.name === name);
    setPrinterObj(found || null);
  };

  // Envia ZPL
  const sendZpl = (zpl: string, cb?: (res: any) => void) => {
    if (printerObj) {
      printerObj.send(zpl, cb);
    } else {
      setError("Nenhuma impressora Zebra selecionada.");
    }
  };

  return {
    printers,
    selected,
    printerObj,
    loading,
    error,
    refreshPrinters,
    selectPrinter,
    sendZpl,
  };
}
