"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/Card";

interface ScoreEvent {
  id: string;
  user: string;
  fighter: string;
  points: number;
  reason: string;
  timestamp: number;
}

interface ScoreFeedProps {
  events: ScoreEvent[];
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

export function ScoreFeed({ events }: ScoreFeedProps) {
  return (
    <div className="space-y-3">
      <h3 className="font-heading font-bold text-white text-sm">
        LIVE SCORING
      </h3>

      <Card className="p-3 max-h-[500px] overflow-y-auto">
        {events.length === 0 ? (
          <p className="text-arena-muted text-xs text-center py-6">
            Scoring events will appear here during live fights.
          </p>
        ) : (
          <AnimatePresence initial={false}>
            {events.map((event) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, x: 20, height: 0 }}
                animate={{ opacity: 1, x: 0, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="py-2 border-b border-arena-border last:border-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs">
                      <span className="font-bold text-white">
                        {event.fighter}
                      </span>
                      <span className="text-arena-muted">
                        {" "}
                        ({event.user})
                      </span>
                    </p>
                    {event.reason && (
                      <p className="text-[10px] text-arena-muted mt-0.5 truncate">
                        {event.reason}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono text-sm font-bold ${
                        event.points > 0
                          ? "text-green-400"
                          : event.points < 0
                          ? "text-red-400"
                          : "text-arena-muted"
                      }`}
                    >
                      {event.points > 0 ? "+" : ""}
                      {event.points.toFixed(1)}
                    </p>
                    <p className="text-[9px] text-arena-muted">
                      {timeAgo(event.timestamp)}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </Card>
    </div>
  );
}
