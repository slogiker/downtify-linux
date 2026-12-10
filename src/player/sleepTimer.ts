export const SLEEP_MINUTES = [15, 30, 45, 60, 90] as const;
export type SleepMinutes = (typeof SLEEP_MINUTES)[number];

export function createSleepTimer() {
  let until: number | null = null;
  return {
    start(minutes: SleepMinutes, now: number) { until = now + minutes * 60_000; },
    deadline() { return until; },
    cancel() { until = null; },
    expire(now: number) {
      if (until === null || now < until) return false;
      until = null;
      return true;
    },
  };
}
