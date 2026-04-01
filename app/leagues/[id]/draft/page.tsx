"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { DraftBoard } from "@/components/draft/DraftBoard";
import { FighterCard } from "@/components/draft/FighterCard";
import { Timer } from "@/components/draft/Timer";
import { useAuthStore } from "@/store/authStore";
import { useDraftStore } from "@/store/draftStore";
import { useSocket } from "@/hooks/useSocket";
import type { Fighter, DraftPick, User } from "@/types";

export default function DraftRoomPage() {
  const params = useParams();
  const leagueId = params.id as string;
  const { user, token } = useAuthStore();
  const {
    picks,
    currentPick,
    currentRound,
    currentDrafterId,
    timerRemaining,
    availableFighters,
    isComplete,
    setPicks,
    setCurrentPick,
    setCurrentRound,
    setCurrentDrafterId,
    setTimerRemaining,
    setAvailableFighters,
    setIsComplete,
    addPick,
    removeFighterFromAvailable,
  } = useDraftStore();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [members, setMembers] = useState<
    Array<{ user_id: string; username: string; draft_order: number }>
  >([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDivision, setSelectedDivision] = useState<string>("ALL");

  const isMyTurn = currentDrafterId === user?.id;

  // WebSocket connection
  const socket = useSocket(leagueId, {
    onDraftPick: (data) => {
      addPick(data.pick);
      removeFighterFromAvailable(data.pick.fighter_id);
      setCurrentPick(data.next_pick);
      setCurrentRound(data.next_round);
      setCurrentDrafterId(data.next_drafter_id);
      setTimerRemaining(data.timer_reset);

      if (data.pick.user?.username) {
        showToast({
          type: "success",
          title: `${data.pick.user.username} drafted ${data.pick.fighter.name}`,
        });
      }
    },
    onDraftTimer: (data) => {
      setTimerRemaining(data.remaining);
    },
    onDraftComplete: () => {
      setIsComplete(true);
      showToast({
        type: "ko",
        title: "Draft Complete!",
        description: "All picks are in. Time to fight.",
      });
    },
  });

  // Fetch initial draft state
  useEffect(() => {
    async function fetchDraft() {
      try {
        const res = await fetch(`/api/leagues/${leagueId}/draft`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (data.success) {
          const state = data.data;
          setPicks(state.picks ?? []);
          setCurrentPick(state.current_pick ?? 1);
          setCurrentRound(state.current_round ?? 1);
          setCurrentDrafterId(state.current_drafter_id ?? "");
          setTimerRemaining(state.timer_remaining ?? 60);
          setAvailableFighters(state.available_fighters ?? []);
          setIsComplete(state.is_complete ?? false);
          setMembers(state.members ?? []);
        }
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchDraft();
  }, [leagueId, token, setPicks, setCurrentPick, setCurrentRound, setCurrentDrafterId, setTimerRemaining, setAvailableFighters, setIsComplete]);

  const makePick = useCallback(
    async (fighterId: string) => {
      if (!isMyTurn || submitting || isComplete) return;
      setSubmitting(true);

      try {
        const res = await fetch(`/api/leagues/${leagueId}/draft/pick`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ fighter_id: fighterId }),
        });

        const data = await res.json();
        if (!data.success) {
          showToast({
            type: "error",
            title: data.error ?? "Pick failed",
          });
        }
        // WebSocket will handle the state update
      } catch {
        showToast({ type: "error", title: "Network error" });
      } finally {
        setSubmitting(false);
      }
    },
    [isMyTurn, submitting, isComplete, leagueId, token]
  );

  // Filter available fighters
  const divisions = Array.from(
    new Set(availableFighters.map((f) => f.weight_class))
  ).sort();

  const filteredFighters = availableFighters.filter((f) => {
    const matchesSearch = f.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesDivision =
      selectedDivision === "ALL" || f.weight_class === selectedDivision;
    return matchesSearch && matchesDivision;
  });

  // My picks
  const myPicks = picks.filter(
    (p) => "user" in p && (p as any).user?.id === user?.id
  );

  // Current drafter info
  const currentDrafter = members.find(
    (m) => m.user_id === currentDrafterId
  );

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-96 rounded-xl lg:col-span-2" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-black text-white">
            DRAFT ROOM
          </h1>
          <p className="text-sm text-arena-muted">
            Round {currentRound} &middot; Pick #{currentPick}
          </p>
        </div>

        {!isComplete && (
          <div className="flex items-center gap-4">
            <Timer
              remaining={timerRemaining}
              isMyTurn={isMyTurn}
            />
            <div className="text-right">
              <p className="text-xs text-arena-muted">Now Picking</p>
              <p
                className={`font-bold text-sm ${
                  isMyTurn ? "text-accent-amber" : "text-white"
                }`}
              >
                {isMyTurn
                  ? "YOUR TURN!"
                  : currentDrafter?.username ?? "..."}
              </p>
            </div>
          </div>
        )}

        {isComplete && (
          <Badge variant="green" className="text-sm px-4 py-1">
            Draft Complete
          </Badge>
        )}
      </div>

      {/* Auto-pick warning */}
      <AnimatePresence>
        {isMyTurn && timerRemaining <= 10 && timerRemaining > 0 && !isComplete && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-center"
          >
            <p className="text-red-400 font-bold text-sm">
              AUTO-PICK IN {timerRemaining}s — Make your selection!
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Available Fighters - 2 cols */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Search fighters..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 px-4 py-2 bg-arena-bg text-arena-text border border-arena-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue"
            />
            <select
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
              className="px-3 py-2 bg-arena-bg text-arena-text border border-arena-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue"
            >
              <option value="ALL">All Divisions</option>
              {divisions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[600px] overflow-y-auto pr-1">
            {filteredFighters.map((fighter) => (
              <FighterCard
                key={fighter.id}
                fighter={fighter}
                onPick={makePick}
                disabled={!isMyTurn || submitting || isComplete}
                isMyTurn={isMyTurn}
              />
            ))}
            {filteredFighters.length === 0 && (
              <p className="text-arena-muted text-sm col-span-2 text-center py-8">
                No fighters match your search.
              </p>
            )}
          </div>
        </div>

        {/* Draft Board - 1 col */}
        <div className="lg:col-span-1">
          <DraftBoard
            picks={picks}
            members={members}
            currentPick={currentPick}
            currentUserId={user?.id}
          />
        </div>

        {/* My Roster - 1 col */}
        <div className="lg:col-span-1 space-y-3">
          <h3 className="font-heading font-bold text-white text-sm">
            MY ROSTER
          </h3>
          {myPicks.length === 0 ? (
            <Card>
              <p className="text-arena-muted text-sm text-center py-4">
                No picks yet
              </p>
            </Card>
          ) : (
            <div className="space-y-2">
              {myPicks.map((pick: any) => (
                <Card key={pick.id} className="py-3 px-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white text-sm">
                        {pick.fighter?.name}
                      </p>
                      <p className="text-xs text-arena-muted">
                        {pick.fighter?.weight_class}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-arena-muted">
                      R{pick.round_number} P{pick.pick_number}
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
