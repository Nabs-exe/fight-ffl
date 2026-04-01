"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { useAuthStore } from "@/store/authStore";
import type { LeagueWithDetails, LeagueStatus } from "@/types";

export default function LeagueLobbyPage() {
  const params = useParams();
  const leagueId = params.id as string;
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [league, setLeague] = useState<LeagueWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function fetchLeague() {
      try {
        const res = await fetch(`/api/leagues/${leagueId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (data.success) setLeague(data.data);
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchLeague();
  }, [leagueId, token]);

  function copyInviteCode() {
    if (!league) return;
    navigator.clipboard.writeText(league.invite_code);
    setCopied(true);
    showToast({ type: "success", title: "Invite code copied!" });
    setTimeout(() => setCopied(false), 2000);
  }

  const statusBadgeVariant: Record<LeagueStatus, "upcoming" | "live" | "ended" | "amber"> = {
    OPEN: "upcoming",
    DRAFTING: "amber",
    ACTIVE: "live",
    COMPLETED: "ended",
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!league) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <Card>
          <p className="text-arena-muted text-center py-8">
            League not found.
          </p>
        </Card>
      </div>
    );
  }

  const isOwner = user?.id === league.owner_id;
  const isMember = league.memberships.some((m) => m.user_id === user?.id);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="font-heading text-2xl font-black text-white">
                {league.name}
              </h1>
              <Badge variant={statusBadgeVariant[league.status]}>
                {league.status}
              </Badge>
            </div>
            <p className="text-arena-muted text-sm">
              Event: {league.event.name} &middot;{" "}
              {new Date(league.event.date_time).toLocaleDateString()}
            </p>
          </div>
          {isOwner && league.status === "OPEN" && (
            <Button
              variant="primary"
              onClick={() => {
                // Would trigger draft start via API
                router.push(`/leagues/${leagueId}/draft`);
              }}
            >
              Start Draft
            </Button>
          )}
        </div>

        {/* Invite Code */}
        <Card className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <p className="text-sm text-arena-muted">Invite Code</p>
            <p className="font-mono text-2xl font-bold text-white tracking-widest">
              {league.invite_code}
            </p>
          </div>
          <Button variant="secondary" onClick={copyInviteCode}>
            {copied ? "Copied!" : "Copy Code"}
          </Button>
        </Card>

        {/* League Info */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          {[
            {
              label: "Members",
              value: league.memberships.length,
            },
            {
              label: "Roster Size",
              value: league.roster_size,
            },
            {
              label: "Draft Timer",
              value: `${league.draft_timer_secs}s`,
            },
            {
              label: "Status",
              value: league.status,
            },
          ].map((stat) => (
            <Card key={stat.label} className="text-center py-4">
              <p className="font-mono text-xl font-bold text-white">
                {stat.value}
              </p>
              <p className="text-xs text-arena-muted uppercase tracking-wider mt-1">
                {stat.label}
              </p>
            </Card>
          ))}
        </div>

        {/* Members List */}
        <div className="mt-6">
          <h2 className="font-heading text-lg font-bold text-white mb-3">
            MEMBERS
          </h2>
          <Card className="divide-y divide-arena-border">
            {league.memberships.map((membership, i) => (
              <div
                key={membership.id}
                className="flex items-center justify-between py-3 px-1"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm text-arena-muted w-6">
                    {i + 1}.
                  </span>
                  <div className="w-8 h-8 rounded-full bg-accent-blue/20 border border-accent-blue/40 flex items-center justify-center text-xs font-bold text-white">
                    {membership.user.username.charAt(0).toUpperCase()}
                  </div>
                  <span className="font-bold text-white text-sm">
                    {membership.user.username}
                  </span>
                  {membership.user_id === league.owner_id && (
                    <Badge variant="amber">Owner</Badge>
                  )}
                  {membership.user_id === user?.id && (
                    <Badge variant="blue">You</Badge>
                  )}
                </div>
                <span className="text-xs text-arena-muted">
                  Draft #{membership.draft_order}
                </span>
              </div>
            ))}
          </Card>
        </div>

        {/* Navigation Links */}
        {isMember && (
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {league.status === "DRAFTING" && (
              <Link href={`/leagues/${leagueId}/draft`}>
                <Button variant="primary" className="w-full">
                  Draft Room
                </Button>
              </Link>
            )}
            {(league.status === "ACTIVE" || league.status === "COMPLETED") && (
              <>
                <Link href={`/leagues/${leagueId}/leaderboard`}>
                  <Button variant="secondary" className="w-full">
                    Leaderboard
                  </Button>
                </Link>
                <Link href={`/leagues/${leagueId}/my-team`}>
                  <Button variant="secondary" className="w-full">
                    My Team
                  </Button>
                </Link>
              </>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
