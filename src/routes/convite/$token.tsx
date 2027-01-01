import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useSignedIn } from "@/hooks/use-signed-in";
import { supabase } from "@/integrations/supabase/client";
import { inviteStatusLabel } from "@/lib/invite";
import { friendlyError } from "@/lib/labels";
import { isUuid, peekInviteQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/convite/$token")({
  ssr: false,
  head: () => ({
    meta: pageMeta("Convite — Library Rats", "Aceite o convite para entrar no clube."),
  }),
  component: AcceptInvitePage,
});

function AcceptInvitePage() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const [cadastroOk, setCadastroOk] = useState(false);
  const [cadastroChecked, setCadastroChecked] = useState(false);
  const valid = isUuid(token);
  const [peek, setPeek] = useState<Awaited<ReturnType<typeof loadPeek>>>(undefined);
  const [peekError, setPeekError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!valid) return;
    void loadPeek(token)
      .then((row) => {
        if (active) setPeek(row);
      })
      .catch(() => {
        if (active) setPeekError(true);
      });
    return () => {
      active = false;
    };
  }, [token, valid]);

  useEffect(() => {
    if (!signedIn) {
      setCadastroOk(false);
      setCadastroChecked(true);
      return;
    }
    let active = true;
    setCadastroChecked(false);
    void supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      const meta =
        typeof user?.user_metadata?.name === "string" ? user.user_metadata.name.trim() : "";
      if (!user?.id) {
        if (active) {
          setCadastroOk(false);
          setCadastroChecked(true);
        }
        return;
      }
      if (meta) {
        if (active) {
          setCadastroOk(true);
          setCadastroChecked(true);
        }
        return;
      }
      const { data: row } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", user.id)
        .maybeSingle();
      if (active) {
        setCadastroOk(Boolean(row?.name?.trim()));
        setCadastroChecked(true);
      }
    });
    return () => {
      active = false;
    };
  }, [signedIn]);

  const accept = useMutation({
    mutationFn: async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) throw new Error("Entre na sua conta para aceitar o convite.");
      const { data, error } = await supabase.rpc("accept_group_invite", { _token: token });
      if (error) throw error;
      if (!data) throw new Error("Não foi possível entrar no clube. Tente de novo.");
      return data;
    },
    onSuccess: async (groupId) => {
      await navigate({ to: "/clubes/$groupId", params: { groupId }, replace: true });
    },
  });
  const autoAccept = useRef(false);

  useEffect(() => {
    if (!signedIn || !cadastroOk || peek?.status !== "pending" || autoAccept.current) return;
    autoAccept.current = true;
    accept.mutate();
  }, [signedIn, cadastroOk, peek?.status]);

  return (
    <div className="flex min-h-screen flex-col items-center bg-background px-5 py-10">
      <Link to="/clubes" aria-label="Library Rats">
        <Logo />
      </Link>
      <main className="mt-8 w-full max-w-md rounded-lg border bg-card p-6 sm:p-8">
        {!valid ? (
          <InviteMessage
            title="Link inválido"
            text="Este convite não existe. Peça um novo para quem administra o clube."
          />
        ) : peekError ? (
          <InviteMessage
            title="Não foi possível abrir o convite"
            text="Verifique sua conexão e tente de novo."
          >
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Tentar de novo
            </Button>
          </InviteMessage>
        ) : peek === undefined ? (
          <p className="text-muted-foreground">Abrindo o convite…</p>
        ) : peek === null ? (
          <InviteMessage
            title="Convite não encontrado"
            text="O link expirou ou já foi cancelado. Peça outro convite para quem administra o clube."
          />
        ) : peek.status === "expired" ? (
          <InviteMessage
            title="Este convite expirou"
            text={`O convite para ${peek.group_name} passou da validade. Peça outro para ${peek.email}.`}
          />
        ) : peek.status === "cancelled" ? (
          <InviteMessage
            title="Convite cancelado"
            text={`O clube ${peek.group_name} cancelou este convite.`}
          />
        ) : peek.status === "accepted" ? (
          <InviteMessage
            title="Você já está dentro"
            text={`${peek.group_name} já recebeu este convite.`}
          >
            {signedIn ? (
              <Button asChild className="mt-5">
                <Link to="/clubes">Ir para meus clubes</Link>
              </Button>
            ) : (
              <Button asChild className="mt-5">
                <Link to="/auth">Entrar</Link>
              </Button>
            )}
          </InviteMessage>
        ) : signedIn === undefined ||
          !cadastroChecked ||
          (signedIn && cadastroOk && accept.isPending && !accept.error) ? (
          <p className="text-muted-foreground">
            {signedIn && cadastroOk ? "Entrando no clube…" : "Verificando sua sessão…"}
          </p>
        ) : signedIn && !cadastroOk ? (
          <>
            <h1 className="font-display text-3xl font-semibold text-balance">{peek.group_name}</h1>
            <p className="mt-2 text-muted-foreground">
              Finalize o cadastro na sua conta (nome no perfil) para entrar no clube. O convite é
              para <span className="text-foreground">{peek.email}</span>.
            </p>
            <Button asChild className="mt-6 w-full" size="lg">
              <Link to="/perfil">Completar cadastro</Link>
            </Button>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              <button
                type="button"
                className="font-semibold text-primary underline-offset-4 hover:underline"
                onClick={() =>
                  void supabase.auth.signOut().then(() =>
                    navigate({
                      to: "/auth",
                      search: { modo: "criar", convite: token },
                      replace: true,
                    }),
                  )
                }
              >
                Sair e criar conta com este e-mail
              </button>
            </p>
          </>
        ) : signedIn ? (
          <>
            <h1 className="font-display text-3xl font-semibold text-balance">{peek.group_name}</h1>
            <p className="mt-2 text-muted-foreground">
              Convite enviado para <span className="text-foreground">{peek.email}</span>. Entre no
              clube com essa conta.
            </p>
            {accept.error ? (
              <p
                role="alert"
                className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {friendlyError(accept.error)}
              </p>
            ) : null}
            <Button
              className="mt-6 w-full"
              size="lg"
              disabled={accept.isPending}
              onClick={() => accept.mutate()}
            >
              {accept.isPending ? "Entrando…" : "Aceitar convite"}
            </Button>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Não é o seu e-mail?{" "}
              <button
                type="button"
                className="font-semibold text-primary underline-offset-4 hover:underline"
                onClick={() =>
                  void supabase.auth
                    .signOut()
                    .then(() =>
                      navigate({ to: "/auth", search: { convite: token }, replace: true }),
                    )
                }
              >
                Sair e entrar com outro
              </button>
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display text-3xl font-semibold text-balance">{peek.group_name}</h1>
            <p className="mt-2 text-muted-foreground">
              Te chamaram para ler junto. Crie sua conta com{" "}
              <span className="text-foreground">{peek.email}</span> (nome e senha) para aceitar.
            </p>
            <div className="mt-6 grid gap-2">
              <Button asChild size="lg">
                <Link to="/auth" search={{ modo: "criar", convite: token }}>
                  Criar conta
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/auth" search={{ convite: token }}>
                  Já tenho conta
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {inviteStatusLabel(peek.status)} · 14 dias de validade.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

function InviteMessage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <>
      <h1 className="font-display text-3xl font-semibold text-balance">{title}</h1>
      <p className="mt-2 text-muted-foreground">{text}</p>
      {children}
    </>
  );
}

async function loadPeek(token: string) {
  return peekInviteQuery(token).queryFn();
}
