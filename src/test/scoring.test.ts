import { describe, expect, it } from "vitest";

import {
  currentStreak,
  estimateFinishOn,
  longestStreak,
  progressPercent,
  rankMembers,
  scoreFor,
  type MemberStats,
} from "@/lib/scoring";

function member(name: string, over: Partial<MemberStats>): MemberStats {
  return {
    userId: name,
    name,
    avatarPath: null,
    totalAmount: 0,
    readDays: [],
    booksFinished: 0,
    ...over,
  };
}

const ana = member("Ana", {
  totalAmount: 120,
  readDays: ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-10"],
  booksFinished: 1,
});
const bia = member("Bia", {
  totalAmount: 300,
  readDays: ["2027-01-01", "2027-01-05"],
  booksFinished: 2,
});

describe("regras de pontuação do ranking", () => {
  it("dias com leitura conta os dias distintos com registro", () => {
    expect(scoreFor("reading_days", ana)).toBe(4);
    expect(scoreFor("reading_days", member("X", { readDays: ["2027-01-01", "2027-01-01"] }))).toBe(
      1,
    );
  });

  it("total soma páginas ou minutos registrados", () => {
    expect(scoreFor("total_amount", bia)).toBe(300);
  });

  it("livros concluídos conta os livros terminados", () => {
    expect(scoreFor("books_finished", bia)).toBe(2);
  });

  it("sequência usa a maior sequência de dias seguidos", () => {
    expect(scoreFor("streak", ana)).toBe(3);
    expect(scoreFor("streak", bia)).toBe(1);
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(["2026-12-31", "2027-01-01", "2027-01-02"])).toBe(3);
  });

  it("a mesma leitura ordena o ranking de forma diferente conforme a regra", () => {
    expect(rankMembers("reading_days", [ana, bia]).map((m) => m.name)).toEqual(["Ana", "Bia"]);
    expect(rankMembers("total_amount", [ana, bia]).map((m) => m.name)).toEqual(["Bia", "Ana"]);
    expect(rankMembers("books_finished", [ana, bia]).map((m) => m.name)).toEqual(["Bia", "Ana"]);
    expect(rankMembers("streak", [ana, bia]).map((m) => m.name)).toEqual(["Ana", "Bia"]);
  });

  it("empate divide a mesma posição", () => {
    const caio = member("Caio", { totalAmount: 300 });
    const ranked = rankMembers("total_amount", [ana, bia, caio]);
    expect(ranked.map((m) => [m.name, m.position])).toEqual([
      ["Bia", 1],
      ["Caio", 1],
      ["Ana", 3],
    ]);
  });

  it("andamento projeta a data da leitura final pelo ritmo no calendário", () => {
    expect(estimateFinishOn(50, "2027-01-01", "2027-01-10")).toBe("2027-01-20");
    expect(estimateFinishOn(100, "2027-01-01", "2027-01-08")).toBe("2027-01-08");
    expect(estimateFinishOn(0, "2027-01-01", "2027-01-10")).toBeNull();
    expect(estimateFinishOn(40, "2027-01-01", "2027-01-01")).toBe("2027-01-03");
    expect(progressPercent(45, 320)).toBe(14);
    expect(progressPercent(320, 320)).toBe(100);
  });

  it("sequência atual só vale se chegou até hoje ou ontem", () => {
    expect(currentStreak(["2027-01-01", "2027-01-02", "2027-01-03"], "2027-01-03")).toBe(3);
    expect(currentStreak(["2027-01-01", "2027-01-02", "2027-01-03"], "2027-01-04")).toBe(3);
    expect(currentStreak(["2027-01-01", "2027-01-02", "2027-01-03"], "2027-01-05")).toBe(0);
  });
});
