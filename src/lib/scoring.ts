// Ranking rules of a challenge. The creator of the challenge picks one.
export const SCORING_RULES = ["reading_days", "total_amount", "books_finished", "streak"] as const;
export type ScoringRule = (typeof SCORING_RULES)[number];

export interface MemberStats {
  userId: string;
  name: string;
  avatarPath: string | null;
  /** Sum of pages or minutes, in the unit of the group. */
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
