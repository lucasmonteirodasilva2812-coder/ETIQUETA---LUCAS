import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import Login from "./pages/Login.tsx";
import ForgotPassword from "./pages/ForgotPassword.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import NotFound from "./pages/NotFound.tsx";
import { AuthProvider } from "./contexts/AuthContext";
import AppLayout from "./components/app/AppLayout";
import Recebimento from "./pages/app/Recebimento";
import Workflow from "./pages/app/Workflow";
import Conferencia from "./pages/app/Conferencia";
import Divergencias from "./pages/app/Divergencias";
import ProcessosConferidos from "./pages/app/ProcessosConferidos";
import VisaoDetalhada from "./pages/app/VisaoDetalhada";
import Configuracoes from "./pages/app/Configuracoes";
import Identificacao from "./pages/app/Identificacao";
import Base from "./pages/app/Base";
import HistoricoEtiquetas from "./pages/app/HistoricoEtiquetas";

const queryClient = new QueryClient();

const normalizeDirectRouteForHashRouter = () => {
  if (typeof window === "undefined") return;

  const { pathname, search, hash } = window.location;
  const isAppRoute = pathname === "/app" || pathname.startsWith("/app/");
  const isPublicRoute = ["/login", "/forgot-password", "/reset-password"].includes(pathname);

  if (!hash && (isAppRoute || isPublicRoute)) {
    window.history.replaceState(null, "", `/#${pathname}${search}`);
  }
};

normalizeDirectRouteForHashRouter();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <HashRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<Identificacao />} />
              <Route path="identificacao" element={<Identificacao />} />
              <Route path="base" element={<Base />} />
              <Route path="historico" element={<HistoricoEtiquetas />} />
              <Route path="configuracoes" element={<Configuracoes />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </HashRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
