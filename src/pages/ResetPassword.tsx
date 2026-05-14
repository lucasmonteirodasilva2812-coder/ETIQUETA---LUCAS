import { useState, useEffect, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, KeyRound, AlertTriangle } from "lucide-react";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const [validating, setValidating] = useState(true);

  useEffect(() => {
    // Supabase coloca o token de recuperação no hash da URL e dispara
    // PASSWORD_RECOVERY ao processar. Validamos antes de permitir reset.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        setTokenValid(true);
        setValidating(false);
      }
    });

    // Verificação inicial: se já há sessão de recuperação ativa
    supabase.auth.getSession().then(({ data: { session } }) => {
      const hash = window.location.hash;
      const hasRecoveryToken =
        hash.includes("type=recovery") || hash.includes("access_token");

      if (session && hasRecoveryToken) {
        setTokenValid(true);
      } else if (!hasRecoveryToken && !session) {
        setTokenValid(false);
      }
      // Se há hash mas o evento PASSWORD_RECOVERY ainda não disparou, aguardamos
      setTimeout(() => {
        setValidating(false);
        setTokenValid((prev) => (prev === null ? !!hasRecoveryToken : prev));
      }, 1500);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Senha muito curta", {
        description: "A senha deve ter pelo menos 6 caracteres.",
      });
      return;
    }
    if (password !== confirm) {
      toast.error("As senhas não coincidem");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (error) {
      toast.error("Erro ao redefinir senha", { description: error.message });
    } else {
      toast.success("Senha redefinida com sucesso!");
      await supabase.auth.signOut();
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <Card className="w-full max-w-md p-8 shadow-card border-border/50 animate-fade-in">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-12 w-12 rounded-lg gradient-primary flex items-center justify-center shadow-glow">
            <KeyRound className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight">Nova senha</h1>
            <p className="text-xs text-muted-foreground">
              Defina sua nova senha de acesso
            </p>
          </div>
        </div>

        {validating ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <span className="ml-3 text-sm text-muted-foreground">
              Validando link...
            </span>
          </div>
        ) : tokenValid === false ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/20">
              <AlertTriangle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-destructive">
                  Link inválido ou expirado
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Solicite um novo link de recuperação de senha.
                </p>
              </div>
            </div>
            <Button
              onClick={() => navigate("/forgot-password")}
              className="w-full"
              variant="outline"
            >
              Solicitar novo link
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="password">Nova senha</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Confirmar nova senha</Label>
              <Input
                id="confirm"
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
              />
            </div>
            <Button
              type="submit"
              className="w-full gradient-primary text-primary-foreground font-semibold shadow-glow hover:opacity-90"
              disabled={submitting}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Redefinir senha
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
