"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useCountdown } from "@/hooks/useCountdown";
import type { EventWithFights, FightStatus } from "@/types";

function EventCountdown({ targetDate }: { targetDate: Date }) {
  const { days, hours, minutes, seconds } = useCountdown(targetDate);
  return (
    <div className="flex gap-4 justify-center">
      {[
        { label: "Days", value: days },
        { label: "Hours", value: hours },
        { label: "Min", value: minutes },
        { label: "Sec", value: seconds },
      ].map((u) => (
        <div
          key={u.label}
          className="flex flex-col items-center bg-arena-bg rounded-lg px-4 py-3 min-w-[64px]"
        >
          <span className="font-mono text-2xl font-bold text-white">
            {String(u.value).padStart(2, "0")}
          </span>
          <span className="text-[10px] uppercase text-arena-muted tracking-widest">
            {u.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function EventDetailPage() {
  const params = useParams();
  const eventId = params.id as string;
  const [event, setEvent] = useState<EventWithFights | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchEvent() {
      try {
        const res = await fetch(`/api/events/${eventId}`);
        const data = await res.json();
        if (data.success) setEvent(data.data);
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchEvent();
  }, [eventId]);

  const fightStatusBadge: Record<FightStatus, "upcoming" | "live" | "ended" | "red"> = {
    SCHEDULED: "upcoming",
    LIVE: "live",
    COMPLETED: "ended",
    CANCELLED: "red",
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 w-full rounded-xl" />
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <Card>
          <p className="text-arena-muted text-center py-8">Event not found.</p>
        </Card>
      </div>
    );
  }

  const sortedFights = [...event.fights].sort(
    (a, b) => a.order_num - b.order_num
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <Badge
            variant={
              event.status === "LIVE"
                ? "live"
                : event.status === "UPCOMING"
                ? "upcoming"
                : "ended"
            }
          >
            {event.status}
          </Badge>
          {event.status === "LIVE" && (
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          )}
        </div>
        <h1 className="font-heading text-3xl font-black text-white">
          {event.name}
        </h1>
        <p className="text-arena-muted">
          {event.venue} &middot;{" "}
          {new Date(event.date_time).toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      {/* Countdown */}
      {event.status === "UPCOMING" && (
        <Card className="py-6">
          <p className="text-center text-sm text-arena-muted mb-3 uppercase tracking-wider">
            Event starts in
          </p>
          <EventCountdown targetDate={new Date(event.date_time)} />
        </Card>
      )}

      {/* Join League CTA */}
      <Card className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-gradient-to-r from-accent-blue/10 to-transparent border-accent-blue/30">
        <div>
          <h3 className="font-heading font-bold text-white text-lg">
            Draft fighters for this event
          </h3>
          <p className="text-sm text-arena-muted">
            Create or join a league to compete with friends
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/leagues/new?event=${eventId}`}>
            <Button variant="primary">Create League</Button>
          </Link>
          <Link href="/leagues/join">
            <Button variant="secondary">Join League</Button>
          </Link>
        </div>
      </Card>

      {/* Fight Card */}
      <div className="space-y-3">
        <h2 className="font-heading text-xl font-bold text-white">
          FIGHT CARD
        </h2>

        {sortedFights.map((fight, i) => (
          <motion.div
            key={fight.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card
              className={`${
                i === 0
                  ? "border-accent-amber/40 bg-gradient-to-r from-accent-amber/5 to-transparent"
                  : ""
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                {/* Fighter A */}
                <div className="flex-1 text-right">
                  <p className="font-bold text-white text-lg">
                    {fight.fighter_a.name}
                  </p>
                  {fight.fighter_a.nickname && (
                    <p className="text-xs text-arena-muted italic">
                      &quot;{fight.fighter_a.nickname}&quot;
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 justify-end mt-1">
                    <Badge variant="blue">{fight.fighter_a.weight_class}</Badge>
                    {fight.fighter_a.ufc_ranking && (
                      <Badge variant="amber">
                        #{fight.fighter_a.ufc_ranking}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* VS */}
                <div className="flex flex-col items-center shrink-0">
                  <Badge variant={fightStatusBadge[fight.status]}>
                    {fight.status}
                  </Badge>
                  <span className="font-heading font-black text-accent-amber text-sm mt-1">
                    VS
                  </span>
                  {i === 0 && (
                    <span className="text-[10px] text-accent-amber uppercase tracking-widest mt-1">
                      Main Event
                    </span>
                  )}
                </div>

                {/* Fighter B */}
                <div className="flex-1">
                  <p className="font-bold text-white text-lg">
                    {fight.fighter_b.name}
                  </p>
                  {fight.fighter_b.nickname && (
                    <p className="text-xs text-arena-muted italic">
                      &quot;{fight.fighter_b.nickname}&quot;
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 mt-1">
                    <Badge variant="blue">{fight.fighter_b.weight_class}</Badge>
                    {fight.fighter_b.ufc_ranking && (
                      <Badge variant="amber">
                        #{fight.fighter_b.ufc_ranking}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
