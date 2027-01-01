# Segurança

## Como reportar

Não abra issue pública para vulnerabilidade.

1. Use [GitHub Security Advisories](https://github.com/qoppastudio/library-rats/security/advisories/new), ou
2. Avise a organização [qoppastudio](https://github.com/qoppastudio) em privado.

Inclua o impacto, os passos para reproduzir e, se possível, a versão (commit).

Respondemos o recebimento em até 7 dias e trabalhamos num conserto ou mitigação antes de qualquer disclosure.

## Escopo

Vale reportar: bypass de RLS, vazamento de dados entre clubes, escalada de admin, exposição de `SERVICE_ROLE`, XSS/CSRF em rotas autenticadas.

Não é vulnerabilidade: ranking ou comentários ocultos só na UI (a regra precisa falhar **no banco**); senha recusada pelas regras de `src/lib/password.ts`; instância mal configurada (service role no cliente).

## Prática local

Nunca commite `.env`. A publishable key é pública por desenho; a service role não.
