# Library Rats

Clube do livro em grupo: desafios, registro de leitura, roleta de livros e ranking para manter o hábito.

**Library Rats** é um projeto open-source da [Qoppa Studio](https://github.com/qoppastudio) (MIT). Você hospeda a sua instância com as credenciais que escolher. Não há hotsite: `/` entra no sistema (login ou clubes).

English: a GymRats-style reading club — groups, challenges, check-ins, a book roulette and rankings. Self-host with your own Postgres/Auth (we suggest [Supabase](https://supabase.com) + [Railway](https://railway.app)). See the Portuguese docs below for the database steps.

## O que tem nesta versão

- Conta por e-mail e senha, perfil com nome e foto
- Clubes (mesmo livro ou livros livres; páginas, minutos ou andamento pela edição)
- Desafios com ranking (dias, total lido, livros concluídos ou sequência)
- Roleta de indicações (só a pessoa admin gira)
- Ritmo e comentários com visibilidade definida por clube

## Stack

TanStack Start (React) + Postgres/Auth/Storage via cliente Supabase e RLS. Independente de um vendor: qualquer projeto compatível com essa API serve. **Sugestão:** Supabase (hosted ou CLI local) e Railway para o Node.

## Quick start

```sh
git clone https://github.com/qoppastudio/library-rats.git
cd library-rats
cp .env.example .env
npm i
```

1. Preencha `.env` (veja [`.env.example`](.env.example)).
2. Suba o banco: `npx supabase start` (Docker). Detalhes em [`docs/database.md`](docs/database.md).
3. `npm run dev`
4. `npm test`

Self-host e deploy: [`docs/self-host.md`](docs/self-host.md). Convites por e-mail: [Resend](https://resend.com) no servidor (`RESEND_API_KEY`).

## Contribuir

[CONTRIBUTING.md](CONTRIBUTING.md) · [Código de conduta](CODE_OF_CONDUCT.md) · [Segurança](SECURITY.md)
