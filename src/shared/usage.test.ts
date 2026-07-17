import { describe, expect, it } from "vitest";
import { canSpendAnalysis, incrementUsage, todayKey } from "./usage";

describe("usage helpers", () => {
  const now = new Date("2026-06-18T12:00:00Z");

  it("uses an ISO day key", () => {
    expect(todayKey(now)).toBe("2026-06-18");
  });

  it("allows spending under the daily limit", () => {
    expect(canSpendAnalysis({ day: "2026-06-18", count: 1 }, 2, now)).toBe(true);
    expect(canSpendAnalysis({ day: "2026-06-18", count: 2 }, 2, now)).toBe(false);
  });

  it("resets counts for a new day", () => {
    expect(incrementUsage({ day: "2026-06-17", count: 20 }, now)).toEqual({ day: "2026-06-18", count: 1 });
  });
});
