import { describe, expect, it } from "vitest";

import { passwordProblems } from "@/lib/password";

describe("senha segura", () => {
  it("aceita 8 caracteres com letras e números", () => {
    expect(passwordProblems("leitura27")).toEqual([]);
  });

  it("recusa senha com menos de 8 caracteres", () => {
    expect(passwordProblems("abc1234")).toContain("Use pelo menos 8 caracteres.");
  });

  it("recusa senha sem número", () => {
    expect(passwordProblems("somenteletras")).toContain("Inclua pelo menos um número.");
  });

  it("recusa senha sem letra", () => {
    expect(passwordProblems("1234567890")).toContain("Inclua pelo menos uma letra.");
  });
});
