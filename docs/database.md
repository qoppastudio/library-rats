# Banco de dados

O Library Rats espera Postgres com Auth (tabela `auth.users`) e Storage (schema `storage`). Qualquer hospedagem que ofereça isso serve. **Sugestão:** [Supabase](https://supabase.com) hosted ou `npx supabase start` na máquina.

As regras de negócio que o cliente não pode furar (membro, visibilidade, roleta, datas) estão em RLS, triggers e funções `SECURITY DEFINER` nestes arquivos, nesta ordem:

1. [`drizzle/migrations/0000_library_rats_initial_schema.sql`](../drizzle/migrations/0000_library_rats_initial_schema.sql)
2. [`drizzle/migrations/0001_avatars_fellow_members_read.sql`](../drizzle/migrations/0001_avatars_fellow_members_read.sql)
3. [`drizzle/migrations/0002_group_email_invites.sql`](../drizzle/migrations/0002_group_email_invites.sql)

Não pule a ordem. A 0001 troca a policy de leitura de avatars da 0000. A 0002 cria convites por e-mail.

## 1. Auth

Ative cadastro por **e-mail e senha** e recuperação de senha.

- URL de redirect após recovery: `http://localhost:3000/reset-password` (dev) e a URL pública de produção.
- URL de redirect dos convites: `http://localhost:3000/convite/<token>` (dev) e a URL pública `/convite/*`.
- O trigger `on_auth_user_created` chama `handle_new_user()` e cria a linha em `public.profiles` (nome vindo de `raw_user_meta_data.name`, até 80 caracteres).

## 2. Aplicar o SQL

Escolha um caminho:

**SQL Editor / `psql`**

```sh
psql "$DATABASE_URL" -f drizzle/migrations/0000_library_rats_initial_schema.sql
psql "$DATABASE_URL" -f drizzle/migrations/0001_avatars_fellow_members_read.sql
psql "$DATABASE_URL" -f drizzle/migrations/0002_group_email_invites.sql
```

**CLI Supabase** (projeto linkado ou local):

```sh
npx supabase db query --file drizzle/migrations/0000_library_rats_initial_schema.sql
npx supabase db query --file drizzle/migrations/0001_avatars_fellow_members_read.sql
npx supabase db query --file drizzle/migrations/0002_group_email_invites.sql
```

**drizzle-kit** (precisa de `DATABASE_URL` no `.env`; o schema TypeScript em `drizzle/schema.ts` está vazio de propósito — a fonte da verdade é o SQL):

```sh
npx drizzle-kit migrate
```

## 3. O que o schema cobre

| Área | Objetos |
| --- | --- |
| Perfil | `profiles` |
| Clubes | `groups`, `group_members`, `group_invites`, `create_group()`, `join_group()`, `invite_to_group()`, `accept_group_invite()`, `peek_group_invite()`, `cancel_group_invite()`, `user_group_ids()`, `user_admin_group_ids()` |
| Desafios | `challenges` |
| Leitura conjunta | `book_nominations`, `draw_book()` (roleta) |
| Registros | `check_ins`, `completed_books` |
| Comentários | `comments` |
| Ranking | `challenge_member_stats()`, `challenge_group_stats()` |
| Fotos | bucket Storage `avatars` + policies em `storage.objects` |

Formatos de clube: `shared` (mesmo livro) ou `free`. Unidade de progresso: `pages` ou `minutes`. Pontuação de desafio: dias com leitura, total lido, livros concluídos ou sequência.

RLS está ligado em todas as tabelas de negócio. `GRANT` para `authenticated` e `service_role` já vem no SQL. A `SUPABASE_SERVICE_ROLE_KEY` só deve existir no servidor; o app no browser usa a publishable key e respeita RLS.

## 4. Storage (`avatars`)

A migração 0000 cria o bucket `avatars` (privado) se ainda não existir, e policies para a pessoa gerenciar arquivos na pasta `{user_id}/`. A 0001 permite que membros do mesmo clube leiam o avatar uns dos outros.

Se o SQL do bucket falhar (projeto sem schema `storage`), crie o bucket `avatars` na UI do seu provedor, **não público**, e rode de novo as policies.

## 5. Variáveis

Veja [`.env.example`](../.env.example).

| Variável | Onde | Observação |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Cliente + build | URL pública da API |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Cliente + build | Chave publishable / anon |
| `SUPABASE_URL` | Servidor | Pode ser a mesma URL |
| `SUPABASE_PUBLISHABLE_KEY` | Servidor | Mesma publishable |
| `SUPABASE_SERVICE_ROLE_KEY` | Só servidor | Nunca no git nem no bundle do browser |
| `DATABASE_URL` | Migrações | Connection string Postgres |
| `CRON_SECRET` | Servidor, opcional | Bearer das rotas de cron |
| `RESEND_API_KEY` | Só servidor | Envio de convite. Sem ela, o link continua copiável |
| `RESEND_FROM` | Só servidor | Remetente no domínio verificado no Resend |
| `APP_URL` | Servidor | Origem dos links no e-mail (produção) |

`VITE_*` entra no JavaScript do cliente no build. Não coloque service role nela.
