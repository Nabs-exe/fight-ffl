"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuthStore } from "@/store/authStore";
import type { GameSession } from "@/types";

export default function GameHistoryPage() {
  const { token } = useAuthStore();
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchHistory() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch("/api/game/history", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) setSessions(data.data ?? []);
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, [token]);

  const stats = {
    total: sessions.length,
    wins: sessions.filter((s) => s.winner === "player").length,
    losses: sessions.filter((s) => s.winner === "cpu").length,
    draws: sessions.filter(
      (s) => s.winner !== "player" && s.winner !== "cpu"
    ).length,
    totalCoins: sessions.reduce((sum, s) => sum + s.coins_earned, 0),
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading text-2xl font-black text-white">
        FIGHT HISTORY
      </h1>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Fights", value: stats.total },
          { label: "Wins", value: stats.wins },
          { label: "Losses", value: stats.losses },
          { label: "Draws", value: stats.draws },
          { label: "Coins", value: stats.totalCoins },
        ].map((s) => (
          <Card key={s.label} className="text-center py-3">
            <p className="font-mono text-xl font-bold text-white">{s.value}</p>
            <p className="text-[10px] text-arena-muted uppercase tracking-wider">
              {s.label}
            </p>
          </Card>
        ))}
      </div>

      {/* Session List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <Card>
          <p className="text-arena-muted text-center py-8">
            No fights yet. Head to the Octagon to start battling!
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {sessions.map((session, i) => (
            <motion.div
              key={session.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <Card className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <Badge
                    variant={
                      session.winner === "player"
                        ? "green"
                        : session.winner === "cpu"
                        ? "red"
                        : "default"
                    }
                  >
                    {session.winner === "player"
                      ? "WIN"
                      : session.winner === "cpu"
                      ? "LOSS"
                      : "DRAW"}
                  </Badge>
                  <div>
                    <p className="font-bold text-white text-sm">
                      vs {session.opponent_type.toUpperCase()}
                    </p>
                    <p className="text-xs text-arena-muted">
                      {new Date(session.created_at).toLocaleDateString()}{" "}
                      {new Date(session.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-accent-amber">
                    +{session.coins_earned}
                  </p>
                  <p className="text-[10px] text-arena-muted">coins</p>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
