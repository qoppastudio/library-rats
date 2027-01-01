import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="rounded-2xl border bg-card p-8 text-center">
      <h1 className="text-2xl font-semibold">Não foi possível carregar</h1>
      <p className="mt-1 text-muted-foreground">Verifique sua conexão e tente de novo.</p>
      <Button
        className="mt-5"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Tentar de novo
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="rounded-2xl border bg-card p-8 text-center">
      <h1 className="text-2xl font-semibold">Não encontramos esta página</h1>
      <p className="mt-1 text-muted-foreground">
        O clube ou desafio não existe, ou você não participa dele.
      </p>
      <Button asChild className="mt-5">
        <Link to="/clubes">Ir para meus clubes</Link>
      </Button>
    </div>
  );
}
