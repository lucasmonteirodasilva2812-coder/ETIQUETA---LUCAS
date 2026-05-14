import { useState, FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ArrowLeft, KeyRound } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSubmitting(false);
    if (error) {
      toast.error("Erro ao enviar e-mail", { description: error.message });
    } else {
      setSent(true);
      toast.success("E-mail enviado!", {
        description: "Verifique sua caixa de entrada.",
      });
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
            <h1 className="text-xl font-bold leading-tight">Recuperar senha</h1>
            <p className="text-xs text-muted-foreground">
              Enviaremos um link para seu e-mail
            </p>
          </div>
        </div>

        {sent ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Se o e-mail <strong className="text-foreground">{email}</strong> estiver
              cadastrado, você receberá um link para redefinir sua senha em alguns instantes.
            </p>
            <p className="text-xs text-muted-foreground">
              Não esqueça de verificar a pasta de spam.
            </p>
            <Link to="/login">
              <Button variant="outline" className="w-full">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar ao login
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                autoComplete="email"
              />
            </div>
            <Button
              type="submit"
              className="w-full gradient-primary text-primary-foreground font-semibold shadow-glow hover:opacity-90"
              disabled={submitting}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enviar link de recuperação
            </Button>
            <Link to="/login" className="block">
              <Button variant="ghost" className="w-full" type="button">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar ao login
              </Button>
            </Link>
          </form>
        )}
      </Card>
    </div>
  );
}
