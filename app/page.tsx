"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useCountdown } from "@/hooks/useCountdown";
import type { EventWithFights, EventStatus } from "@/types";

function CountdownDisplay({ targetDate }: { targetDate: Date }) {
  const { days, hours, minutes, seconds } = useCountdown(targetDate);

  return (
    <div className="flex gap-2">
      {[
        { label: "D", value: days },
        { label: "H", value: hours },
        { label: "M", value: minutes },
        { label: "S", value: seconds },
      ].map((unit) => (
        <div key={unit.label} className="flex flex-col items-center">
          <span className="font-mono text-2xl font-bold text-white">
            {String(unit.value).padStart(2, "0")}
          </span>
          <span className="text-[10px] uppercase text-arena-muted tracking-widest">
            {unit.label}
          </span>
        </div>
      ))}
    </div>
  );
}

function EventCard({ event }: { event: EventWithFights }) {
  const statusMap: Record<EventStatus, "upcoming" | "live" | "ended"> = {
    UPCOMING: "upcoming",
    LIVE: "live",
    ENDED: "ended",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card hover className="space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-heading text-lg font-bold text-white">
              {event.name}
            </h3>
            <p className="text-sm text-arena-muted">{event.venue}</p>
          </div>
          <Badge variant={statusMap[event.status]}>{event.status}</Badge>
        </div>

        {event.status === "UPCOMING" && (
          <CountdownDisplay targetDate={new Date(event.date_time)} />
        )}

        <div className="space-y-2">
          {event.fights.slice(0, 3).map((fight) => (
            <div
              key={fight.id}
              className="flex items-center justify-between py-2 border-t border-arena-border"
            >
              <span className="font-bold text-white text-sm">
                {fight.fighter_a.name}
              </span>
              <span className="text-xs text-accent-amber font-mono">VS</span>
              <span className="font-bold text-white text-sm text-right">
                {fight.fighter_b.name}
              </span>
            </div>
          ))}
          {event.fights.length > 3 && (
            <p className="text-xs text-arena-muted text-center">
              +{event.fights.length - 3} more fights
            </p>
          )}
        </div>

        <Link href={`/events/${event.id}`}>
          <Button variant="secondary" className="w-full mt-2">
            View Full Card
          </Button>
        </Link>
      </Card>
    </motion.div>
  );
}

export default function HomePage() {
  const [events, setEvents] = useState<EventWithFights[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchEvents() {
      try {
        const res = await fetch("/api/events");
        const data = await res.json();
        if (data.success) {
          setEvents(data.data ?? []);
        }
      } catch {
        // silently fail - show empty state
      } finally {
        setLoading(false);
      }
    }
    fetchEvents();
  }, []);

  const upcomingEvents = events.filter((e) => e.status === "UPCOMING");
  const liveEvents = events.filter((e) => e.status === "LIVE");

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-10">
      {/* Hero Section */}
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="relative overflow-hidden rounded-2xl bg-arena-gradient border border-arena-border p-8 md:p-12"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-accent-blue/10 via-transparent to-accent-amber/5 pointer-events-none" />
        <div className="relative z-10 text-center space-y-4">
          <h1 className="font-heading text-4xl md:text-6xl font-black text-white tracking-tight">
            FANTASY
            <span className="text-gradient"> FIGHT </span>
            LEAGUE
          </h1>
          <p className="text-arena-muted text-lg md:text-xl max-w-xl mx-auto">
            Draft real MMA fighters. Score live fights. Dominate your league.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
            <Link href="/leagues/new">
              <Button variant="primary" size="lg">
                Create a League
              </Button>
            </Link>
            <Link href="/game">
              <Button variant="secondary" size="lg">
                Octagon Battle
              </Button>
            </Link>
          </div>
        </div>
      </motion.section>

      {/* Live Events */}
      {liveEvents.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <h2 className="font-heading text-xl font-bold text-white">
              LIVE NOW
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {liveEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Events */}
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold text-white">
          UPCOMING EVENTS
        </h2>
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        ) : upcomingEvents.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {upcomingEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <Card>
            <p className="text-arena-muted text-center py-8">
              No upcoming events. Check back soon.
            </p>
          </Card>
        )}
      </section>

      {/* Quick Links */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { href: "/events", label: "All Events", icon: "🥊" },
          { href: "/leagues/join", label: "Join League", icon: "🏆" },
          { href: "/game/build", label: "Build Fighter", icon: "⚡" },
          { href: "/profile", label: "My Profile", icon: "👤" },
        ].map((link) => (
          <Link key={link.href} href={link.href}>
            <Card hover className="text-center py-6 cursor-pointer">
              <div className="text-2xl mb-2">{link.icon}</div>
              <p className="text-sm font-semibold text-white">{link.label}</p>
            </Card>
          </Link>
        ))}
      </section>
    </div>
  );
}
