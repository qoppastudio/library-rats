import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import { estimateFinishOn, progressFraction, progressPercent, type ScoringRule } from "./scoring";

export const todayString = () => format(new Date(), "yyyy-MM-dd");

export function formatDay(day: string): string {
  return format(parseISO(day), "d 'de' MMM", { locale: ptBR });
}

export function formatDateTime(iso: string): string {
  return format(parseISO(iso), "d 'de' MMM, HH:mm", { locale: ptBR });
}

export function unitLabel(unit: string, amount = 2): string {
  if (unit === "minutes") return amount === 1 ? "minuto" : "minutos";
  if (unit === "progress") return "%";
  return amount === 1 ? "página" : "páginas";
}

export function unitNoun(unit: string): string {
  if (unit === "minutes") return "minutos";
  if (unit === "progress") return "andamento do livro";
  return "páginas";
}

export function checkInAmountLabel(unit: string): string {
  if (unit === "minutes") return "Minutos de leitura";
  if (unit === "progress") return "Página atual";
  return "Páginas lidas";
}

export function progressLabel(page: number, total: number): string {
  return `${progressFraction(page, total)} (${progressPercent(page, total)}%)`;
}

export function checkInSummary(unit: string, amount: number, totalPages?: number): string {
  if (unit === "progress") {
    if (totalPages && totalPages > 0) return `está em ${progressLabel(amount, totalPages)}`;
    return `está na página ${amount}`;
  }
  return `leu ${amount} ${unitLabel(unit, amount)}`;
}

export function formatAmount(unit: string, amount: number, totalPages?: number): string {
  if (unit === "progress") {
    if (totalPages && totalPages > 0 && amount > 0) return progressLabel(amount, totalPages);
    if (amount > 0) return `${amount}%`;
    return "0%";
  }
  return String(amount);
}

export function finishEtaCopy(
  percent: number,
  firstDay: string | undefined,
  lastDay: string | undefined,
  endsOn: string,
): string {
  if (percent >= 100 && lastDay) return `Leitura final em ${formatDay(lastDay)}.`;
  if (!firstDay || !lastDay || percent <= 0) {
    return "Registre o andamento para estimar a leitura final.";
  }
  const finish = estimateFinishOn(percent, firstDay, lastDay);
  if (!finish) return "Registre o andamento para estimar a leitura final.";
  if (finish > endsOn) {
    return `No ritmo atual, a leitura final fica em ${formatDay(finish)} — depois do prazo.`;
  }
  return `No ritmo atual, a leitura final é em ${formatDay(finish)}.`;
}

export function formatLabel(format: string): string {
  return format === "shared" ? "Leitura conjunta" : "Livros livres";
}

export function ruleLabel(rule: string, unit: string): string {
  switch (rule) {
    case "reading_days":
      return "Dias com leitura";
    case "total_amount":
      if (unit === "minutes") return "Total de minutos";
      if (unit === "progress") return "Andamento do livro";
      return "Total de páginas";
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
  if (/convite|e-mail|Entre na sua conta|já participa|edição|páginas/i.test(message))
    return message;
  if (e?.code === "23505") return "Isso já foi registrado.";
  if (e?.code === "42501") return "Você não tem permissão para fazer isso.";
  return "Algo deu errado. Tente de novo.";
}
