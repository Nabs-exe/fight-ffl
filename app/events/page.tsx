"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useCountdown } from "@/hooks/useCountdown";
import type { EventWithFights, EventStatus } from "@/types";

type Tab = "ALL" | "UPCOMING" | "LIVE" | "ENDED";

function MiniCountdown({ targetDate }: { targetDate: Date }) {
  const { days, hours, minutes, seconds } = useCountdown(targetDate);
  return (
    <span className="font-mono text-sm text-accent-amber">
      {days > 0 && `${days}d `}
      {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")}:
      {String(seconds).padStart(2, "0")}
    </span>
  );
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventWithFights[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("ALL");

  useEffect(() => {
    async function fetchEvents() {
      try {
        const res = await fetch("/api/events");
        const data = await res.json();
        if (data.success) setEvents(data.data ?? []);
      } catch {
        // empty
      } finally {
        setLoading(false);
      }
    }
    fetchEvents();
  }, []);

  const tabs: { value: Tab; label: string }[] = [
    { value: "ALL", label: "All" },
    { value: "UPCOMING", label: "Upcoming" },
    { value: "LIVE", label: "Live" },
    { value: "ENDED", label: "Ended" },
  ];

  const filtered =
    activeTab === "ALL"
      ? events
      : events.filter((e) => e.status === activeTab);

  const statusBadge: Record<EventStatus, "upcoming" | "live" | "ended"> = {
    UPCOMING: "upcoming",
    LIVE: "live",
    ENDED: "ended",
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading text-2xl font-black text-white">EVENTS</h1>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === tab.value
                ? "bg-accent-blue text-white"
                : "bg-arena-surface text-arena-muted hover:text-white border border-arena-border"
            }`}
          >
            {tab.label}
            {tab.value === "LIVE" && events.some((e) => e.status === "LIVE") && (
              <span className="ml-1.5 w-2 h-2 rounded-full bg-red-500 inline-block animate-pulse" />
            )}
          </button>
        ))}
      </div>

      {/* Event List */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <p className="text-arena-muted text-center py-8">
            No events found for this filter.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((event, i) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link href={`/events/${event.id}`}>
                <Card hover className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-heading text-lg font-bold text-white">
                        {event.name}
                      </h3>
                      <p className="text-sm text-arena-muted">{event.venue}</p>
                      <p className="text-xs text-arena-muted mt-1">
                        {new Date(event.date_time).toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <Badge variant={statusBadge[event.status]}>
                      {event.status}
                    </Badge>
                  </div>

                  {event.status === "UPCOMING" && (
                    <MiniCountdown targetDate={new Date(event.date_time)} />
                  )}

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-arena-muted">
                      {event.fights.length} fight
                      {event.fights.length !== 1 ? "s" : ""}
                    </span>
                    {event.fights[0] && (
                      <span className="font-bold text-white text-xs">
                        {event.fights[0].fighter_a.name} vs{" "}
                        {event.fights[0].fighter_b.name}
                      </span>
                    )}
                  </div>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
