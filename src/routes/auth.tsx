import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Logo } from "@/components/Logo";
import { PasswordField } from "@/components/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignedIn } from "@/hooks/use-signed-in";
import { supabase } from "@/integrations/supabase/client";
import { isUuid, peekInviteQuery } from "@/lib/queries";
import { authErrorMessage, passwordProblems } from "@/lib/password";
import { pageMeta } from "@/lib/seo";

type Mode = "entrar" | "criar" | "recuperar";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { modo?: "criar" | "recuperar"; convite?: string } => {
    const modo = s["modo"];
    const convite =
      typeof s["convite"] === "string" && isUuid(s["convite"]) ? s["convite"] : undefined;
    return {
      ...(modo === "criar" || modo === "recuperar" ? { modo } : {}),
      ...(convite ? { convite } : {}),
    };
  },
  head: () => ({
    meta: pageMeta(
      "Entrar no Library Rats",
      "Entre ou crie sua conta no Library Rats para participar de clubes do livro com desafios e ranking.",
    ),
  }),
  component: AuthPage,
});

const TITLES: Record<Mode, { title: string; text: string; submit: string }> = {
  entrar: { title: "Que bom te ver", text: "Entre para continuar sua leitura.", submit: "Entrar" },
  criar: {
    title: "Crie sua conta",
    text: "Leva um minuto. Depois é só criar ou entrar em um clube.",
    submit: "Criar conta",
  },
  recuperar: {
    title: "Recuperar senha",
    text: "Enviaremos um link para você definir uma nova senha.",
    submit: "Enviar link",
  },
};

const INVITE_SIGNUP = {
  title: "Crie sua conta",
  text: "Nome e senha. Use o e-mail do convite para entrar no clube.",
  submit: "Criar conta e continuar",
};

function AuthPage() {
  const search = Route.useSearch();
  const mode: Mode = search.modo ?? (search.convite ? "criar" : "entrar");
  const navigate = useNavigate();
  const signedIn = useSignedIn();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<"confirm" | "reset" | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    if (search.convite) {
      void navigate({ to: "/convite/$token", params: { token: search.convite }, replace: true });
      return;
    }
    void navigate({ to: "/clubes", replace: true });
  }, [signedIn, navigate, search.convite]);

  useEffect(() => {
    setError(null);
    setSent(null);
  }, [mode]);

  useEffect(() => {
    if (!search.convite) return;
    let active = true;
    void peekInviteQuery(search.convite)
      .queryFn()
      .then((row) => {
        if (active && row?.email) setEmail(row.email);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [search.convite]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "entrar") {
        const { error: e } = await supabase.auth.signInWithPassword({ email, password });
        if (e) return setError(authErrorMessage(e));
        if (search.convite) {
          await navigate({
            to: "/convite/$token",
            params: { token: search.convite },
            replace: true,
          });
        } else {
          await navigate({ to: "/clubes", replace: true });
        }
      } else if (mode === "criar") {
        if (!name.trim()) return setError("Informe seu nome.");
        const problems = passwordProblems(password);
        if (problems.length > 0) return setError(problems.join(" "));
        const afterSignup = search.convite
          ? `${window.location.origin}/convite/${search.convite}`
          : window.location.origin;
        const { data, error: e } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: afterSignup, data: { name: name.trim() } },
        });
        if (e) return setError(authErrorMessage(e));
        if (data.session) {
          if (search.convite) {
            await navigate({
              to: "/convite/$token",
              params: { token: search.convite },
              replace: true,
            });
          } else {
            await navigate({ to: "/clubes", replace: true });
          }
        } else setSent("confirm");
      } else {
        const { error: e } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (e) return setError(authErrorMessage(e));
        setSent("reset");
      }
    } finally {
      setBusy(false);
    }
  }

  const copy = search.convite && mode === "criar" ? INVITE_SIGNUP : TITLES[mode];

  return (
    <div className="flex min-h-screen flex-col items-center bg-background px-5 py-10">
      <Link to="/" aria-label="Library Rats — início">
        <Logo />
      </Link>

      <main className="mt-8 w-full max-w-md rounded-lg border bg-card p-6 sm:p-8">
        {sent ? (
          <div className="text-center">
            <MailCheck className="mx-auto size-10 text-primary" aria-hidden="true" />
            <h1 className="mt-4 font-display text-2xl font-semibold">Confira seu e-mail</h1>
            <p className="mt-2 text-muted-foreground">
              {sent === "confirm"
                ? `Enviamos um link de confirmação para ${email}. Clique nele para ativar sua conta e entrar.`
                : `Se ${email} tiver uma conta, você receberá um link para criar uma nova senha.`}
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/auth" search={search.convite ? { convite: search.convite } : {}}>
                Voltar para entrar
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <h1 className="font-display text-3xl font-semibold">{copy.title}</h1>
            <p className="mt-1 text-muted-foreground">{copy.text}</p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              {mode === "criar" ? (
                <div className="space-y-2">
                  <Label htmlFor="name">Nome</Label>
                  <Input
                    id="name"
                    autoComplete="name"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  readOnly={Boolean(search.convite && email)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {mode === "criar" ? (
                <PasswordField
                  id="password"
                  label="Senha"
                  value={password}
                  onChange={setPassword}
                />
              ) : null}
              {mode === "entrar" ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="password">Senha</Label>
                    <Link
                      to="/auth"
                      search={{
                        modo: "recuperar",
                        ...(search.convite ? { convite: search.convite } : {}),
                      }}
                      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Esqueci minha senha
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              ) : null}

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? "Aguarde…" : copy.submit}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              {mode === "criar" ? (
                <>
                  Já tem conta?{" "}
                  <Link
                    to="/auth"
                    search={search.convite ? { convite: search.convite } : {}}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Entrar
                  </Link>
                </>
              ) : mode === "entrar" ? (
                <>
                  Ainda não tem conta?{" "}
                  <Link
                    to="/auth"
                    search={{
                      modo: "criar",
                      ...(search.convite ? { convite: search.convite } : {}),
                    }}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Criar conta
                  </Link>
                </>
              ) : (
                <Link
                  to="/auth"
                  search={search.convite ? { convite: search.convite } : {}}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Voltar para entrar
                </Link>
              )}
            </p>
          </>
        )}
      </main>
    </div>
  );
}
