import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Camera, ChevronRight, KeyRound, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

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
import { ChoiceRow } from "@/components/ChoiceRow";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { SwitchRow } from "@/components/SwitchRow";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatLabel, friendlyError, unitNoun } from "@/lib/labels";
import { myGroupsQuery, profileQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/clubes/")({
  head: () => ({
    meta: pageMeta("Meus clubes — Library Rats", "Os clubes do livro de que você participa.", {
      private: true,
    }),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myGroupsQuery(context.user.id)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: GroupsPage,
});

function GroupsPage() {
  const { user } = Route.useRouteContext();
  const { data: groups } = useSuspenseQuery(myGroupsQuery(user.id));
  const { data: profile } = useQuery(profileQuery(user.id));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:flex sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold">Meus clubes</h1>
          <p className="text-muted-foreground">Crie um clube ou entre com um código de convite.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <JoinGroupDialog userId={user.id} />
          <CreateGroupDialog userId={user.id} />
        </div>
      </div>

      {profile && !profile.avatar_url ? (
        <Link
          to="/perfil"
          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-highlight-soft p-4 text-highlight-foreground"
        >
          <Camera className="size-5" aria-hidden="true" />
          <span className="font-medium">Adicione sua foto para o clube reconhecer você.</span>
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      ) : null}

      {groups.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-8 text-center">
          <h2 className="text-xl font-semibold">Você ainda não está em nenhum clube</h2>
          <p className="mt-1 text-muted-foreground">
            Crie o seu e convide quem lê com você, ou peça o código de um clube que já existe.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {groups.map((group) => (
            <li key={group.id}>
              <Link
                to="/clubes/$groupId"
                params={{ groupId: group.id }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card p-5 transition-colors hover:bg-muted/60"
              >
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold">{group.name}</h2>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge variant="secondary">{formatLabel(group.format)}</Badge>
                    <Badge variant="secondary">{unitNoun(group.unit)}</Badge>
                    {group.role === "admin" ? <Badge>Administrador</Badge> : null}
                  </div>
                </div>
                <ChevronRight
                  className="size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function JoinGroupDialog({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const join = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("join_group", { _code: code });
      if (error) throw error;
      return data;
    },
    onSuccess: async (groupId) => {
      await queryClient.invalidateQueries({ queryKey: ["groups", "mine", userId] });
      setOpen(false);
      await navigate({ to: "/clubes/$groupId", params: { groupId } });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (code.trim()) join.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <KeyRound aria-hidden="true" /> Entrar com código
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Entrar em um clube</DialogTitle>
            <DialogDescription>
              Digite o código de convite que o clube compartilhou.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="invite-code">Código de convite</Label>
            <Input
              id="invite-code"
              required
              maxLength={12}
              autoCapitalize="characters"
              className="font-mono uppercase tracking-widest"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={join.isPending}>
              Entrar no clube
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreateGroupDialog({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [format, setFormat] = useState("shared");
  const [unit, setUnit] = useState("pages");
  const [paceVisible, setPaceVisible] = useState(true);
  const [commentsVisible, setCommentsVisible] = useState(true);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("create_group", {
        _name: name,
        _description: description.trim(),
        _format: format,
        _unit: unit,
        _pace_visible: paceVisible,
        _comments_visible: commentsVisible,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (groupId) => {
      await queryClient.invalidateQueries({ queryKey: ["groups", "mine", userId] });
      setOpen(false);
      await navigate({ to: "/clubes/$groupId", params: { groupId } });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim()) create.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" /> Criar clube
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Criar clube</DialogTitle>
            <DialogDescription>Você será o administrador deste clube.</DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="group-name">Nome do clube</Label>
            <Input
              id="group-name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-description">Descrição (opcional)</Label>
            <Textarea
              id="group-description"
              maxLength={500}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Formato</legend>
            <RadioGroup value={format} onValueChange={setFormat} className="gap-2">
              <ChoiceRow
                id="format-shared"
                value="shared"
                title="Leitura conjunta"
                text="Todos leem o mesmo livro."
              />
              <ChoiceRow
                id="format-free"
                value="free"
                title="Livros livres"
                text="Cada pessoa escolhe a própria leitura."
              />
            </RadioGroup>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Como a leitura é registrada</legend>
            <RadioGroup value={unit} onValueChange={setUnit} className="gap-2">
              <ChoiceRow
                id="unit-pages"
                value="pages"
                title="Páginas lidas"
                text="Cada registro informa quantas páginas."
              />
              <ChoiceRow
                id="unit-minutes"
                value="minutes"
                title="Minutos de leitura"
                text="Cada registro informa quanto tempo."
              />
              <ChoiceRow
                id="unit-progress"
                value="progress"
                title="Andamento do livro"
                text="Cada pessoa informa as páginas da sua edição. O andamento é página atual / total."
              />
            </RadioGroup>
            <p className="text-sm text-muted-foreground">
              Formato e forma de registro não podem ser alterados depois.
            </p>
          </fieldset>

          <div className="space-y-3">
            <SwitchRow
              id="pace-visible"
              checked={paceVisible}
              onChange={setPaceVisible}
              title="Ritmo de cada pessoa visível para todos"
              text="Desligado, o clube vê só o progresso coletivo, sem ranking individual."
            />
            <SwitchRow
              id="comments-visible"
              checked={commentsVisible}
              onChange={setCommentsVisible}
              title="Comentários visíveis para todos"
              text="Desligado, os comentários não aparecem no espaço coletivo."
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              Criar clube
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
