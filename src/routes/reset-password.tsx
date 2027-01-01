import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { PasswordField } from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, passwordProblems } from "@/lib/password";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: pageMeta(
      "Nova senha — Library Rats",
      "Defina uma nova senha para sua conta no Library Rats.",
      {
        private: true,
      },
    ),
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // The recovery link opens this page with a temporary session; without one the link is invalid.
  const [ready, setReady] = useState<boolean | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const fromRecoveryLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && (event === "PASSWORD_RECOVERY" || session)) setReady(true);
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      if (!active) return;
      if (s.session) setReady(true);
      else if (!fromRecoveryLink) setReady(false);
    });
    const timer = window.setTimeout(() => {
      if (active) setReady((current) => current ?? false);
    }, 6000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problems = passwordProblems(password);
    if (problems.length > 0) return setError(problems.join(" "));
    setError(null);
    setBusy(true);
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) return setError(authErrorMessage(e));
    toast.success("Senha atualizada.");
    await navigate({ to: "/clubes", replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col items-center bg-background px-5 py-10">
      <Link to="/" aria-label="Library Rats — início">
        <Logo />
      </Link>
      <main className="mt-8 w-full max-w-md rounded-lg border bg-card p-6 sm:p-8">
        <h1 className="font-display text-3xl font-semibold">Nova senha</h1>
        {ready === undefined ? (
          <p className="mt-2 text-muted-foreground">Verificando o link…</p>
        ) : ready ? (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <PasswordField
              id="new-password"
              label="Nova senha"
              value={password}
              onChange={setPassword}
            />
            {error ? (
              <p
                role="alert"
                className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? "Salvando…" : "Salvar nova senha"}
            </Button>
          </form>
        ) : (
          <>
            <p className="mt-2 text-muted-foreground">
              Este link de recuperação é inválido ou expirou. Peça um novo para continuar.
            </p>
            <Button asChild className="mt-6">
              <Link to="/auth" search={{ modo: "recuperar" }}>
                Pedir novo link
              </Link>
            </Button>
          </>
        )}
      </main>
    </div>
  );
}
