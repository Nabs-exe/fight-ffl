"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuthStore } from "@/store/authStore";

const joinSchema = z.object({
  invite_code: z
    .string()
    .min(1, "Invite code is required")
    .min(4, "Invalid invite code"),
});

type JoinForm = z.infer<typeof joinSchema>;

export default function JoinLeaguePage() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<JoinForm>({
    resolver: zodResolver(joinSchema),
  });

  async function onSubmit(data: JoinForm) {
    if (!token) {
      router.push("/login");
      return;
    }
    setLoading(true);
    setServerError(null);

    try {
      const res = await fetch("/api/leagues/join", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error ?? "Failed to join league.");
        return;
      }

      router.push(`/leagues/${json.data.league_id}`);
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-heading text-2xl font-black text-white mb-2">
          JOIN A LEAGUE
        </h1>
        <p className="text-arena-muted mb-6">
          Enter the invite code shared by your league organizer.
        </p>

        <Card className="space-y-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-red-400 text-sm">
                {serverError}
              </div>
            )}

            <Input
              label="Invite Code"
              placeholder="e.g. ABCD-1234"
              autoComplete="off"
              className="font-mono text-center text-lg tracking-widest uppercase"
              error={errors.invite_code?.message}
              {...register("invite_code")}
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={loading}
            >
              {loading ? "Joining..." : "Join League"}
            </Button>
          </form>

          <div className="text-center">
            <p className="text-sm text-arena-muted">
              Want to start your own?{" "}
              <a
                href="/leagues/new"
                className="text-accent-blue hover:text-brand-blue-light font-semibold transition-colors"
              >
                Create a league
              </a>
            </p>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
