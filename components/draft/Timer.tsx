"use client";

import { motion } from "framer-motion";

interface TimerProps {
  remaining: number;
  isMyTurn: boolean;
}

export function Timer({ remaining, isMyTurn }: TimerProps) {
  const isUrgent = remaining <= 10;
  const percentage = Math.max(0, Math.min(100, (remaining / 60) * 100));

  return (
    <div className="flex items-center gap-3">
      {/* Circular timer */}
      <div className="relative w-14 h-14">
        <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
          {/* Background circle */}
          <circle
            cx="28"
            cy="28"
            r="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-arena-border"
          />
          {/* Progress circle */}
          <motion.circle
            cx="28"
            cy="28"
            r="24"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 24}
            strokeDashoffset={2 * Math.PI * 24 * (1 - percentage / 100)}
            className={
              isUrgent
                ? "text-red-500"
                : isMyTurn
                ? "text-accent-amber"
                : "text-accent-blue"
            }
            stroke="currentColor"
            animate={{
              strokeDashoffset: 2 * Math.PI * 24 * (1 - percentage / 100),
            }}
            transition={{ duration: 0.5 }}
          />
        </svg>
        {/* Time text */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.span
            className={`font-mono text-sm font-bold ${
              isUrgent
                ? "text-red-400"
                : isMyTurn
                ? "text-accent-amber"
                : "text-white"
            }`}
            animate={
              isUrgent
                ? { scale: [1, 1.1, 1] }
                : {}
            }
            transition={
              isUrgent
                ? { duration: 0.5, repeat: Infinity }
                : {}
            }
          >
            {remaining}
          </motion.span>
        </div>
      </div>
    </div>
  );
}
