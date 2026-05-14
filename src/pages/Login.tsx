import { useState, FormEvent } from "react";
import { Navigate, Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAppSettings } from "@/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, PackageCheck, CheckCircle2, Package, ClipboardList, Box, ScanBarcode, Truck, Warehouse } from "lucide-react";

export default function Login() {
  const { user, loading: authLoading, signIn } = useAuth();
  const { settings } = useAppSettings();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && user) return <Navigate to="/app" replace />;

  const usernameToEmail = (u: string) => {
    const v = u.trim().toLowerCase();
    return v.includes("@") ? v : `${v}@app.local`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signIn(usernameToEmail(username), password);
    setSubmitting(false);
    if (error) {
      toast.error("Falha no login", { description: error });
    } else {
      toast.success("Bem-vindo!");
      navigate("/app", { replace: true });
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden">

      {/* ── FUNDO GERADO EM CÓDIGO ── */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(135deg, #020817 0%, #050f2e 40%, #041230 70%, #020817 100%)",
        }}
      />

      {/* Grade perspectiva (piso de armazém) */}
      <svg className="absolute inset-0 w-full h-full opacity-20" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#3b82f6" strokeWidth="0.5" />
          </pattern>
          <radialGradient id="gridFade" cx="50%" cy="100%" r="70%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="gridMask">
            <rect width="100%" height="100%" fill="url(#gridFade)" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" mask="url(#gridMask)" />
      </svg>

      {/* Círculo de luz neon central */}
      <div
        className="absolute"
        style={{
          top: "50%", left: "50%",
          transform: "translate(-50%, -50%)",
          width: "600px", height: "600px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(59,130,246,0.18) 0%, transparent 70%)",
          boxShadow: "0 0 120px 40px rgba(59,130,246,0.12)",
        }}
      />

      {/* Anel neon externo */}
      <div
        className="absolute"
        style={{
          top: "50%", left: "50%",
          transform: "translate(-50%, -50%)",
          width: "520px", height: "520px",
          borderRadius: "50%",
          border: "2px solid rgba(59,130,246,0.35)",
          boxShadow: "0 0 24px 4px rgba(59,130,246,0.25), inset 0 0 24px 4px rgba(59,130,246,0.1)",
        }}
      />
      {/* Anel neon interno */}
      <div
        className="absolute"
        style={{
          top: "50%", left: "50%",
          transform: "translate(-50%, -50%)",
          width: "380px", height: "380px",
          borderRadius: "50%",
          border: "1px solid rgba(59,130,246,0.2)",
        }}
      />

      {/* Ícones flutuantes de logística */}
      <div className="absolute top-[12%] left-[8%] text-blue-400/30 hidden lg:block" style={{ filter: "drop-shadow(0 0 12px #3b82f6)" }}>
        <Box size={72} />
      </div>
      <div className="absolute top-[10%] right-[7%] text-blue-400/25 hidden lg:block" style={{ filter: "drop-shadow(0 0 10px #3b82f6)" }}>
        <ClipboardList size={64} />
      </div>
      <div className="absolute bottom-[14%] left-[6%] text-blue-500/20 hidden lg:block" style={{ filter: "drop-shadow(0 0 8px #3b82f6)" }}>
        <Truck size={56} />
      </div>
      <div className="absolute bottom-[12%] right-[8%] text-blue-400/20 hidden lg:block" style={{ filter: "drop-shadow(0 0 8px #3b82f6)" }}>
        <ScanBarcode size={60} />
      </div>
      <div className="absolute top-[45%] left-[3%] text-blue-300/15 hidden xl:block">
        <Warehouse size={48} />
      </div>

      {/* Caixas estilizadas (decorativo) */}
      {[
        { w: 54, h: 44, top: "62%", left: "15%", op: 0.18 },
        { w: 40, h: 32, top: "68%", left: "22%", op: 0.12 },
        { w: 48, h: 38, top: "65%", right: "17%", op: 0.15 },
        { w: 36, h: 28, top: "72%", right: "24%", op: 0.1 },
      ].map((b, i) => (
        <svg
          key={i}
          className="absolute hidden lg:block"
          style={{ top: b.top, left: b.left, right: (b as any).right, opacity: b.op, filter: "drop-shadow(0 0 6px #3b82f6)" }}
          width={b.w} height={b.h} viewBox="0 0 54 44"
        >
          <polygon points="27,2 52,14 52,36 27,48 2,36 2,14" fill="none" stroke="#3b82f6" strokeWidth="1.2" />
          <line x1="27" y1="2" x2="27" y2="48" stroke="#3b82f6" strokeWidth="0.8" strokeDasharray="3,2" />
          <line x1="2" y1="14" x2="52" y2="14" stroke="#3b82f6" strokeWidth="0.8" strokeDasharray="3,2" />
        </svg>
      ))}

      {/* Texto de marca ao fundo — top */}
      <div
        className="absolute top-6 left-0 right-0 flex flex-col items-center pointer-events-none select-none"
      >
        <span
          className="text-4xl lg:text-6xl font-black tracking-[0.18em] uppercase"
          style={{
            color: "transparent",
            WebkitTextStroke: "1.5px rgba(59,130,246,0.35)",
            textShadow: "0 0 40px rgba(59,130,246,0.2)",
            letterSpacing: "0.18em",
          }}
        >
          ETIQUETA DE IDENTIFICAÇÃO
        </span>
      </div>

      {/* Texto de marca ao fundo — bottom */}
      <div
        className="absolute bottom-4 left-0 right-0 flex flex-col items-center pointer-events-none select-none"
      >
        <span
          className="text-4xl lg:text-6xl font-black tracking-[0.2em] uppercase"
          style={{
            color: "transparent",
            WebkitTextStroke: "1.5px rgba(59,130,246,0.3)",
            textShadow: "0 0 30px rgba(59,130,246,0.15)",
          }}
        >
          CONFERENCE SMD
        </span>
      </div>

      {/* ── CONTEÚDO PRINCIPAL ── */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 py-10 flex flex-col lg:flex-row items-center gap-12">

        {/* Descrição — lado esquerdo */}
        <div className="flex-1 text-white text-center lg:text-left animate-fade-in">
          <div className="inline-flex items-center gap-2 bg-blue-600/80 text-blue-100 text-xs font-semibold px-3 py-1 rounded-full mb-4 uppercase tracking-widest">
            <Package className="h-3.5 w-3.5" />
            Conference SMD
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold leading-tight mb-4 drop-shadow-lg">
            <span className="font-bold">Etiqueta de</span> <br />
            <span className="font-bold" style={{ color: "#60a5fa", textShadow: "0 0 20px rgba(59,130,246,0.6)" }}>
              Identificação
            </span>
          </h1>
          <p className="text-gray-200 text-base lg:text-lg leading-relaxed mb-6 max-w-lg">
            <span className="font-bold">
              Plataforma completa para identificação e rastreabilidade de produtos.
              Gere, gerencie e controle etiquetas com precisão — garantindo
              que cada item tenha sua identidade registrada do início ao fim.
            </span>
          </p>
          <ul className="space-y-2 text-sm text-gray-300">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-400 shrink-0" />
              Geração de etiquetas com código de barras e QR Code
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-400 shrink-0" />
              Rastreabilidade completa por produto, lote e série
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-400 shrink-0" />
              Identificação padronizada para todos os processos
            </li>
            <li className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-blue-400 shrink-0" />
              Histórico de identificações e reimpressões por usuário
            </li>
          </ul>
        </div>

        {/* Formulário — lado direito */}
        <div className="w-full max-w-md animate-fade-in">
          <Card className="w-full p-8 shadow-2xl border-blue-500/20 bg-background/92 backdrop-blur-md relative overflow-hidden">
            {/* Mini fundo neon dentro do card */}
            <div className="absolute inset-0 pointer-events-none select-none" aria-hidden>
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #020817 0%, #050f2e 60%, #020817 100%)" }} />
              <svg className="absolute inset-0 w-full h-full opacity-15" preserveAspectRatio="xMidYMid slice">
                <defs>
                  <pattern id="cardGrid" width="30" height="30" patternUnits="userSpaceOnUse">
                    <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#3b82f6" strokeWidth="0.4" />
                  </pattern>
                  <radialGradient id="cardGridFade" cx="50%" cy="50%" r="60%">
                    <stop offset="0%" stopColor="white" stopOpacity="1" />
                    <stop offset="100%" stopColor="white" stopOpacity="0" />
                  </radialGradient>
                  <mask id="cardGridMask">
                    <rect width="100%" height="100%" fill="url(#cardGridFade)" />
                  </mask>
                </defs>
                <rect width="100%" height="100%" fill="url(#cardGrid)" mask="url(#cardGridMask)" />
              </svg>
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: "260px", height: "260px", borderRadius: "50%", background: "radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)" }} />
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: "220px", height: "220px", borderRadius: "50%", border: "1px solid rgba(59,130,246,0.2)", boxShadow: "0 0 16px 2px rgba(59,130,246,0.15)" }} />
              <span style={{ position: "absolute", bottom: 8, left: 0, right: 0, textAlign: "center", fontSize: "10px", fontWeight: 900, letterSpacing: "0.25em", color: "transparent", WebkitTextStroke: "0.8px rgba(59,130,246,0.25)", userSelect: "none" }}>CONFERENCE SMD</span>
            </div>
            {/* Conteúdo do card */}
            <div className="relative z-10">
            <div className="flex items-center gap-3 mb-8">
              {settings.logo_url ? (
                <img src={settings.logo_url} alt="Logo" className="h-12 w-12 object-contain rounded-lg" />
              ) : (
                <div className="h-12 w-12 rounded-lg gradient-primary flex items-center justify-center shadow-glow">
                  <PackageCheck className="h-6 w-6 text-primary-foreground" />
                </div>
              )}
              <div>
                <h2 className="text-xl font-bold leading-tight">Etiqueta de Identificação</h2>
                <p className="text-xs text-muted-foreground">Acesso restrito</p>
              </div>
            </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="username">Usuário</Label>
              <Input id="username" type="text" required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="seu.usuario" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Senha</Label>
                <Link to="/forgot-password" className="text-xs text-primary hover:underline">
                  Esqueci minha senha
                </Link>
              </div>
              <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            </div>
            <Button type="submit" className="w-full gradient-primary text-primary-foreground font-semibold shadow-glow hover:opacity-90" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Entrar
            </Button>
          </form>

            <p className="mt-6 text-xs text-muted-foreground text-center">
              Solicite acesso ao administrador do sistema.
            </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
