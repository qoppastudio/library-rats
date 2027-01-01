# Banco local (Supabase CLI)

As migrações em `migrations/` são a **fonte da verdade** do schema. Não use Drizzle para alterar o banco.

```sh
npx supabase start
npx supabase db reset
npx supabase gen types typescript --local > src/integrations/supabase/types.ts
```

Guia: [`docs/database.md`](../docs/database.md).
