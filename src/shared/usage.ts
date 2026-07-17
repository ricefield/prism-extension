import type { DailyUsage } from "./types";

export function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function canSpendAnalysis(usage: DailyUsage | undefined, dailyLimit: number, now = new Date()): boolean {
  if (dailyLimit <= 0) {
    return false;
  }

  if (!usage || usage.day !== todayKey(now)) {
    return true;
  }

  return usage.count < dailyLimit;
}

export function incrementUsage(usage: DailyUsage | undefined, now = new Date()): DailyUsage {
  const day = todayKey(now);
  if (!usage || usage.day !== day) {
    return { day, count: 1 };
  }

  return { day, count: usage.count + 1 };
}
