import { useState, useEffect, useMemo } from "react";

interface CountdownResult {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  isExpired: boolean;
}

function calculateTimeLeft(targetDate: Date): CountdownResult {
  const now = new Date().getTime();
  const target = new Date(targetDate).getTime();
  const diff = Math.max(0, target - now);

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    totalSeconds,
    isExpired: diff <= 0,
  };
}

/**
 * Countdown hook for target dates.
 * Updates every second until expired.
 */
export function useCountdown(targetDate: Date | string): CountdownResult {
  const target = useMemo(
    () => (typeof targetDate === "string" ? new Date(targetDate) : targetDate),
    [targetDate]
  );

  const [timeLeft, setTimeLeft] = useState<CountdownResult>(() =>
    calculateTimeLeft(target)
  );

  useEffect(() => {
    const result = calculateTimeLeft(target);
    setTimeLeft(result);

    if (result.isExpired) return;

    const interval = setInterval(() => {
      const updated = calculateTimeLeft(target);
      setTimeLeft(updated);

      if (updated.isExpired) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [target]);

  return timeLeft;
}
