import { inviteSignupUrl } from "./invite";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function inviteEmailCopy(
  groupName: string,
  acceptUrl: string,
): { subject: string; text: string; html: string } {
  const subject = `Convite para ler no clube ${groupName}`;
  const text = [
    `Você foi convidada a entrar no clube "${groupName}" no Library Rats.`,
    "",
    "Crie sua conta com este mesmo e-mail (nome e senha) para aceitar o convite:",
    acceptUrl,
    "",
    "O convite vale 14 dias. Se você não esperava esta mensagem, ignore.",
  ].join("\n");
  const safeName = escapeHtml(groupName);
  const safeUrl = escapeHtml(acceptUrl);
  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;background:#f4efe6;color:#1c1917;font-family:Georgia,'Times New Roman',serif;">
    <div style="max-width:32rem;margin:2rem auto;padding:1.75rem;background:#fffaf3;border:1px solid #e7e0d4;border-radius:10px;">
      <p style="margin:0 0 0.25rem;font-size:0.8rem;letter-spacing:0.08em;text-transform:uppercase;color:#78716c;">Library Rats</p>
      <h1 style="margin:0 0 0.75rem;font-size:1.6rem;line-height:1.25;">${safeName}</h1>
      <p style="margin:0 0 1.25rem;font-size:1.05rem;line-height:1.5;">
        Te chamaram para ler junto. Crie sua conta com este mesmo e-mail para aceitar.
      </p>
      <p style="margin:0 0 1.5rem;">
        <a href="${safeUrl}" style="display:inline-block;background:#1c1917;color:#fffaf3;text-decoration:none;padding:0.75rem 1.1rem;border-radius:10px;font-family:system-ui,sans-serif;font-size:0.95rem;">
          Criar conta e aceitar
        </a>
      </p>
      <p style="margin:0;font-size:0.85rem;color:#78716c;font-family:system-ui,sans-serif;">
        Vale 14 dias. Se o botão não abrir, copie: ${safeUrl}
      </p>
    </div>
  </body>
</html>`;
  return { subject, text, html };
}

export function inviteEmailPayload(groupName: string, origin: string, token: string) {
  const acceptUrl = inviteSignupUrl(origin, token);
  return { acceptUrl, ...inviteEmailCopy(groupName, acceptUrl) };
}
