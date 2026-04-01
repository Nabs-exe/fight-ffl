"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuthStore } from "@/store/authStore";
import type { Event } from "@/types";

const createLeagueSchema = z.object({
  name: z
    .string()
    .min(1, "League name is required")
    .min(3, "At least 3 characters")
    .max(50, "Max 50 characters"),
  event_id: z.string().min(1, "Select an event"),
  draft_timer_secs: z
    .number()
    .min(15, "Minimum 15 seconds")
    .max(300, "Maximum 5 minutes"),
  roster_size: z
    .number()
    .min(2, "At least 2 fighters per roster")
    .max(10, "Max 10 fighters per roster"),
});

type CreateLeagueForm = z.infer<typeof createLeagueSchema>;

export default function CreateLeaguePage() {
  return (
    <Suspense fallback={<div className="max-w-lg mx-auto px-4 py-8 text-arena-muted">Loading...</div>}>
      <CreateLeagueInner />
    </Suspense>
  );
}

function CreateLeagueInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedEvent = searchParams.get("event") ?? "";
  const token = useAuthStore((s) => s.token);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateLeagueForm>({
    resolver: zodResolver(createLeagueSchema),
    defaultValues: {
      event_id: preselectedEvent,
      draft_timer_secs: 60,
      roster_size: 5,
    },
  });

  useEffect(() => {
    async function fetchEvents() {
      try {
        const res = await fetch("/api/events");
        const data = await res.json();
        if (data.success) setEvents(data.data ?? []);
      } catch {
        // empty
      }
    }
    fetchEvents();
  }, []);

  async function onSubmit(data: CreateLeagueForm) {
    if (!token) {
      router.push("/login");
      return;
    }
    setLoading(true);
    setServerError(null);

    try {
      const res = await fetch("/api/leagues", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error ?? "Failed to create league.");
        return;
      }

      router.push(`/leagues/${json.data.id}`);
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-heading text-2xl font-black text-white mb-6">
          CREATE A LEAGUE
        </h1>

        <Card className="space-y-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {serverError && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-red-400 text-sm">
                {serverError}
              </div>
            )}

            <Input
              label="League Name"
              placeholder="e.g. Knockout Kings"
              error={errors.name?.message}
              {...register("name")}
            />

            {/* Event Select */}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-arena-text">
                Event
              </label>
              <select
                className="w-full px-4 py-3 bg-arena-bg text-arena-text border border-arena-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-blue focus:border-transparent transition-all"
                {...register("event_id")}
              >
                <option value="">Select an event</option>
                {events
                  .filter((e) => e.status === "UPCOMING")
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} -{" "}
                      {new Date(e.date_time).toLocaleDateString()}
                    </option>
                  ))}
              </select>
              {errors.event_id && (
                <p className="text-xs text-red-400">
                  {errors.event_id.message}
                </p>
              )}
            </div>

            {/* Draft Timer */}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-arena-text">
                Draft Timer (seconds per pick)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={15}
                  max={300}
                  step={15}
                  className="flex-1 accent-accent-blue"
                  {...register("draft_timer_secs")}
                />
                <span className="font-mono text-accent-amber min-w-[48px] text-right">
                  {/* Shown via controlled display below */}
                </span>
              </div>
              <Input
                type="number"
                placeholder="60"
                error={errors.draft_timer_secs?.message}
                {...register("draft_timer_secs")}
              />
            </div>

            {/* Roster Size */}
            <Input
              label="Roster Size (fighters per team)"
              type="number"
              placeholder="5"
              error={errors.roster_size?.message}
              {...register("roster_size")}
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={loading}
            >
              {loading ? "Creating..." : "Create League"}
            </Button>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}
