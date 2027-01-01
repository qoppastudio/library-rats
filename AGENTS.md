# Library Rats — regras do projeto

- Acesso a dados: o browser lê e grava pelo cliente Supabase sob RLS (`src/lib/queries.ts`). Regras que o cliente não pode furar (membro do clube, visibilidade, roleta, datas de desafio) ficam em policies, triggers e funções `SECURITY DEFINER` no banco (`supabase/migrations/`).
- Regras de negócio puras (ranking, senha) ficam em `src/lib/*.ts`, com testes em `src/test/`.
- Páginas autenticadas ficam em `src/routes/_authenticated/`. UI compartilhada vai em `src/components/`, nunca exportada de arquivos de rota.
- Não commitar `.env`, service role nem secrets. Use `.env.example`.
