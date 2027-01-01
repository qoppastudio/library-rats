import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ChoiceRow } from "@/components/ChoiceRow";
import { ConfirmButton } from "@/components/ConfirmButton";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { SwitchRow } from "@/components/SwitchRow";
import { UserAvatar } from "@/components/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  challengeStatus,
  formatDateTime,
  formatDay,
  formatLabel,
  friendlyError,
  ruleLabel,
  todayString,
  unitNoun,
} from "@/lib/labels";
import { inviteStatusLabel } from "@/lib/invite";
import {
  challengesQuery,
  commentsQuery,
  groupInvitesQuery,
  groupQuery,
  membersQuery,
  type Group,
} from "@/lib/queries";
import { SCORING_RULES } from "@/lib/scoring";
import { pageMeta } from "@/lib/seo";

const TABS = ["desafios", "comentarios", "participantes", "ajustes"] as const;

export const Route = createFileRoute("/_authenticated/clubes/$groupId/")({
  validateSearch: (s: Record<string, unknown>): { aba?: string } => {
    const aba = s["aba"];
    return typeof aba === "string" ? { aba } : {};
  },
  head: () => ({
    meta: pageMeta("Clube — Library Rats", "Desafios, comentários e participantes do clube.", {
      private: true,
    }),
  }),
  loader: async ({ context, params }) => {
    const group = await context.queryClient.ensureQueryData(groupQuery(params.groupId));
    if (!group) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(membersQuery(group.id)),
      context.queryClient.ensureQueryData(challengesQuery(group.id)),
      context.queryClient.ensureQueryData(commentsQuery(group.id)),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: GroupPage,
});

const STATUS_LABEL = { upcoming: "Em breve", active: "Em andamento", ended: "Encerrado" } as const;

function GroupPage() {
  const { groupId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data: members } = useSuspenseQuery(membersQuery(groupId));

  if (!group) return <RouteNotFound />;
  const isAdmin = members.some((m) => m.user_id === user.id && m.role === "admin");
  const tabs = isAdmin ? TABS : TABS.filter((t) => t !== "ajustes");
  const tab = tabs.find((t) => t === search.aba) ?? "desafios";

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Código copiado.");
    } catch {
      toast.error("Não foi possível copiar. Anote o código.");
    }
  }

  return (
    <div className="space-y-5">
      <Link
        to="/clubes"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> Meus clubes
      </Link>

      <header className="rounded-lg bg-primary p-5 text-primary-foreground">
        <h1 className="font-display text-3xl font-semibold">{group.name}</h1>
        {group.description ? (
          <p className="mt-1 text-primary-foreground/90">{group.description}</p>
        ) : null}
        <p className="mt-3 text-sm font-medium text-primary-foreground/90">
          {formatLabel(group.format)} · registro em {unitNoun(group.unit)} · {members.length}{" "}
          {members.length === 1 ? "participante" : "participantes"}
        </p>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-primary-foreground/10 p-3">
          <div className="min-w-0">
            <p className="text-xs opacity-80">Código de convite</p>
            <p className="font-mono text-lg font-semibold tracking-widest">{group.invite_code}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void copyCode(group.invite_code)}>
            <Copy aria-hidden="true" /> Copiar
          </Button>
        </div>
      </header>

      <Tabs
        value={tab}
        onValueChange={(value) => void navigate({ to: ".", search: { aba: value }, replace: true })}
      >
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="desafios">Desafios</TabsTrigger>
          <TabsTrigger value="comentarios">Comentários</TabsTrigger>
          <TabsTrigger value="participantes">Participantes</TabsTrigger>
          {isAdmin ? <TabsTrigger value="ajustes">Ajustes</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="desafios" className="mt-4">
          <ChallengesTab group={group} isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="comentarios" className="mt-4">
          <CommentsTab group={group} userId={user.id} />
        </TabsContent>
        <TabsContent value="participantes" className="mt-4">
          <MembersTab group={group} userId={user.id} isAdmin={isAdmin} />
        </TabsContent>
        {isAdmin ? (
          <TabsContent value="ajustes" className="mt-4">
            <SettingsTab group={group} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

function ChallengesTab({ group, isAdmin }: { group: Group; isAdmin: boolean }) {
  const { data: challenges } = useSuspenseQuery(challengesQuery(group.id));
  const today = todayString();

  return (
    <div className="space-y-3">
      {isAdmin ? <CreateChallengeDialog group={group} /> : null}
      {challenges.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-8 text-center">
          <h2 className="text-xl font-semibold">Nenhum desafio ainda</h2>
          <p className="mt-1 text-muted-foreground">
            {isAdmin
              ? "Crie o primeiro desafio para o clube começar a registrar a leitura."
              : "O administrador ainda não criou um desafio."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {challenges.map((c) => {
            const status = challengeStatus(c.starts_on, c.ends_on, today);
            return (
              <li key={c.id}>
                <Link
                  to="/clubes/$groupId/desafios/$challengeId"
                  params={{ groupId: group.id, challengeId: c.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card p-5 transition-colors hover:bg-muted/60"
                >
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-semibold">{c.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {formatDay(c.starts_on)} a {formatDay(c.ends_on)} ·{" "}
                      {ruleLabel(c.scoring_rule, group.unit)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge variant={status === "active" ? "default" : "secondary"}>
                        {STATUS_LABEL[status]}
                      </Badge>
                      {group.format === "shared" ? (
                        <Badge variant="secondary" className="max-w-full truncate">
                          {c.book_title ?? "Livro a escolher"}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <ChevronRight
                    className="size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CreateChallengeDialog({ group }: { group: Group }) {
  const today = todayString();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rule, setRule] = useState<string>("reading_days");
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState("");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("challenges")
        .insert({
          group_id: group.id,
          name: name.trim(),
          scoring_rule: rule,
          starts_on: startsOn,
          ends_on: endsOn,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (challengeId) => {
      await queryClient.invalidateQueries({ queryKey: ["group", group.id, "challenges"] });
      setOpen(false);
      await navigate({
        to: "/clubes/$groupId/desafios/$challengeId",
        params: { groupId: group.id, challengeId },
      });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (endsOn < startsOn)
      return void toast.error("O fim do desafio precisa ser depois do início.");
    if (name.trim()) create.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" /> Criar desafio
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Criar desafio</DialogTitle>
            <DialogDescription>
              {group.format === "shared"
                ? "Depois de criar, o clube indica livros e você sorteia ou escolhe a leitura."
                : "Cada participante registra a própria leitura."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="challenge-name">Nome do desafio</Label>
            <Input
              id="challenge-name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="challenge-start">Início</Label>
              <Input
                id="challenge-start"
                type="date"
                required
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="challenge-end">Fim</Label>
              <Input
                id="challenge-end"
                type="date"
                required
                min={startsOn}
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
              />
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Regra do ranking</legend>
            <RadioGroup value={rule} onValueChange={setRule} className="gap-2">
              {SCORING_RULES.map((r) => (
                <ChoiceRow
                  key={r}
                  id={`rule-${r}`}
                  value={r}
                  title={ruleLabel(r, group.unit)}
                  text={
                    r === "total_amount" && group.unit === "progress"
                      ? "Vence quem está mais à frente no livro."
                      : RULE_TEXT[r]
                  }
                />
              ))}
            </RadioGroup>
            <p className="text-sm text-muted-foreground">A regra não pode ser alterada depois.</p>
          </fieldset>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              Criar desafio
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const RULE_TEXT = {
  reading_days: "Vence quem leu em mais dias.",
  total_amount: "Vence quem somou mais leitura.",
  books_finished: "Vence quem terminou mais livros.",
  streak: "Vence a maior sequência de dias seguidos lendo.",
} as const;

function CommentsTab({ group, userId }: { group: Group; userId: string }) {
  const { data: comments } = useSuspenseQuery(commentsQuery(group.id));
  const [body, setBody] = useState("");
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["group", group.id, "comments"] });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("comments")
        .insert({ group_id: group.id, body: body.trim() });
      if (error) throw error;
    },
    onSuccess: async () => {
      setBody("");
      await refresh();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("comments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (body.trim()) add.mutate();
  }

  return (
    <div className="space-y-4">
      {!group.comments_visible ? (
        <p className="rounded-lg bg-highlight-soft p-4 text-sm font-medium text-highlight-foreground">
          Neste clube os comentários não ficam visíveis para todos: você vê apenas os seus.
        </p>
      ) : null}
      <form onSubmit={submit} className="rounded-lg border bg-card p-4">
        <Label htmlFor="comment-body">Seu comentário</Label>
        <Textarea
          id="comment-body"
          className="mt-2"
          rows={3}
          maxLength={1000}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <Button type="submit" className="mt-3" disabled={add.isPending || !body.trim()}>
          Comentar
        </Button>
      </form>
      {comments.length === 0 ? (
        <p className="text-center text-muted-foreground">Nenhum comentário ainda.</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li
              key={c.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 rounded-lg border bg-card p-4"
            >
              <UserAvatar name={c.profiles?.name || "Leitor"} path={c.profiles?.avatar_url} />
              <div className="min-w-0">
                <p className="text-sm">
                  <span className="font-semibold">{c.profiles?.name || "Leitor"}</span>{" "}
                  <span className="text-muted-foreground">· {formatDateTime(c.created_at)}</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words">{c.body}</p>
              </div>
              {c.user_id === userId ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Apagar comentário"
                  onClick={() => remove.mutate(c.id)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MembersTab({
  group,
  userId,
  isAdmin,
}: {
  group: Group;
  userId: string;
  isAdmin: boolean;
}) {
  const { data: members } = useSuspenseQuery(membersQuery(group.id));
  const { data: invites = [] } = useQuery({ ...groupInvitesQuery(group.id), enabled: isAdmin });
  const pending = invites.filter(
    (invite) => invite.status === "pending" && invite.expires_at > new Date().toISOString(),
  );
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const adminCount = members.filter((m) => m.role === "admin").length;
  const me = members.find((m) => m.user_id === userId);
  const canLeave = Boolean(me && (me.role !== "admin" || adminCount > 1));

  const leave = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("leave_group", { _group_id: group.id });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Você saiu do clube. Sua conta continua.");
      await queryClient.invalidateQueries({ queryKey: ["groups", "mine", userId] });
      queryClient.removeQueries({ queryKey: ["group", group.id] });
      await navigate({ to: "/clubes", replace: true });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const remove = useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase.rpc("remove_group_member", {
        _group_id: group.id,
        _user_id: memberId,
      });
      if (error) throw error;
      return memberId;
    },
    onSuccess: async () => {
      toast.success("Removida do clube. A conta dela continua.");
      await queryClient.invalidateQueries({ queryKey: ["group", group.id, "members"] });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <div className="space-y-3">
      {isAdmin ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Quem está no clube e quem ainda não aceitou. Remover alguém não apaga a conta.
          </p>
          <Button asChild size="sm">
            <Link to="/clubes/$groupId/convidar" params={{ groupId: group.id }}>
              Convidar
            </Link>
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Você pode sair quando quiser. Sua conta continua.
        </p>
      )}
      <ul className="space-y-2">
        {isAdmin
          ? pending.map((invite) => (
              <li
                key={invite.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-dashed bg-card p-3"
              >
                <UserAvatar name={invite.email} path={null} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{invite.email}</p>
                  <p className="text-sm text-muted-foreground">{inviteStatusLabel("pending")}</p>
                </div>
                <Badge variant="secondary">Pendente</Badge>
              </li>
            ))
          : null}
        {members.map((m) => {
          const name = m.profiles?.name || "Leitor";
          return (
            <li
              key={m.user_id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card p-3"
            >
              <UserAvatar name={name} path={m.profiles?.avatar_url} />
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {name}{" "}
                  {m.user_id === userId ? (
                    <span className="font-normal text-muted-foreground">(você)</span>
                  ) : null}
                </p>
                {m.role === "admin" ? (
                  <p className="text-sm text-muted-foreground">Administrador</p>
                ) : null}
              </div>
              {m.user_id === userId && canLeave ? (
                <ConfirmButton
                  trigger={
                    <Button variant="outline" size="sm">
                      Sair do clube
                    </Button>
                  }
                  title="Sair do clube?"
                  description="Você deixa de ver os desafios e o ranking deste clube. Sua conta continua."
                  confirmLabel="Sair"
                  onConfirm={() => leave.mutate()}
                />
              ) : m.role !== "admin" && isAdmin ? (
                <ConfirmButton
                  trigger={
                    <Button variant="outline" size="sm">
                      Remover
                    </Button>
                  }
                  title={`Remover ${name}?`}
                  description="A pessoa some deste clube. O login dela continua; ela pode voltar se for convidada de novo."
                  confirmLabel="Remover"
                  onConfirm={() => remove.mutate(m.user_id)}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      {me?.role === "admin" && !canLeave ? (
        <p className="text-sm text-muted-foreground">
          Você é a única pessoa que administra. Para sair, passe a administração a outra pessoa ou
          apague o clube em Ajustes.
        </p>
      ) : null}
    </div>
  );
}

function SettingsTab({ group }: { group: Group }) {
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description);
  const [paceVisible, setPaceVisible] = useState(group.pace_visible);
  const [commentsVisible, setCommentsVisible] = useState(group.comments_visible);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("groups")
        .update({
          name: name.trim(),
          description: description.trim(),
          pace_visible: paceVisible,
          comments_visible: commentsVisible,
        })
        .eq("id", group.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["group", group.id] }),
        queryClient.invalidateQueries({ queryKey: ["groups", "mine"] }),
        queryClient.invalidateQueries({ queryKey: ["challenge"] }),
      ]);
      toast.success("Ajustes salvos.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const destroy = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("groups").delete().eq("id", group.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["groups", "mine"] });
      queryClient.removeQueries({ queryKey: ["group", group.id] });
      await navigate({ to: "/clubes", replace: true });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim()) save.mutate();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-4 rounded-lg border bg-card p-5">
        <div className="space-y-2">
          <Label htmlFor="settings-name">Nome do clube</Label>
          <Input
            id="settings-name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="settings-description">Descrição</Label>
          <Textarea
            id="settings-description"
            rows={2}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <SwitchRow
          id="settings-pace"
          checked={paceVisible}
          onChange={setPaceVisible}
          title="Ritmo de cada pessoa visível para todos"
          text="Desligado, o clube vê só o progresso coletivo, sem ranking individual."
        />
        <SwitchRow
          id="settings-comments"
          checked={commentsVisible}
          onChange={setCommentsVisible}
          title="Comentários visíveis para todos"
          text="Desligado, os comentários não aparecem no espaço coletivo."
        />
        <p className="text-sm text-muted-foreground">
          Formato ({formatLabel(group.format).toLowerCase()}) e registro em {unitNoun(group.unit)}{" "}
          foram definidos na criação.
        </p>
        <Button type="submit" disabled={save.isPending}>
          Salvar ajustes
        </Button>
      </form>
      <div className="rounded-lg border border-destructive/30 bg-card p-5">
        <h2 className="text-xl font-semibold">Excluir clube</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Apaga desafios, registros e comentários de todos. Não dá para desfazer.
        </p>
        <ConfirmButton
          trigger={
            <Button variant="destructive" className="mt-3">
              Excluir clube
            </Button>
          }
          title="Excluir este clube?"
          description="Todos os desafios, registros de leitura e comentários serão apagados para sempre."
          confirmLabel="Excluir"
          onConfirm={() => destroy.mutate()}
        />
      </div>
    </div>
  );
}
