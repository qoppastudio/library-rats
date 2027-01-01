import { createServerFn } from "@tanstack/react-start";
import { Resend } from "resend";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { inviteEmailPayload } from "@/lib/invite-email";
import { isUuid } from "@/lib/queries";

type MailResult = { emailed: boolean };

function resolveOrigin(clientOrigin: string): string | null {
  const configured = process.env["APP_URL"]?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  try {
    const url = new URL(clientOrigin);
    if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
  } catch {
    return null;
  }
  return null;
}

export const sendInviteEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown): { token: string; origin: string } => {
    const data = input as { token?: unknown; origin?: unknown };
    if (typeof data.token !== "string" || !isUuid(data.token)) {
      throw new Error("Convite inválido.");
    }
    if (typeof data.origin !== "string" || data.origin.length > 300) {
      throw new Error("Origem inválida.");
    }
    return { token: data.token, origin: data.origin };
  })
  .handler(async ({ data, context }): Promise<MailResult> => {
    const apiKey = process.env["RESEND_API_KEY"]?.trim();
    const from = process.env["RESEND_FROM"]?.trim();
    if (!apiKey || !from) return { emailed: false };

    const origin = resolveOrigin(data.origin);
    if (!origin) return { emailed: false };

    const { data: invite, error } = await context.supabase
      .from("group_invites")
      .select("email, status, expires_at, groups(name)")
      .eq("token", data.token)
      .maybeSingle();
    if (error || !invite || invite.status !== "pending") return { emailed: false };
    if (invite.expires_at <= new Date().toISOString()) return { emailed: false };

    const group = invite.groups;
    const groupName = (Array.isArray(group) ? group[0]?.name : group?.name) || "clube";
    const payload = inviteEmailPayload(groupName, origin, data.token);

    const resend = new Resend(apiKey);
    const sent = await resend.emails.send({
      from,
      to: [invite.email],
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    });
    if (sent.error) {
      console.error("[resend]", sent.error.message);
      return { emailed: false };
    }
    return { emailed: true };
  });
