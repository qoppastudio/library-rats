export const INVITE_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
export const MAX_INVITES_PER_SEND = 20;

export function parseInviteEmails(raw: string): { emails: string[]; invalid: string[] } {
  const parts = raw
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const invalid: string[] = [];
  const seen = new Set<string>();
  const emails: string[] = [];
  for (const part of parts) {
    const email = part.toLowerCase();
    if (!INVITE_EMAIL_RE.test(email) || email.length > 254) {
      invalid.push(part);
      continue;
    }
    if (!seen.has(email)) {
      seen.add(email);
      emails.push(email);
    }
  }
  return { emails, invalid };
}

export function inviteAcceptUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/convite/${token}`;
}

/** Link do e-mail: a pessoa cria a conta (nome e senha) antes de entrar no clube. */
export function inviteSignupUrl(origin: string, token: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/auth?modo=criar&convite=${token}`;
}

export function inviteStatusLabel(status: string): string {
  switch (status) {
    case "pending":
      return "Aguardando";
    case "accepted":
      return "Entrou";
    case "cancelled":
      return "Cancelado";
    case "expired":
      return "Expirou";
    default:
      return status;
  }
}
