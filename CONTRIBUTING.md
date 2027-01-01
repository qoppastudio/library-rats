# Como contribuir

Obrigado por ajudar o Library Rats. Issues e PRs em português ou inglês.

## Antes de codear

1. Abra uma issue descrevendo o bug ou a ideia, salvo correção óbvia e docs.
2. Fork e branch a partir de `main`: `feat/…`, `fix/…` ou `docs/…`.
3. Siga [`docs/self-host.md`](docs/self-host.md) para rodar localmente (`.env` a partir de `.env.example`).

## O que esperamos no PR

- Testes para regra de negócio (`src/test/`, `npm test`).
- Sem secrets, `.env` ou service role.
- UI compartilhada em `src/components/`, não exportada de arquivos de rota.
- Acesso a dados pelo cliente sob RLS (`src/lib/queries.ts`). Não desligue policy no banco “para facilitar a tela”.
- `npm test` e `npm run lint` verdes.

`src/routeTree.gen.ts` é gerado. Schema do banco: `npx supabase migration new …` e SQL em `supabase/migrations/`. Depois `npx supabase db reset` e, se a API mudou, `npx supabase gen types typescript --local > src/integrations/supabase/types.ts`.

## Código de conduta

Quem participa segue o [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
