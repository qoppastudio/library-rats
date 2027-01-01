import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import type { ScoringRule } from "./scoring";

export const todayString = () => format(new Date(), "yyyy-MM-dd");

export function formatDay(day: string): string {
  return format(parseISO(day), "d 'de' MMM", { locale: ptBR });
}

export function formatDateTime(iso: string): string {
  return format(parseISO(iso), "d 'de' MMM, HH:mm", { locale: ptBR });
}

export function unitLabel(unit: string, amount = 2): string {
  if (unit === "minutes") return amount === 1 ? "minuto" : "minutos";
  return amount === 1 ? "página" : "páginas";
}

export function formatLabel(format: string): string {
  return format === "shared" ? "Leitura conjunta" : "Livros livres";
}

export function ruleLabel(rule: string, unit: string): string {
  switch (rule) {
    case "reading_days":
      return "Dias com leitura";
    case "total_amount":
      return unit === "minutes" ? "Total de minutos" : "Total de páginas";
    case "books_finished":
      return "Livros concluídos";
    default:
      return "Sequência de dias";
  }
}

export function scoreLabel(rule: ScoringRule, unit: string, score: number): string {
  switch (rule) {
    case "reading_days":
      return score === 1 ? "dia" : "dias";
    case "total_amount":
      return unitLabel(unit, score);
    case "books_finished":
      return score === 1 ? "livro" : "livros";
    case "streak":
      return score === 1 ? "dia seguido" : "dias seguidos";
  }
}

export type ChallengeStatus = "upcoming" | "active" | "ended";

export function challengeStatus(startsOn: string, endsOn: string, today: string): ChallengeStatus {
  if (today < startsOn) return "upcoming";
  if (today > endsOn) return "ended";
  return "active";
}

/** Readable message for a failed save. Database rules answer in Portuguese with code P0001. */
export function friendlyError(error: unknown): string {
  const e = error as { message?: string; code?: string; details?: string } | null;
  const message = e?.message || e?.details || "";
  if (e?.code === "P0001" && message) return message;
  if (/convite|e-mail|Entre na sua conta|já participa/i.test(message)) return message;
  if (e?.code === "23505") return "Isso já foi registrado.";
  if (e?.code === "42501") return "Você não tem permissão para fazer isso.";
  return "Algo deu errado. Tente de novo.";
}
