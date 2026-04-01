"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import type { LeaderboardEntry } from "@/types";

interface RankRowProps {
  entry: LeaderboardEntry;
  rank: number;
  isCurrentUser: boolean;
  expanded: boolean;
  onToggle: () => void;
}

function getRankStyle(rank: number): string {
  switch (rank) {
    case 1:
      return "text-accent-amber";
    case 2:
      return "text-gray-300";
    case 3:
      return "text-amber-700";
    default:
      return "text-arena-muted";
  }
}

export function RankRow({
  entry,
  rank,
  isCurrentUser,
  expanded,
  onToggle,
}: RankRowProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ layout: { type: "spring", stiffness: 500, damping: 30 } }}
    >
      <div
        onClick={onToggle}
        className={`rounded-xl border transition-all cursor-pointer ${
          isCurrentUser
            ? "bg-accent-blue/10 border-accent-blue/30"
            : "bg-arena-surface border-arena-border hover:border-arena-muted"
        }`}
      >
        {/* Main Row */}
        <div className="flex items-center gap-4 px-4 py-3">
          {/* Rank */}
          <motion.span
            layout="position"
            className={`font-heading text-2xl font-black w-8 text-center ${getRankStyle(rank)}`}
          >
            {rank}
          </motion.span>

          {/* Avatar */}
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 ${
              isCurrentUser
                ? "bg-accent-blue/30 border border-accent-blue/50"
                : "bg-arena-bg border border-arena-border"
            }`}
          >
            {entry.user.username.charAt(0).toUpperCase()}
          </div>

          {/* Name */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-bold text-white text-sm truncate">
                {entry.user.username}
              </p>
              {isCurrentUser && (
                <Badge variant="blue">You</Badge>
              )}
            </div>
            <p className="text-xs text-arena-muted">
              {entry.fighter_scores.length} fighter
              {entry.fighter_scores.length !== 1 ? "s" : ""}
            </p>
          </div>

          {/* Points */}
          <div className="text-right shrink-0">
            <motion.p
              layout="position"
              className="font-mono text-xl font-bold text-white"
            >
              {entry.total_points.toFixed(1)}
            </motion.p>
            <p className="text-[10px] text-arena-muted uppercase">pts</p>
          </div>

          {/* Expand indicator */}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`text-arena-muted transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>

        {/* Expanded Fighter Breakdown */}
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-arena-border px-4 py-3 space-y-2"
          >
            {entry.fighter_scores.map((fs) => (
              <div
                key={fs.fighter.id}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">
                    {fs.fighter.name}
                  </span>
                  {fs.is_captain && (
                    <Badge variant="amber">C</Badge>
                  )}
                  <Badge variant="blue">{fs.fighter.weight_class}</Badge>
                </div>
                <span className="font-mono font-bold text-white">
                  {fs.points.toFixed(1)}
                  {fs.is_captain && (
                    <span className="text-accent-amber text-xs ml-1">
                      (1.5x)
                    </span>
                  )}
                </span>
              </div>
            ))}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
