# Banco de dados

O schema vive em [`supabase/migrations/`](../supabase/migrations/). O Library Rats espera Postgres com Auth (`auth.users`) e Storage. **Sugestão:** CLI local (`npx supabase start`) ou [Supabase](https://supabase.com) hosted; o app Node no [Railway](https://railway.app).

## 1. Local (recomendado para contribuir)

Docker (ou runtime compatível) ligado. Na raiz do repo:

```sh
npx supabase start
```

O CLI aplica as migrações na ordem. Depois copie URL e chaves do output para o `.env` (veja [`.env.example`](../.env.example)):

- API: `http://127.0.0.1:54321`
- Postgres: `postgresql://postgres:postgres@127.0.0.1:54322/postgres`

Auth local já libera cadastro por e-mail e senha. Redirects de recovery e convite apontam para `http://127.0.0.1:3000`.

```sh
npx supabase stop          # para o stack (os dados ficam)
npx supabase db reset      # recria o banco a partir das migrações
```

Tipos TypeScript a partir do banco local:

```sh
npx supabase gen types typescript --local > src/integrations/supabase/types.ts
```

## 2. Hosted (produção ou instância própria)

1. Crie o projeto no Supabase (ou Postgres compatível com Auth + Storage).
2. `npx supabase login` e `npx supabase link --project-ref <ref>`.
3. `npx supabase db push --remote` (aplica só o que ainda não entrou).

Quem não quiser o CLI ainda pode colar os `.sql` de `supabase/migrations/` no SQL Editor, **na ordem dos timestamps**.

## 3. Auth

- Cadastro por **e-mail e senha** e recuperação de senha.
- Redirect de recovery: `/reset-password`.
- Redirect de convite: `/convite/<token>` (e `/auth?modo=criar&convite=`).
- O trigger `on_auth_user_created` chama `handle_new_user()` e cria `public.profiles` (nome em `raw_user_meta_data.name`, até 80 caracteres).

## 4. O que o schema cobre

| Área             | Objetos                                                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Perfil           | `profiles`                                                                                                                                                                                                                                                         |
| Clubes           | `groups`, `group_members`, `group_invites`, `create_group()`, `join_group()`, `invite_to_group()`, `accept_group_invite()`, `peek_group_invite()`, `cancel_group_invite()`, `leave_group()`, `remove_group_member()`, `user_group_ids()`, `user_admin_group_ids()` |
| Desafios         | `challenges`                                                                                                                                                                                                                                                       |
| Leitura conjunta | `book_nominations`, `draw_book()` (roleta)                                                                                                                                                                                                                         |
| Registros        | `check_ins`, `completed_books`, `challenge_editions` (andamento por edição)                                                                                                                                                                                         |
| Comentários      | `comments`                                                                                                                                                                                                                                                         |
| Ranking          | `challenge_member_stats()`, `challenge_group_stats()`                                                                                                                                                                                                              |
| Fotos            | bucket Storage `avatars` + policies em `storage.objects`                                                                                                                                                                                                           |

Formatos de clube: `shared` ou `free`. Unidade: `pages`, `minutes` ou `progress` (página atual / total da edição da pessoa, em `challenge_editions`). Pontuação: dias com leitura, total lido, livros concluídos ou sequência.

RLS está ligado nas tabelas de negócio. `GRANT` para `authenticated` e `service_role` vem no SQL. A `SUPABASE_SERVICE_ROLE_KEY` só no servidor.

## 5. Schema novo

Fluxo **imperativo** (SQL na mão). Sem pasta `supabase/schemas/`.

```sh
npx supabase migration new nome_descritivo
```

Edite o arquivo gerado. Confira com `npx supabase db reset`. Não altere migrações já aplicadas em produção: abra outra.

## 6. Variáveis

Veja [`.env.example`](../.env.example).

| Variável                        | Onde               | Observação                                          |
| ------------------------------- | ------------------ | --------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Cliente + build    | URL pública da API                                  |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Cliente + build    | Chave publishable / anon                            |
| `SUPABASE_URL`                  | Servidor           | Pode ser a mesma URL                                |
| `SUPABASE_PUBLISHABLE_KEY`      | Servidor           | Mesma publishable                                   |
| `SUPABASE_SERVICE_ROLE_KEY`     | Só servidor        | Nunca no git nem no bundle do browser               |
| `DATABASE_URL`                  | Opcional           | Connection string Postgres                          |
| `CRON_SECRET`                   | Servidor, opcional | Bearer das rotas de cron                            |
| `RESEND_API_KEY`                | Só servidor        | Envio de convite. Sem ela, o link continua copiável |
| `RESEND_FROM`                   | Só servidor        | Remetente no domínio verificado no Resend           |
| `APP_URL`                       | Servidor           | Origem dos links no e-mail (produção)               |

`VITE_*` entra no JavaScript do cliente no build. Não coloque service role nela.
