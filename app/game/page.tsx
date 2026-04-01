"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { BattleArena } from "@/components/game/BattleArena";
import { useAuthStore } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";
import type { CustomFighter } from "@/types";

export default function GamePage() {
  const { user, token } = useAuthStore();
  const { phase, reset } = useGameStore();
  const [fighters, setFighters] = useState<CustomFighter[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFighter, setSelectedFighter] = useState<CustomFighter | null>(
    null
  );
  const [gameActive, setGameActive] = useState(false);

  useEffect(() => {
    async function fetchFighters() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch("/api/game/fighters", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) setFighters(data.data ?? []);
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchFighters();
  }, [token]);

  function startFight(fighter: CustomFighter) {
    setSelectedFighter(fighter);
    reset();
    setGameActive(true);
  }

  if (gameActive && selectedFighter) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" size="sm" onClick={() => setGameActive(false)}>
            &larr; Back
          </Button>
          {phase === "fightEnd" && (
            <Button variant="primary" size="sm" onClick={() => {
              reset();
              setGameActive(false);
            }}>
              New Fight
            </Button>
          )}
        </div>
        <BattleArena playerFighter={selectedFighter} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-8">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="arena-container p-8 text-center"
      >
        <h1 className="font-heading text-3xl md:text-5xl font-black text-white mb-2">
          OCTAGON BATTLE
        </h1>
        <p className="text-arena-muted text-lg mb-6">
          Build a fighter. Step into the octagon. Earn FFL coins.
        </p>
        <Link href="/game/build">
          <Button variant="primary" size="lg">
            Build a Fighter
          </Button>
        </Link>
      </motion.div>

      {/* Fighter Selection */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl font-bold text-white">
            YOUR FIGHTERS
          </h2>
          <Link href="/game/history">
            <Button variant="ghost" size="sm">
              Fight History
            </Button>
          </Link>
        </div>

        {!user ? (
          <Card>
            <p className="text-arena-muted text-center py-8">
              <Link
                href="/login"
                className="text-accent-blue hover:underline font-semibold"
              >
                Sign in
              </Link>{" "}
              to build fighters and battle.
            </p>
          </Card>
        ) : loading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : fighters.length === 0 ? (
          <Card>
            <p className="text-arena-muted text-center py-8">
              No fighters yet.{" "}
              <Link
                href="/game/build"
                className="text-accent-blue hover:underline font-semibold"
              >
                Build your first fighter
              </Link>
            </p>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {fighters.map((fighter, i) => (
              <motion.div
                key={fighter.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-bold text-white text-lg">
                        {fighter.name}
                      </p>
                      <div className="flex gap-1.5 mt-1">
                        <Badge variant="blue">{fighter.weight_class}</Badge>
                        <Badge variant="default">{fighter.style}</Badge>
                      </div>
                    </div>
                  </div>

                  {/* Stat Bars */}
                  <div className="space-y-1.5">
                    {[
                      { label: "STR", value: fighter.striking, color: "bg-red-500" },
                      { label: "WRS", value: fighter.wrestling, color: "bg-blue-500" },
                      { label: "BJJ", value: fighter.bjj, color: "bg-purple-500" },
                      { label: "CRD", value: fighter.cardio, color: "bg-green-500" },
                      { label: "CHN", value: fighter.chin, color: "bg-accent-amber" },
                    ].map((stat) => (
                      <div key={stat.label} className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-arena-muted w-6">
                          {stat.label}
                        </span>
                        <div className="flex-1 h-2 bg-arena-bg rounded-full overflow-hidden">
                          <div
                            className={`h-full ${stat.color} rounded-full transition-all`}
                            style={{ width: `${stat.value * 10}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs text-white w-4 text-right">
                          {stat.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => startFight(fighter)}
                  >
                    Fight vs CPU
                  </Button>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
