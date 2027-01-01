import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Flame, Trophy, Users } from "lucide-react";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useSignedIn } from "@/hooks/use-signed-in";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "Library Rats — clube do livro com desafios e ranking",
      "Crie clubes do livro, registre sua leitura em páginas ou minutos e mantenha a constância com desafios e rankings entre amigos.",
    ),
  }),
  component: Index,
});

const RANKING = [
  { name: "Marina", score: "12 dias", width: "w-full" },
  { name: "Rafael", score: "10 dias", width: "w-10/12" },
  { name: "Você", score: "9 dias", width: "w-9/12", me: true },
  { name: "Letícia", score: "6 dias", width: "w-6/12" },
];

const FEATURES = [
  {
    icon: Users,
    title: "Clubes do seu jeito",
    text: "Leiam o mesmo livro juntos ou cada um com sua leitura. Quem cria o clube decide.",
  },
  {
    icon: BookOpen,
    title: "Registro em segundos",
    text: "Anote as páginas ou os minutos lidos no dia e veja seu ritmo crescer.",
  },
  {
    icon: Trophy,
    title: "Desafios com ranking",
    text: "Dias com leitura, total lido, livros concluídos ou sequência: cada desafio tem sua regra.",
  },
  {
    icon: Flame,
    title: "Roleta de livros",
    text: "Cada pessoa indica um livro e a roleta decide a próxima leitura do clube.",
  },
];

function Index() {
  const signedIn = useSignedIn();

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        {signedIn ? (
          <Button asChild>
            <Link to="/clubes">Meus clubes</Link>
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link to="/auth">Entrar</Link>
          </Button>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-20">
        <section className="grid items-center gap-10 py-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:py-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-highlight-soft px-3 py-1 text-sm font-semibold text-highlight-foreground">
              <Flame className="size-4" aria-hidden="true" /> Constância vale mais que pressa
            </p>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.05] text-foreground sm:text-6xl">
              O clube do livro que faz você ler todo dia.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              No Library Rats, ler vira compromisso com outras pessoas: registre sua leitura,
              acompanhe o grupo e dispute desafios com quem lê com você.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {signedIn ? (
                <Button asChild size="lg">
                  <Link to="/clubes">Ir para meus clubes</Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg">
                    <Link to="/auth" search={{ modo: "criar" }}>
                      Criar minha conta
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="ghost">
                    <Link to="/auth">Já tenho conta</Link>
                  </Button>
                </>
              )}
            </div>
          </div>

          <div
            className="rounded-3xl p-5 text-primary-foreground shadow-soft sm:p-7"
            style={{ backgroundImage: "var(--gradient-hero)" }}
          >
            <p className="text-sm font-medium opacity-80">Desafio de janeiro · Dias com leitura</p>
            <p className="mt-1 font-display text-2xl font-semibold">Clube da Madrugada</p>
            <ol className="mt-5 space-y-3">
              {RANKING.map((row, i) => (
                <li key={row.name} className="rounded-2xl bg-primary-foreground/10 p-3">
                  <div className="flex items-center justify-between gap-3 text-sm font-semibold">
                    <span className="truncate">
                      {i + 1}. {row.name}
                    </span>
                    <span className="shrink-0">{row.score}</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-primary-foreground/15">
                    <div
                      className={`h-2 rounded-full ${row.width} ${row.me ? "bg-highlight" : "bg-primary-foreground/70"}`}
                    />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <article key={f.title} className="rounded-2xl border bg-card p-5">
              <f.icon className="size-6 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-xl font-semibold">{f.title}</h2>
              <p className="mt-1 text-muted-foreground">{f.text}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
