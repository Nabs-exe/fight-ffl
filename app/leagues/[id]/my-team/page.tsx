"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { useAuthStore } from "@/store/authStore";
import type { RosterWithPicks, FightStatus } from "@/types";

interface TeamData {
  roster: RosterWithPicks;
  total_points: number;
  fighter_details: Array<{
    fighter_id: string;
    name: string;
    nickname: string | null;
    weight_class: string;
    is_captain: boolean;
    points: number;
    fight_status: FightStatus;
    breakdown: Record<string, number>;
  }>;
}

export default function MyTeamPage() {
  const params = useParams();
  const leagueId = params.id as string;
  const { token } = useAuthStore();
  const [team, setTeam] = useState<TeamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingCaptain, setSettingCaptain] = useState<string | null>(null);

  useEffect(() => {
    async function fetchTeam() {
      try {
        const res = await fetch(`/api/leagues/${leagueId}/my-team`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (data.success) setTeam(data.data);
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchTeam();
  }, [leagueId, token]);

  async function setCaptain(fighterId: string) {
    setSettingCaptain(fighterId);
    try {
      const res = await fetch(`/api/leagues/${leagueId}/my-team/captain`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fighter_id: fighterId }),
      });
      const data = await res.json();
      if (data.success) {
        setTeam((prev) =>
          prev
            ? {
                ...prev,
                fighter_details: prev.fighter_details.map((f) => ({
                  ...f,
                  is_captain: f.fighter_id === fighterId,
                })),
              }
            : prev
        );
        showToast({ type: "success", title: "Captain updated!" });
      }
    } catch {
      showToast({ type: "error", title: "Failed to update captain" });
    } finally {
      setSettingCaptain(null);
    }
  }

  const fightStatusColors: Record<FightStatus, { badge: "upcoming" | "live" | "ended" | "red"; label: string }> = {
    SCHEDULED: { badge: "upcoming", label: "Scheduled" },
    LIVE: { badge: "live", label: "Fighting" },
    COMPLETED: { badge: "ended", label: "Completed" },
    CANCELLED: { badge: "red", label: "Cancelled" },
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!team) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <Card>
          <p className="text-arena-muted text-center py-8">
            Team not found. You may not be in this league.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-black text-white">
          MY TEAM
        </h1>
        <div className="text-right">
          <p className="text-xs text-arena-muted uppercase tracking-wider">
            Total Points
          </p>
          <p className="font-mono text-3xl font-bold text-white">
            {team.total_points.toFixed(1)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {team.fighter_details.map((fighter, i) => {
          const status = fightStatusColors[fighter.fight_status];

          return (
            <motion.div
              key={fighter.fighter_id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card
                className={`${
                  fighter.is_captain
                    ? "border-accent-amber/40 bg-gradient-to-r from-accent-amber/5 to-transparent"
                    : ""
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-white text-lg">
                        {fighter.name}
                      </p>
                      {fighter.is_captain && (
                        <Badge variant="amber">Captain (1.5x)</Badge>
                      )}
                      <Badge variant={status.badge}>{status.label}</Badge>
                    </div>
                    {fighter.nickname && (
                      <p className="text-xs text-arena-muted italic">
                        &quot;{fighter.nickname}&quot;
                      </p>
                    )}
                    <Badge variant="blue" className="mt-1">
                      {fighter.weight_class}
                    </Badge>

                    {/* Score Breakdown */}
                    {Object.keys(fighter.breakdown).length > 0 && (
                      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1">
                        {Object.entries(fighter.breakdown).map(
                          ([key, value]) => (
                            <div
                              key={key}
                              className="flex justify-between text-xs"
                            >
                              <span className="text-arena-muted capitalize">
                                {key.replace(/_/g, " ")}
                              </span>
                              <span
                                className={`font-mono font-bold ${
                                  value > 0
                                    ? "text-green-400"
                                    : value < 0
                                    ? "text-red-400"
                                    : "text-arena-muted"
                                }`}
                              >
                                {value > 0 ? "+" : ""}
                                {value}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono text-2xl font-bold text-white">
                      {fighter.points.toFixed(1)}
                    </p>
                    <p className="text-[10px] text-arena-muted uppercase">
                      pts
                    </p>
                    {!fighter.is_captain && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 text-xs"
                        disabled={settingCaptain === fighter.fighter_id}
                        onClick={() => setCaptain(fighter.fighter_id)}
                      >
                        {settingCaptain === fighter.fighter_id
                          ? "..."
                          : "Set Captain"}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
