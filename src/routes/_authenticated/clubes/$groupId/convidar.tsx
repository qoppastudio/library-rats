import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ChevronLeft, Copy, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmButton } from "@/components/ConfirmButton";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  MAX_INVITES_PER_SEND,
  inviteAcceptUrl,
  inviteStatusLabel,
  parseInviteEmails,
} from "@/lib/invite";
import { formatDateTime, friendlyError } from "@/lib/labels";
import { groupInvitesQuery, groupQuery, membersQuery } from "@/lib/queries";
import { sendInviteEmail } from "@/lib/send-invite-email";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/clubes/$groupId/convidar")({
  head: () => ({
    meta: pageMeta("Convidar — Library Rats", "Envie convites por e-mail para o clube.", {
      private: true,
    }),
  }),
  loader: async ({ context, params }) => {
    const group = await context.queryClient.ensureQueryData(groupQuery(params.groupId));
    if (!group) throw notFound();
    const { data: auth } = await supabase.auth.getUser();
    const members = await context.queryClient.ensureQueryData(membersQuery(group.id));
    const isAdmin = members.some((m) => m.user_id === auth.user?.id && m.role === "admin");
    if (!isAdmin) throw notFound();
    await context.queryClient.ensureQueryData(groupInvitesQuery(group.id));
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: InvitePage,
});

async function deliverInvite(token: string) {
  const url = inviteAcceptUrl(window.location.origin, token);
  const { emailed } = await sendInviteEmail({ data: { token, origin: window.location.origin } });
  return { url, emailed };
}

function InvitePage() {
  const { groupId } = Route.useParams();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data: invites } = useSuspenseQuery(groupInvitesQuery(groupId));
  const queryClient = useQueryClient();
  const [raw, setRaw] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: async (emails: string[]) => {
      const results: { email: string; emailed: boolean }[] = [];
      for (const email of emails) {
        const { data, error } = await supabase.rpc("invite_to_group", {
          _group_id: groupId,
          _email: email,
        });
        if (error) throw error;
        const row = data[0];
        if (!row) throw new Error("empty invite");
        const delivered = await deliverInvite(row.token);
        results.push({ email: row.email, emailed: delivered.emailed });
      }
      return results;
    },
    onSuccess: async (results) => {
      await queryClient.invalidateQueries({ queryKey: ["group", groupId, "invites"] });
      const mailed = results.filter((r) => r.emailed).length;
      const leftover = results.length - mailed;
      if (leftover === 0)
        toast.success(mailed === 1 ? "Convite enviado." : `${mailed} convites enviados.`);
      else if (mailed === 0) {
        toast.message("Convites criados. O e-mail automático não saiu — copie o link na lista.");
      } else {
        toast.message(`${mailed} e-mail(s) enviados. ${leftover} ficaram só com o link na lista.`);
      }
      setRaw("");
      setFormError(null);
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const cancel = useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase.rpc("cancel_group_invite", { _invite_id: inviteId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["group", groupId, "invites"] });
      toast.success("Convite cancelado.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const resend = useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await supabase.rpc("invite_to_group", {
        _group_id: groupId,
        _email: email,
      });
      if (error) throw error;
      const row = data[0];
      if (!row) throw new Error("empty invite");
      return deliverInvite(row.token);
    },
    onSuccess: async (delivered) => {
      await queryClient.invalidateQueries({ queryKey: ["group", groupId, "invites"] });
      toast.success(delivered.emailed ? "Convite reenviado." : "Novo link pronto. Copie na lista.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const { emails, invalid } = parseInviteEmails(raw);
    if (invalid.length > 0) {
      setFormError(`Estes não são e-mails: ${invalid.join(", ")}`);
      return;
    }
    if (emails.length === 0) {
      setFormError("Escreva pelo menos um e-mail.");
      return;
    }
    if (emails.length > MAX_INVITES_PER_SEND) {
      setFormError(`Envie no máximo ${MAX_INVITES_PER_SEND} e-mails de cada vez.`);
      return;
    }
    setFormError(null);
    send.mutate(emails);
  }

  if (!group) return <RouteNotFound />;

  async function copyLink(token: string) {
    try {
      await navigator.clipboard.writeText(inviteAcceptUrl(window.location.origin, token));
      toast.success("Link copiado.");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  const pending = invites.filter(
    (i) => i.status === "pending" && i.expires_at > new Date().toISOString(),
  );

  return (
    <div className="space-y-6">
      <Link
        to="/clubes/$groupId"
        params={{ groupId: group.id }}
        search={{ aba: "participantes" }}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> Participantes
      </Link>

      <header>
        <p className="text-sm font-medium text-muted-foreground">{group.name}</p>
        <h1 className="font-display text-3xl font-semibold text-balance">Chamar pelo e-mail</h1>
        <p className="mt-2 max-w-prose text-muted-foreground">
          A pessoa recebe um link, entra com esse mesmo e-mail e aceita. Sem código, sem sala de
          espera.
        </p>
      </header>

      <form onSubmit={submit} className="rounded-lg border bg-card p-5">
        <Label htmlFor="invite-emails">E-mails</Label>
        <Textarea
          id="invite-emails"
          className="mt-2 min-h-32"
          autoComplete="off"
          spellCheck={false}
          placeholder={"uma@pessoa.com\noutra@pessoa.com"}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          aria-invalid={Boolean(formError)}
          aria-describedby={formError ? "invite-emails-error" : "invite-emails-hint"}
        />
        <p id="invite-emails-hint" className="mt-2 text-sm text-muted-foreground">
          Um por linha, ou separados por vírgula. Até {MAX_INVITES_PER_SEND}.
        </p>
        {formError ? (
          <p
            id="invite-emails-error"
            role="alert"
            className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {formError}
          </p>
        ) : null}
        <Button type="submit" className="mt-4" disabled={send.isPending}>
          <Send aria-hidden="true" />
          {send.isPending ? "Enviando…" : "Enviar convites"}
        </Button>
      </form>

      <section>
        <h2 className="text-lg font-semibold">Na fila</h2>
        {pending.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed bg-card px-4 py-8 text-center text-muted-foreground">
            Nenhum convite aguardando. Quando você enviar, eles ficam aqui até a pessoa aceitar.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {pending.map((invite) => (
              <li key={invite.id} className="rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{invite.email}</p>
                    <p className="text-sm text-muted-foreground">
                      {inviteStatusLabel(invite.status)} · vale até{" "}
                      {formatDateTime(invite.expires_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void copyLink(invite.token)}
                    >
                      <Copy aria-hidden="true" /> Copiar link
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resend.isPending}
                      onClick={() => resend.mutate(invite.email)}
                    >
                      Reenviar
                    </Button>
                    <ConfirmButton
                      trigger={
                        <Button type="button" variant="ghost" size="sm">
                          Cancelar
                        </Button>
                      }
                      title="Cancelar este convite?"
                      description="O link deixa de funcionar. Você pode convidar o mesmo e-mail de novo depois."
                      confirmLabel="Cancelar convite"
                      onConfirm={() => cancel.mutate(invite.id)}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
