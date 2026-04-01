"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { showToast } from "@/components/ui/Toast";
import { useAuthStore } from "@/store/authStore";

interface ProfileData {
  username: string;
  email: string;
  avatar_url: string | null;
  role: string;
  created_at: string;
  stats: {
    leagues_joined: number;
    leagues_won: number;
    total_draft_picks: number;
    octagon_fights: number;
    octagon_wins: number;
    coins_balance: number;
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, token, logout } = useAuthStore();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [newUsername, setNewUsername] = useState("");

  useEffect(() => {
    if (!token) {
      router.push("/login");
      return;
    }

    async function fetchProfile() {
      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success) {
          setProfile(data.data);
          setNewUsername(data.data.username);
        }
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, [token, router]);

  async function saveUsername() {
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username: newUsername }),
      });
      const data = await res.json();
      if (data.success) {
        setProfile((p) => (p ? { ...p, username: newUsername } : p));
        setEditing(false);
        showToast({ type: "success", title: "Username updated!" });
      } else {
        showToast({
          type: "error",
          title: data.error ?? "Failed to update",
        });
      }
    } catch {
      showToast({ type: "error", title: "Network error" });
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6">
        <Card>
          <p className="text-arena-muted text-center py-8">
            Could not load profile.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {/* Profile Header */}
        <Card className="flex flex-col sm:flex-row items-center gap-6">
          <div className="w-20 h-20 rounded-full bg-accent-blue/20 border-2 border-accent-blue/40 flex items-center justify-center text-2xl font-black text-white shrink-0">
            {profile.username.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 text-center sm:text-left">
            {editing ? (
              <div className="flex gap-2 items-end">
                <Input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="max-w-[200px]"
                />
                <Button variant="primary" size="sm" onClick={saveUsername}>
                  Save
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 justify-center sm:justify-start">
                <h1 className="font-heading text-2xl font-black text-white">
                  {profile.username}
                </h1>
                <button
                  onClick={() => setEditing(true)}
                  className="text-arena-muted hover:text-white transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                {profile.role === "ADMIN" && (
                  <Badge variant="amber">Admin</Badge>
                )}
              </div>
            )}
            <p className="text-arena-muted text-sm mt-1">{profile.email}</p>
            <p className="text-arena-muted text-xs mt-1">
              Member since{" "}
              {new Date(profile.created_at).toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
        </Card>

        {/* Coins */}
        <Card className="mt-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-arena-muted uppercase tracking-wider">
              FFL Coins Balance
            </p>
            <p className="font-mono text-3xl font-bold text-accent-amber">
              {profile.stats.coins_balance.toLocaleString()}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-accent-amber/20 border border-accent-amber/40 flex items-center justify-center text-xl">
            $
          </div>
        </Card>

        {/* Stats */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { label: "Leagues Joined", value: profile.stats.leagues_joined },
            { label: "Leagues Won", value: profile.stats.leagues_won },
            { label: "Draft Picks", value: profile.stats.total_draft_picks },
            { label: "Octagon Fights", value: profile.stats.octagon_fights },
            { label: "Octagon Wins", value: profile.stats.octagon_wins },
            {
              label: "Win Rate",
              value:
                profile.stats.octagon_fights > 0
                  ? `${Math.round(
                      (profile.stats.octagon_wins /
                        profile.stats.octagon_fights) *
                        100
                    )}%`
                  : "N/A",
            },
          ].map((stat) => (
            <Card key={stat.label} className="text-center py-4">
              <p className="font-mono text-xl font-bold text-white">
                {stat.value}
              </p>
              <p className="text-[10px] text-arena-muted uppercase tracking-wider mt-1">
                {stat.label}
              </p>
            </Card>
          ))}
        </div>

        {/* Actions */}
        <div className="mt-6 space-y-3">
          <Button
            variant="danger"
            className="w-full"
            onClick={() => {
              logout();
              router.push("/");
            }}
          >
            Sign Out
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
