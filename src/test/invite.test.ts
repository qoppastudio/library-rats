import { describe, expect, it } from "vitest";

import { inviteEmailCopy } from "@/lib/invite-email";
import { inviteAcceptUrl, inviteSignupUrl, parseInviteEmails } from "@/lib/invite";

describe("parseInviteEmails", () => {
  it("splits commas, spaces and semicolons and lowercases", () => {
    expect(parseInviteEmails("Ana@Club.com, bia@club.com; caio@club.com\n dana@club.com")).toEqual({
      emails: ["ana@club.com", "bia@club.com", "caio@club.com", "dana@club.com"],
      invalid: [],
    });
  });

  it("drops duplicates", () => {
    expect(parseInviteEmails("a@b.co A@B.co")).toEqual({ emails: ["a@b.co"], invalid: [] });
  });

  it("collects invalid addresses without throwing", () => {
    expect(parseInviteEmails("ok@club.com not-an-email @x")).toEqual({
      emails: ["ok@club.com"],
      invalid: ["not-an-email", "@x"],
    });
  });
});

describe("inviteEmailCopy", () => {
  it("puts the club name and accept url in subject, text and html", () => {
    const copy = inviteEmailCopy("Clube da Rua", "https://example.com/auth?modo=criar&convite=abc");
    expect(copy.subject).toContain("Clube da Rua");
    expect(copy.text).toContain("https://example.com/auth?modo=criar&convite=abc");
    expect(copy.html).toContain("Clube da Rua");
    expect(copy.html).toContain("modo=criar");
  });

  it("escapes html in the club name", () => {
    const copy = inviteEmailCopy("<img src=x onerror=alert(1)>", "https://example.com/c");
    expect(copy.html).not.toContain("<img");
    expect(copy.html).toContain("&lt;img");
  });
});

describe("inviteSignupUrl", () => {
  it("sends the person to create an account with the invite token", () => {
    expect(inviteSignupUrl("https://example.com/", "11111111-1111-1111-1111-111111111111")).toBe(
      "https://example.com/auth?modo=criar&convite=11111111-1111-1111-1111-111111111111",
    );
  });
});

describe("inviteAcceptUrl", () => {
  it("builds the accept path without a trailing slash on origin", () => {
    expect(inviteAcceptUrl("https://example.com/", "11111111-1111-1111-1111-111111111111")).toBe(
      "https://example.com/convite/11111111-1111-1111-1111-111111111111",
    );
  });
});
