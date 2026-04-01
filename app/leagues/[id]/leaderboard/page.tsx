"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { RankRow } from "@/components/leaderboard/RankRow";
import { ScoreFeed } from "@/components/leaderboard/ScoreFeed";
import { useAuthStore } from "@/store/authStore";
import { useSocket } from "@/hooks/useSocket";
import type { LeaderboardEntry, ScoreUpdate } from "@/types";

interface ScoreEvent {
  id: string;
  user: string;
  fighter: string;
  points: number;
  reason: string;
  timestamp: number;
}

export default function LeaderboardPage() {
  const params = useParams();
  const leagueId = params.id as string;
  const { user, token } = useAuthStore();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [scoreEvents, setScoreEvents] = useState<ScoreEvent[]>([]);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // WebSocket for live updates
  useSocket(leagueId, {
    onScoreUpdate: (data: ScoreUpdate) => {
      setEntries((prev) => {
        const updated = prev.map((entry) => {
          if (entry.roster_id === data.roster_id) {
            return {
              ...entry,
              total_points: data.total_points,
              fighter_scores: entry.fighter_scores.map((fs) =>
                fs.fighter.id === data.fighter_id
                  ? { ...fs, points: data.breakdown.total ?? fs.points }
                  : fs
              ),
            };
          }
          return entry;
        });
        return updated.sort((a, b) => b.total_points - a.total_points);
      });

      // Add to score feed
      const entry = entries.find((e) => e.roster_id === data.roster_id);
      const fighter = entry?.fighter_scores.find(
        (fs) => fs.fighter.id === data.fighter_id
      );
      if (entry && fighter) {
        setScoreEvents((prev) => [
          {
            id: Math.random().toString(36).slice(2),
            user: entry.user.username,
            fighter: fighter.fighter.name,
            points: data.points_delta,
            reason: Object.entries(data.breakdown)
              .filter(([k]) => k !== "total")
              .map(([k, v]) => `${k}: ${v > 0 ? "+" : ""}${v}`)
              .join(", "),
            timestamp: Date.now(),
          },
          ...prev.slice(0, 49),
        ]);
      }
    },
  });

  useEffect(() => {
    async function fetchLeaderboard() {
      try {
        const res = await fetch(`/api/leagues/${leagueId}/leaderboard`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (data.success) {
          setEntries(data.data ?? []);
        }
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchLeaderboard();
  }, [leagueId, token]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading text-2xl font-black text-white">
        LEADERBOARD
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Rankings */}
        <div className="lg:col-span-2 space-y-2">
          {entries.length === 0 ? (
            <Card>
              <p className="text-arena-muted text-center py-8">
                No scores yet. Waiting for fights to begin.
              </p>
            </Card>
          ) : (
            entries.map((entry, index) => (
              <RankRow
                key={entry.roster_id}
                entry={entry}
                rank={index + 1}
                isCurrentUser={entry.user.id === user?.id}
                expanded={expandedRow === entry.roster_id}
                onToggle={() =>
                  setExpandedRow(
                    expandedRow === entry.roster_id
                      ? null
                      : entry.roster_id
                  )
                }
              />
            ))
          )}
        </div>

        {/* Score Feed */}
        <div className="lg:col-span-1">
          <ScoreFeed events={scoreEvents} />
        </div>
      </div>
    </div>
  );
}
