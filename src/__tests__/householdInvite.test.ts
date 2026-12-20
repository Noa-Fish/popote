import { describe, expect, it } from "vitest";
import {
  generateInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
} from "../domain/models/household";

describe("household invite codes", () => {
  it("generates valid POP-XXXX codes", () => {
    for (let i = 0; i < 10; i++) {
      const code = generateInviteCode();
      expect(code).toMatch(/^POP-[A-Z0-9]{4}$/);
      expect(isValidInviteCode(code)).toBe(true);
    }
  });

  it("normalizes short codes, lowercase, and whitespace", () => {
    expect(normalizeInviteCode("  pop-7k2m ")).toBe("POP-7K2M");
    expect(normalizeInviteCode("7k2m")).toBe("POP-7K2M");
    expect(isValidInviteCode("7k2m")).toBe(true);
  });

  it("rejects malformed invite codes", () => {
    expect(isValidInviteCode("")).toBe(false);
    expect(isValidInviteCode("POP-12")).toBe(false);
    expect(isValidInviteCode("BAD-1234")).toBe(false);
    expect(isValidInviteCode("POP-12345")).toBe(false);
  });
});
