# Self-host

O Library Rats é um app Node (TanStack Start) + um backend Postgres/Auth/Storage. Você escolhe os provedores. **Sugestão:** [Supabase](https://supabase.com) para o backend e [Railway](https://railway.app) (ou qualquer host Node) para o app.

## 1. Backend

1. Local: `npx supabase start` (Docker). Hosted: projeto no Supabase e `npx supabase db push --remote`.
2. Siga [`docs/database.md`](database.md).
3. Copie `.env.example` para `.env` e preencha URL e chaves do `start` ou do dashboard.

## 2. App local

```sh
npm i
npm run dev
```

Abra a URL que o Vite imprimir. Crie uma conta e um clube para validar o banco.

```sh
npm test
npm run lint
```

## 3. Produção (sugestão: Railway)

1. Build: `npm run build` (Nitro, preset `node-server`).
2. Start: `npm start` → `node .output/server/index.mjs`.
3. Variáveis no host: as mesmas do `.env` (sem commitar o arquivo). Defina `PORT` se a plataforma exigir.
4. No Auth, coloque a URL pública em Site URL e Redirect URLs (`/reset-password` e `/convite/**`).

## 4. E-mail de convite (sugestão: Resend)

O Library Rats envia o convite do clube pelo [Resend](https://resend.com) (SDK no servidor Nitro, chave fora do browser). Sem as variáveis, o convite é criado e quem administra copia o link.

1. Crie uma API key com permissão só de envio.
2. Verifique um domínio (de preferência um subdomínio tipo `mail.seudominio.com`) e use um `from` desse domínio. O `onboarding@resend.dev` só entrega para o e-mail da sua conta Resend.
3. No host (Railway etc.): `RESEND_API_KEY`, `RESEND_FROM` (`Library Rats <convites@mail.seudominio.com>`), `APP_URL` com a URL pública.

Qualquer plataforma que rode Node 22+ e sirva o output do Nitro serve. O preset não é Cloudflare.
