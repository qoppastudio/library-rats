// Ranking rules of a challenge. The creator of the challenge picks one.
export const SCORING_RULES = ["reading_days", "total_amount", "books_finished", "streak"] as const;
export type ScoringRule = (typeof SCORING_RULES)[number];

export interface MemberStats {
  userId: string;
  name: string;
  avatarPath: string | null;
  /** Sum of pages/minutes, or latest percent (0–100) when the group tracks progress. */
  totalAmount: number;
  /** Distinct days with a reading check-in, as YYYY-MM-DD. */
  readDays: string[];
  booksFinished: number;
}

export interface RankedMember extends MemberStats {
  score: number;
  position: number;
}

export function isScoringRule(value: string): value is ScoringRule {
  return (SCORING_RULES as readonly string[]).includes(value);
}

function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.round(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}

function sortedDayNumbers(days: string[]): number[] {
  return [...new Set(days.map(dayNumber))].sort((a, b) => a - b);
}

function fromDayNumber(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Projects the finish date from current percent, assuming the reader started at 0%
 * on firstDay and reached `percent` on lastDay at a steady calendar pace.
 */
export function progressPercent(page: number, total: number): number {
  if (total <= 0 || page <= 0) return 0;
  return Math.min(100, Math.round((100 * page) / total));
}

export function progressFraction(page: number, total: number): string {
  return `${page}/${total}`;
}

export function estimateFinishOn(
  percent: number,
  firstDay: string,
  lastDay: string,
): string | null {
  if (percent >= 100) return lastDay;
  if (percent <= 0) return null;
  const span = dayNumber(lastDay) - dayNumber(firstDay) + 1;
  if (span < 1) return null;
  const extra = Math.ceil((100 - percent) / (percent / span));
  return fromDayNumber(dayNumber(lastDay) + extra);
}

/** Longest run of consecutive days with reading. */
export function longestStreak(days: string[]): number {
  let best = 0;
  let run = 0;
  let previous: number | undefined;
  for (const n of sortedDayNumbers(days)) {
    run = previous !== undefined && n === previous + 1 ? run + 1 : 1;
    if (run > best) best = run;
    previous = n;
  }
  return best;
}

/** Run of consecutive days that is still alive: it ends today or yesterday. */
export function currentStreak(days: string[], today: string): number {
  const set = new Set(sortedDayNumbers(days));
  const t = dayNumber(today);
  let cursor = set.has(t) ? t : t - 1;
  let run = 0;
  while (set.has(cursor)) {
    run += 1;
    cursor -= 1;
  }
  return run;
}

export function scoreFor(rule: ScoringRule, stats: MemberStats): number {
  switch (rule) {
    case "reading_days":
      return new Set(stats.readDays).size;
    case "total_amount":
      return stats.totalAmount;
    case "books_finished":
      return stats.booksFinished;
    case "streak":
      return longestStreak(stats.readDays);
  }
}

/** Highest score first; members with the same score share a position. */
export function rankMembers(rule: ScoringRule, members: MemberStats[]): RankedMember[] {
  const scored = members
    .map((m) => ({ ...m, score: scoreFor(rule, m), position: 0 }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "pt-BR"));
  scored.forEach((m, i) => {
    const prev = scored[i - 1];
    m.position = prev && prev.score === m.score ? prev.position : i + 1;
  });
  return scored;
}
