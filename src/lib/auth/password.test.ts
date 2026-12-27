import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("scrypt password hashing", () => {
  it("hashes with a unique salt and verifies matching passwords", () => {
    const h1 = hashPassword("SecretStem2026!");
    const h2 = hashPassword("SecretStem2026!");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("SecretStem2026!", h1)).toBe(true);
    expect(verifyPassword("SecretStem2026!", h2)).toBe(true);
  });

  it("rejects wrong passwords and malformed hashes safely", () => {
    const hash = hashPassword("CorrectHorse123");
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
    expect(verifyPassword("", hash)).toBe(false);
    expect(verifyPassword("CorrectHorse123", null)).toBe(false);
    expect(verifyPassword("CorrectHorse123", "not-a-valid-hash")).toBe(false);
  });
});
