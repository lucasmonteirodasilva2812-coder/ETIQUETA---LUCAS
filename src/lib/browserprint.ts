// Carregamento dinâmico do BrowserPrint SDK
export function loadBrowserPrintScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.BrowserPrint) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = '/browserprint.js'; // Corrigido para servir localmente
    script.async = true;
    script.onload = () => {
      if (window.BrowserPrint) resolve();
      else reject(new Error('BrowserPrint SDK não carregado.'));
    };
    script.onerror = () => reject(new Error('Falha ao carregar BrowserPrint.js'));
    document.body.appendChild(script);
  });
}

declare global {
  interface Window {
    BrowserPrint?: any;
  }
}
