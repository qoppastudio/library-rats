import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { BookCheck, ChevronLeft, EyeOff, Flame, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmButton } from "@/components/ConfirmButton";
import { Roulette } from "@/components/Roulette";
import { RouteError, RouteNotFound } from "@/components/RouteStates";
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
import { supabase } from "@/integrations/supabase/client";
import {
  challengeStatus,
  checkInAmountLabel,
  checkInSummary,
  finishEtaCopy,
  formatAmount,
  formatDay,
  friendlyError,
  progressLabel,
  ruleLabel,
  scoreLabel,
  todayString,
  unitNoun,
} from "@/lib/labels";
import {
  challengeEditionsQuery,
  challengeQuery,
  groupQuery,
  groupStatsQuery,
  memberStatsQuery,
  membersQuery,
  myChallengeEditionQuery,
  myCompletedBooksQuery,
  myLatestCheckInQuery,
  nominationsQuery,
  recentCheckInsQuery,
  type Challenge,
  type Group,
} from "@/lib/queries";
import { currentStreak, isScoringRule, longestStreak, rankMembers } from "@/lib/scoring";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/clubes/$groupId/desafios/$challengeId")({
  head: () => ({
    meta: pageMeta("Desafio — Library Rats", "Registre sua leitura e acompanhe o clube.", {
      private: true,
    }),
  }),
  loader: async ({ context, params }) => {
    const qc = context.queryClient;
    const [group, challenge] = await Promise.all([
      qc.ensureQueryData(groupQuery(params.groupId)),
      qc.ensureQueryData(challengeQuery(params.challengeId)),
    ]);
    if (!group || !challenge || challenge.group_id !== group.id) throw notFound();
    await Promise.all([
      qc.ensureQueryData(membersQuery(group.id)),
      qc.ensureQueryData(nominationsQuery(challenge.id)),
      qc.ensureQueryData(memberStatsQuery(challenge.id)),
      qc.ensureQueryData(groupStatsQuery(challenge.id)),
      qc.ensureQueryData(recentCheckInsQuery(challenge.id)),
      qc.ensureQueryData(myCompletedBooksQuery(challenge.id, context.user.id)),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ChallengePage,
});

const STATUS_LABEL = { upcoming: "Em breve", active: "Em andamento", ended: "Encerrado" } as const;

function ChallengePage() {
  const { groupId, challengeId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data: challenge } = useSuspenseQuery(challengeQuery(challengeId));
  const { data: members } = useSuspenseQuery(membersQuery(groupId));
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const destroy = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("challenges").delete().eq("id", challengeId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["group", groupId, "challenges"] });
      await navigate({ to: "/clubes/$groupId", params: { groupId }, replace: true });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (!group || !challenge) return <RouteNotFound />;
  const isAdmin = members.some((m) => m.user_id === user.id && m.role === "admin");
  const today = todayString();
  const status = challengeStatus(challenge.starts_on, challenge.ends_on, today);
  const waitingForBook = group.format === "shared" && !challenge.book_title;

  return (
    <div className="space-y-5">
      <Link
        to="/clubes/$groupId"
        params={{ groupId }}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> {group.name}
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={status === "active" ? "default" : "secondary"}>
            {STATUS_LABEL[status]}
          </Badge>
          <Badge variant="secondary">{ruleLabel(challenge.scoring_rule, group.unit)}</Badge>
        </div>
        <h1 className="mt-2 font-display text-3xl font-semibold">{challenge.name}</h1>
        <p className="text-muted-foreground">
          {formatDay(challenge.starts_on)} a {formatDay(challenge.ends_on)}
        </p>
        {group.format === "shared" && challenge.book_title ? (
          <p className="mt-3 rounded-lg bg-accent p-4 text-accent-foreground">
            <span className="block text-sm">
              Livro do clube ·{" "}
              {challenge.book_source === "roulette"
                ? "sorteado na roleta"
                : "escolhido pelo administrador"}
            </span>
            <span className="block text-xl font-semibold tracking-tight">
              {challenge.book_title}
            </span>
            {challenge.book_author ? (
              <span className="block text-sm">{challenge.book_author}</span>
            ) : null}
          </p>
        ) : null}
      </header>

      {waitingForBook ? (
        <BookSelection challenge={challenge} userId={user.id} isAdmin={isAdmin} />
      ) : (
        <>
          <CheckInCard group={group} challenge={challenge} userId={user.id} status={status} />
          <MyPace group={group} challenge={challenge} userId={user.id} />
          <GroupProgress group={group} challenge={challenge} />
          <Ranking group={group} challenge={challenge} userId={user.id} />
          <RecentCheckIns group={group} challenge={challenge} userId={user.id} />
        </>
      )}

      {isAdmin ? (
        <ConfirmButton
          trigger={
            <Button variant="ghost" className="text-destructive">
              Excluir desafio
            </Button>
          }
          title="Excluir este desafio?"
          description="Os registros de leitura e livros concluídos deste desafio serão apagados para sempre."
          confirmLabel="Excluir"
          onConfirm={() => destroy.mutate()}
        />
      ) : null}
    </div>
  );
}

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-lg border bg-card p-5", className)}>
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/* ---------- Choosing the book of a shared reading ---------- */

function BookSelection({
  challenge,
  userId,
  isAdmin,
}: {
  challenge: Challenge;
  userId: string;
  isAdmin: boolean;
}) {
  const { data: nominations } = useSuspenseQuery(nominationsQuery(challenge.id));
  const mine = nominations.find((n) => n.user_id === userId);
  const [title, setTitle] = useState(mine?.title ?? "");
  const [author, setAuthor] = useState(mine?.author ?? "");
  const queryClient = useQueryClient();
  const refreshNominations = () =>
    queryClient.invalidateQueries({ queryKey: ["challenge", challenge.id, "nominations"] });
  const refreshChallenge = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["challenge", challenge.id] }),
      queryClient.invalidateQueries({ queryKey: ["group", challenge.group_id, "challenges"] }),
    ]);

  const nominate = useMutation({
    mutationFn: async () => {
      const values = { title: title.trim(), author: author.trim() };
      const { error } = mine
        ? await supabase.from("book_nominations").update(values).eq("id", mine.id)
        : await supabase.from("book_nominations").insert({ challenge_id: challenge.id, ...values });
      if (error) throw error;
    },
    onSuccess: async () => {
      await refreshNominations();
      toast.success("Indicação salva.");
    },
    onError: async (e) => {
      toast.error(friendlyError(e));
      await refreshChallenge();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (title.trim()) nominate.mutate();
  }

  return (
    <>
      <Section title="Sua indicação">
        <p className="text-muted-foreground">Cada participante indica um livro para a roleta.</p>
        <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="nom-title">Título</Label>
            <Input
              id="nom-title"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nom-author">Autor (opcional)</Label>
            <Input
              id="nom-author"
              maxLength={200}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
          </div>
          <div>
            <Button type="submit" disabled={nominate.isPending || !title.trim()}>
              {mine ? "Atualizar indicação" : "Indicar livro"}
            </Button>
          </div>
        </form>
      </Section>

      <Section title={`Livros indicados (${nominations.length})`}>
        {nominations.length === 0 ? (
          <p className="text-muted-foreground">Ninguém indicou um livro ainda.</p>
        ) : (
          <ul className="space-y-2">
            {nominations.map((n) => (
              <li key={n.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                <UserAvatar name={n.profiles?.name || "Leitor"} path={n.profiles?.avatar_url} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{n.title}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {n.author ? `${n.author} · ` : ""}indicado por {n.profiles?.name || "Leitor"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {isAdmin ? (
        <Section title="Escolher o livro">
          <p className="text-muted-foreground">
            Só você, como administrador, pode girar a roleta ou escolher o livro diretamente.
          </p>
          <div className="mt-4">
            {nominations.length > 0 ? (
              <Roulette
                entries={nominations.map((n) => ({ id: n.id, title: n.title }))}
                onSpin={async () => {
                  const { data, error } = await supabase.rpc("draw_book", {
                    _challenge_id: challenge.id,
                  });
                  if (error) {
                    toast.error(friendlyError(error));
                    throw error;
                  }
                  return data;
                }}
                onSettled={(winner) => {
                  toast.success(`Livro sorteado: ${winner.title}`);
                  void refreshChallenge();
                }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                A roleta aparece quando houver pelo menos um livro indicado.
              </p>
            )}
          </div>
          <div className="mt-4 flex justify-center">
            <PickBookDialog
              challenge={challenge}
              options={nominations.map((n) => ({ id: n.id, title: n.title, author: n.author }))}
              onDone={refreshChallenge}
            />
          </div>
        </Section>
      ) : (
        <p className="rounded-lg bg-highlight-soft p-4 text-sm font-medium text-highlight-foreground">
          O administrador vai girar a roleta ou escolher o livro. Depois disso, o registro de
          leitura é liberado.
        </p>
      )}
    </>
  );
}

function PickBookDialog({
  challenge,
  options,
  onDone,
}: {
  challenge: Challenge;
  options: { id: string; title: string; author: string }[];
  onDone: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");

  const pick = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("challenges")
        .update({
          book_title: title.trim(),
          book_author: author.trim() || null,
          book_source: "admin",
        })
        .eq("id", challenge.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      setOpen(false);
      await onDone();
      toast.success("Livro escolhido.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (title.trim()) pick.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Pular a roleta e escolher</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Escolher o livro</DialogTitle>
            <DialogDescription>Toque em uma indicação ou digite outro livro.</DialogDescription>
          </DialogHeader>
          {options.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {options.map((o) => (
                <Button
                  key={o.id}
                  type="button"
                  size="sm"
                  variant={title === o.title ? "default" : "secondary"}
                  className="max-w-full"
                  onClick={() => {
                    setTitle(o.title);
                    setAuthor(o.author);
                  }}
                >
                  <span className="truncate">{o.title}</span>
                </Button>
              ))}
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="pick-title">Título</Label>
            <Input
              id="pick-title"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pick-author">Autor (opcional)</Label>
            <Input
              id="pick-author"
              maxLength={200}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pick.isPending || !title.trim()}>
              Definir como livro do clube
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Reading check-in and finished books ---------- */

interface CardProps {
  group: Group;
  challenge: Challenge;
  userId: string;
}

function EditionForm({
  challengeId,
  userId,
  initial,
  onSaved,
}: {
  challengeId: string;
  userId: string;
  initial?: { edition: string; total_pages: number } | null;
  onSaved: () => void;
}) {
  const [edition, setEdition] = useState(initial?.edition ?? "");
  const [pages, setPages] = useState(initial ? String(initial.total_pages) : "");
  const save = useMutation({
    mutationFn: async () => {
      const total = Number(pages);
      if (!edition.trim()) throw new Error("Informe a edição que você está lendo.");
      if (!Number.isInteger(total) || total < 1 || total > 5000) {
        throw new Error("Informe quantas páginas tem a sua edição (1 a 5000).");
      }
      const { error } = await supabase.from("challenge_editions").upsert(
        {
          challenge_id: challengeId,
          user_id: userId,
          edition: edition.trim(),
          total_pages: total,
        },
        { onConflict: "challenge_id,user_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Edição salva.");
      onSaved();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="space-y-2 sm:col-span-2">
        <p className="text-sm text-muted-foreground">
          Cada edição tem um número de páginas diferente. Informe a sua para o andamento ser página
          atual / total.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="ed-pages">Páginas nesta edição</Label>
        <Input
          id="ed-pages"
          type="number"
          inputMode="numeric"
          min={1}
          max={5000}
          step={1}
          required
          value={pages}
          onChange={(e) => setPages(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ed-name">Edição</Label>
        <Input
          id="ed-name"
          required
          maxLength={200}
          placeholder="Ex.: Companhia das Letras, 2019"
          value={edition}
          onChange={(e) => setEdition(e.target.value)}
        />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={save.isPending}>
          {initial ? "Atualizar edição" : "Usar esta edição"}
        </Button>
      </div>
    </form>
  );
}

function CheckInCard({
  group,
  challenge,
  userId,
  status,
}: CardProps & { status: "upcoming" | "active" | "ended" }) {
  const today = todayString();
  const lastDay = challenge.ends_on < today ? challenge.ends_on : today;
  const [amount, setAmount] = useState("");
  const [readOn, setReadOn] = useState(lastDay);
  const [bookTitle, setBookTitle] = useState("");
  const [note, setNote] = useState("");
  const [doneTitle, setDoneTitle] = useState("");
  const [editingEdition, setEditingEdition] = useState(false);
  const queryClient = useQueryClient();
  const { data: myBooks } = useSuspenseQuery(myCompletedBooksQuery(challenge.id, userId));
  const { data: myEdition } = useSuspenseQuery(myChallengeEditionQuery(challenge.id, userId));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["challenge", challenge.id] });
  const shared = group.format === "shared";
  const progress = group.unit === "progress";

  const checkIn = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("check_ins").insert({
        challenge_id: challenge.id,
        amount: Number(amount),
        read_on: readOn,
        book_title: shared ? (challenge.book_title ?? "") : bookTitle.trim(),
        note: note.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setAmount("");
      setNote("");
      await refresh();
      toast.success("Leitura registrada!");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const finish = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("completed_books").insert({
        challenge_id: challenge.id,
        title: shared ? (challenge.book_title ?? "") : doneTitle.trim(),
        finished_on: lastDay,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setDoneTitle("");
      await refresh();
      toast.success("Livro concluído!");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const unfinish = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("completed_books").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (status === "upcoming") {
    return (
      <Section title="Registrar leitura">
        <p className="text-muted-foreground">
          O desafio começa em {formatDay(challenge.starts_on)}.
        </p>
      </Section>
    );
  }

  const maxAmount = progress ? (myEdition?.total_pages ?? 0) : 5000;
  const currentPage = Number(amount);
  const liveProgress =
    progress && myEdition && Number.isInteger(currentPage) && currentPage >= 1
      ? progressLabel(Math.min(currentPage, myEdition.total_pages), myEdition.total_pages)
      : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const n = Number(amount);
    if (!Number.isInteger(n) || n < 1 || n > maxAmount) {
      return void toast.error(
        progress
          ? `Informe a página atual, de 1 a ${maxAmount}.`
          : "Informe um número entre 1 e 5000.",
      );
    }
    checkIn.mutate();
  }

  if (progress && (!myEdition || editingEdition)) {
    return (
      <Section title="Sua edição" className="border-primary/30">
        <EditionForm
          challengeId={challenge.id}
          userId={userId}
          initial={myEdition}
          onSaved={() => {
            setEditingEdition(false);
            void refresh();
          }}
        />
      </Section>
    );
  }

  return (
    <Section title="Registrar leitura" className="border-primary/30">
      {progress && myEdition ? (
        <p className="mb-4 text-sm text-muted-foreground">
          {myEdition.edition} · {myEdition.total_pages} páginas
          {status !== "ended" ? (
            <>
              {" "}
              <button
                type="button"
                className="font-medium text-foreground underline-offset-4 hover:underline"
                onClick={() => setEditingEdition(true)}
              >
                Trocar edição
              </button>
            </>
          ) : null}
        </p>
      ) : null}
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ci-amount">{checkInAmountLabel(group.unit)}</Label>
          <Input
            id="ci-amount"
            type="number"
            inputMode="numeric"
            min={1}
            max={maxAmount || undefined}
            step={1}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          {progress ? (
            <p className="text-sm text-muted-foreground">
              Página em que você está agora
              {liveProgress ? ` · ${liveProgress}` : ""}. O ritmo estima a data da leitura final.
            </p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ci-date">Dia da leitura</Label>
          <Input
            id="ci-date"
            type="date"
            required
            min={challenge.starts_on}
            max={lastDay}
            value={readOn}
            onChange={(e) => setReadOn(e.target.value)}
          />
        </div>
        {!shared ? (
          <div className="space-y-2">
            <Label htmlFor="ci-book">Livro (opcional)</Label>
            <Input
              id="ci-book"
              maxLength={200}
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
            />
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="ci-note">Anotação (opcional)</Label>
          <Input
            id="ci-note"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" size="lg" disabled={checkIn.isPending}>
            Registrar leitura
          </Button>
        </div>
      </form>

      <div className="mt-5 border-t pt-4">
        <h3 className="font-semibold">Livros concluídos</h3>
        {myBooks.length > 0 ? (
          <ul className="mt-2 space-y-2">
            {myBooks.map((b) => (
              <li
                key={b.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"
              >
                <BookCheck className="size-5 text-primary" aria-hidden="true" />
                <span className="truncate">
                  {b.title}{" "}
                  <span className="text-sm text-muted-foreground">
                    · {formatDay(b.finished_on)}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Desmarcar ${b.title}`}
                  onClick={() => unfinish.mutate(b.id)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        {shared ? (
          myBooks.length === 0 ? (
            <Button
              variant="outline"
              className="mt-3"
              disabled={finish.isPending}
              onClick={() => finish.mutate()}
            >
              <BookCheck aria-hidden="true" /> Concluí o livro
            </Button>
          ) : null
        ) : (
          <form
            className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (doneTitle.trim()) finish.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="done-title">Título do livro que terminei</Label>
              <Input
                id="done-title"
                required
                maxLength={200}
                value={doneTitle}
                onChange={(e) => setDoneTitle(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              disabled={finish.isPending || !doneTitle.trim()}
            >
              Concluir
            </Button>
          </form>
        )}
      </div>
    </Section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-muted p-3">
      <p className="text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function MyPace({ group, challenge, userId }: CardProps) {
  const { data: stats } = useSuspenseQuery(memberStatsQuery(challenge.id));
  const { data: myEdition } = useSuspenseQuery(myChallengeEditionQuery(challenge.id, userId));
  const { data: latest } = useSuspenseQuery(myLatestCheckInQuery(challenge.id, userId));
  const me = stats.find((s) => s.userId === userId);
  const days = [...(me?.readDays ?? [])].sort();
  const firstDay = days[0];
  const lastDay = days.at(-1);
  const progress = group.unit === "progress";
  const page = latest?.amount ?? 0;
  return (
    <Section title="Meu ritmo">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label={progress ? "andamento atual" : `${unitNoun(group.unit)} no total`}
          value={formatAmount(
            group.unit,
            progress ? page : (me?.totalAmount ?? 0),
            myEdition?.total_pages,
          )}
        />
        <Stat label="dias com leitura" value={new Set(days).size} />
        <Stat label="sequência atual" value={currentStreak(days, todayString())} />
        <Stat label="maior sequência" value={longestStreak(days)} />
      </div>
      {progress ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {finishEtaCopy(me?.totalAmount ?? 0, firstDay, lastDay, challenge.ends_on)}
        </p>
      ) : null}
      <p className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Flame className="size-4 text-highlight" aria-hidden="true" />
        {me?.booksFinished ?? 0}{" "}
        {(me?.booksFinished ?? 0) === 1 ? "livro concluído" : "livros concluídos"} neste desafio
      </p>
    </Section>
  );
}

function GroupProgress({ group, challenge }: Omit<CardProps, "userId">) {
  const { data: stats } = useSuspenseQuery(groupStatsQuery(challenge.id));
  return (
    <Section title="Progresso do clube">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label={
            group.unit === "progress"
              ? "andamento médio do clube"
              : `${unitNoun(group.unit)} somadas pelo clube`
          }
          value={formatAmount(group.unit, stats.totalAmount)}
        />
        <Stat label="dias de leitura somados" value={stats.readingDays} />
        <Stat label="livros concluídos" value={stats.booksFinished} />
        <Stat label="pessoas já leram" value={`${stats.activeReaders}/${stats.memberCount}`} />
      </div>
    </Section>
  );
}

function Ranking({ group, challenge, userId }: CardProps) {
  const { data: stats } = useSuspenseQuery(memberStatsQuery(challenge.id));
  if (!group.pace_visible) {
    return (
      <Section title="Ranking">
        <p className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 text-muted-foreground">
          <EyeOff className="mt-0.5 size-5" aria-hidden="true" />
          Neste clube o ritmo de cada pessoa fica oculto. Todos veem apenas o progresso do clube,
          sem posições individuais.
        </p>
      </Section>
    );
  }
  const rule = isScoringRule(challenge.scoring_rule) ? challenge.scoring_rule : "reading_days";
  const ranked = rankMembers(rule, stats);
  const top = Math.max(ranked[0]?.score ?? 0, 1);
  return (
    <Section title={`Ranking · ${ruleLabel(rule, group.unit)}`}>
      <ol className="space-y-3">
        {ranked.map((m) => (
          <li
            key={m.userId}
            className="grid grid-cols-[1.5rem_auto_minmax(0,1fr)] items-center gap-3"
          >
            <span className="text-center text-lg font-semibold tabular-nums">{m.position}</span>
            <UserAvatar name={m.name} path={m.avatarPath} />
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-semibold">
                  {m.name}{" "}
                  {m.userId === userId ? (
                    <span className="font-normal text-muted-foreground">(você)</span>
                  ) : null}
                </span>
                <span className="shrink-0 text-sm">
                  {rule === "total_amount" && group.unit === "progress" ? (
                    <strong className="tabular-nums">{m.score}%</strong>
                  ) : (
                    <>
                      <strong className="tabular-nums">{m.score}</strong>{" "}
                      {scoreLabel(rule, group.unit, m.score)}
                    </>
                  )}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-muted">
                <div
                  className={cn(
                    "h-2 rounded-full",
                    m.userId === userId ? "bg-highlight" : "bg-primary",
                  )}
                  style={{ width: `${(m.score / top) * 100}%` }}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function RecentCheckIns({ group, challenge, userId }: CardProps) {
  const { data: checkIns } = useSuspenseQuery(recentCheckInsQuery(challenge.id));
  const { data: editions } = useSuspenseQuery(challengeEditionsQuery(challenge.id));
  const pagesByUser = new Map(editions.map((e) => [e.user_id, e.total_pages]));
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("check_ins").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["challenge", challenge.id] }),
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <Section title={group.pace_visible ? "Leituras recentes" : "Minhas leituras recentes"}>
      {checkIns.length === 0 ? (
        <p className="text-muted-foreground">Nenhuma leitura registrada ainda.</p>
      ) : (
        <ul className="space-y-3">
          {checkIns.map((c) => {
            const name = c.profiles?.name || "Leitor";
            return (
              <li
                key={c.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"
              >
                <UserAvatar name={name} path={c.profiles?.avatar_url} />
                <div className="min-w-0">
                  <p className="truncate">
                    <span className="font-semibold">{name}</span>{" "}
                    {checkInSummary(group.unit, c.amount, pagesByUser.get(c.user_id))}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {formatDay(c.read_on)}
                    {c.book_title && group.format === "free" ? ` · ${c.book_title}` : ""}
                    {c.note ? ` · ${c.note}` : ""}
                  </p>
                </div>
                {c.user_id === userId ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Apagar registro"
                    onClick={() => remove.mutate(c.id)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
