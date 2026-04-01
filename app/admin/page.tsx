"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { showToast } from "@/components/ui/Toast";
import { useAuthStore } from "@/store/authStore";
import type { Event, Fighter, ScoringRule } from "@/types";

const createEventSchema = z.object({
  name: z.string().min(1, "Required").max(100),
  venue: z.string().min(1, "Required").max(200),
  date_time: z.string().min(1, "Required"),
});

const addFightSchema = z.object({
  event_id: z.string().min(1, "Required"),
  fighter_a_id: z.string().min(1, "Required"),
  fighter_b_id: z.string().min(1, "Required"),
  order_num: z.coerce.number().min(1),
});

const fightStatSchema = z.object({
  fight_id: z.string().min(1, "Required"),
  fighter_id: z.string().min(1, "Required"),
  sig_strikes: z.coerce.number().min(0),
  takedowns: z.coerce.number().min(0),
  knockdowns: z.coerce.number().min(0),
  sub_attempts: z.coerce.number().min(0),
  control_secs: z.coerce.number().min(0),
  reversals: z.coerce.number().min(0),
  result: z.string().min(1, "Required"),
  finish_round: z.coerce.number().min(0).optional(),
});

type Tab = "events" | "fights" | "stats" | "scoring";

export default function AdminPage() {
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [activeTab, setActiveTab] = useState<Tab>("events");
  const [events, setEvents] = useState<Event[]>([]);
  const [fighters, setFighters] = useState<Fighter[]>([]);
  const [scoringRules, setScoringRules] = useState<ScoringRule[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || user.role !== "ADMIN") {
      router.push("/");
      return;
    }
    fetchData();
  }, [user, router]);

  async function fetchData() {
    try {
      const [eventsRes, fightersRes, rulesRes] = await Promise.all([
        fetch("/api/events"),
        fetch("/api/fighters"),
        fetch("/api/admin/scoring-rules", {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const [eventsData, fightersData, rulesData] = await Promise.all([
        eventsRes.json(),
        fightersRes.json(),
        rulesRes.json(),
      ]);
      if (eventsData.success) setEvents(eventsData.data ?? []);
      if (fightersData.success) setFighters(fightersData.data ?? []);
      if (rulesData.success) setScoringRules(rulesData.data ?? []);
    } catch {
      // empty
    }
  }

  // Create Event Form
  const eventForm = useForm({
    resolver: zodResolver(createEventSchema),
    defaultValues: { name: "", venue: "", date_time: "" },
  });

  async function createEvent(data: z.infer<typeof createEventSchema>) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (json.success) {
        showToast({ type: "success", title: "Event created!" });
        eventForm.reset();
        fetchData();
      } else {
        showToast({ type: "error", title: json.error ?? "Failed" });
      }
    } catch {
      showToast({ type: "error", title: "Network error" });
    } finally {
      setLoading(false);
    }
  }

  // Add Fight Form
  const fightForm = useForm({
    resolver: zodResolver(addFightSchema),
    defaultValues: {
      event_id: "",
      fighter_a_id: "",
      fighter_b_id: "",
      order_num: 1,
    },
  });

  async function addFight(data: z.infer<typeof addFightSchema>) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/fights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (json.success) {
        showToast({ type: "success", title: "Fight added!" });
        fightForm.reset();
      } else {
        showToast({ type: "error", title: json.error ?? "Failed" });
      }
    } catch {
      showToast({ type: "error", title: "Network error" });
    } finally {
      setLoading(false);
    }
  }

  // Fight Stats Form
  const statsForm = useForm({
    resolver: zodResolver(fightStatSchema),
    defaultValues: {
      fight_id: "",
      fighter_id: "",
      sig_strikes: 0,
      takedowns: 0,
      knockdowns: 0,
      sub_attempts: 0,
      control_secs: 0,
      reversals: 0,
      result: "",
      finish_round: 0,
    },
  });

  async function enterStats(data: z.infer<typeof fightStatSchema>) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/fight-stats", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (json.success) {
        showToast({ type: "success", title: "Stats recorded!" });
        statsForm.reset();
      } else {
        showToast({ type: "error", title: json.error ?? "Failed" });
      }
    } catch {
      showToast({ type: "error", title: "Network error" });
    } finally {
      setLoading(false);
    }
  }

  // Update scoring rule
  async function updateRule(ruleId: string, newValue: number) {
    try {
      const res = await fetch(`/api/admin/scoring-rules/${ruleId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ value: newValue }),
      });
      const json = await res.json();
      if (json.success) {
        setScoringRules((prev) =>
          prev.map((r) =>
            r.id === ruleId ? { ...r, value: newValue } : r
          )
        );
        showToast({ type: "success", title: "Rule updated!" });
      }
    } catch {
      showToast({ type: "error", title: "Failed to update rule" });
    }
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: "events", label: "Events" },
    { value: "fights", label: "Fights" },
    { value: "stats", label: "Fight Stats" },
    { value: "scoring", label: "Scoring Rules" },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading text-2xl font-black text-white">
        ADMIN PANEL
      </h1>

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
          </button>
        ))}
      </div>

      {/* Create Event */}
      {activeTab === "events" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Card className="space-y-4">
            <h2 className="font-heading font-bold text-white">
              Create Event
            </h2>
            <form
              onSubmit={eventForm.handleSubmit(createEvent)}
              className="space-y-4"
            >
              <Input
                label="Event Name"
                placeholder="UFC 300"
                error={eventForm.formState.errors.name?.message}
                {...eventForm.register("name")}
              />
              <Input
                label="Venue"
                placeholder="T-Mobile Arena, Las Vegas"
                error={eventForm.formState.errors.venue?.message}
                {...eventForm.register("venue")}
              />
              <Input
                label="Date & Time"
                type="datetime-local"
                error={eventForm.formState.errors.date_time?.message}
                {...eventForm.register("date_time")}
              />
              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? "Creating..." : "Create Event"}
              </Button>
            </form>
          </Card>

          {/* Existing Events */}
          <div className="mt-4 space-y-2">
            <h3 className="font-heading font-bold text-white text-sm">
              Existing Events
            </h3>
            {events.map((e) => (
              <Card key={e.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-bold text-white text-sm">{e.name}</p>
                  <p className="text-xs text-arena-muted">{e.venue}</p>
                </div>
                <Badge
                  variant={
                    e.status === "LIVE"
                      ? "live"
                      : e.status === "UPCOMING"
                      ? "upcoming"
                      : "ended"
                  }
                >
                  {e.status}
                </Badge>
              </Card>
            ))}
          </div>
        </motion.div>
      )}

      {/* Add Fights */}
      {activeTab === "fights" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Card className="space-y-4">
            <h2 className="font-heading font-bold text-white">Add Fight</h2>
            <form
              onSubmit={fightForm.handleSubmit(addFight)}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-arena-text">
                  Event
                </label>
                <select
                  className="w-full px-4 py-3 bg-arena-bg text-arena-text border border-arena-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-blue"
                  {...fightForm.register("event_id")}
                >
                  <option value="">Select event</option>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-arena-text">
                    Fighter A
                  </label>
                  <select
                    className="w-full px-4 py-3 bg-arena-bg text-arena-text border border-arena-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-blue"
                    {...fightForm.register("fighter_a_id")}
                  >
                    <option value="">Select fighter</option>
                    {fighters.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.weight_class})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-arena-text">
                    Fighter B
                  </label>
                  <select
                    className="w-full px-4 py-3 bg-arena-bg text-arena-text border border-arena-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-blue"
                    {...fightForm.register("fighter_b_id")}
                  >
                    <option value="">Select fighter</option>
                    {fighters.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.weight_class})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Input
                label="Fight Order"
                type="number"
                error={fightForm.formState.errors.order_num?.message}
                {...fightForm.register("order_num")}
              />

              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? "Adding..." : "Add Fight"}
              </Button>
            </form>
          </Card>
        </motion.div>
      )}

      {/* Enter Fight Stats */}
      {activeTab === "stats" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Card className="space-y-4">
            <h2 className="font-heading font-bold text-white">
              Enter Fight Stats
            </h2>
            <form
              onSubmit={statsForm.handleSubmit(enterStats)}
              className="space-y-4"
            >
              <Input
                label="Fight ID"
                placeholder="Enter fight ID"
                error={statsForm.formState.errors.fight_id?.message}
                {...statsForm.register("fight_id")}
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-arena-text">
                  Fighter
                </label>
                <select
                  className="w-full px-4 py-3 bg-arena-bg text-arena-text border border-arena-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-blue"
                  {...statsForm.register("fighter_id")}
                >
                  <option value="">Select fighter</option>
                  {fighters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <Input
                  label="Sig. Strikes"
                  type="number"
                  {...statsForm.register("sig_strikes")}
                />
                <Input
                  label="Takedowns"
                  type="number"
                  {...statsForm.register("takedowns")}
                />
                <Input
                  label="Knockdowns"
                  type="number"
                  {...statsForm.register("knockdowns")}
                />
                <Input
                  label="Sub Attempts"
                  type="number"
                  {...statsForm.register("sub_attempts")}
                />
                <Input
                  label="Control (sec)"
                  type="number"
                  {...statsForm.register("control_secs")}
                />
                <Input
                  label="Reversals"
                  type="number"
                  {...statsForm.register("reversals")}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-arena-text">
                    Result
                  </label>
                  <select
                    className="w-full px-4 py-3 bg-arena-bg text-arena-text border border-arena-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-blue"
                    {...statsForm.register("result")}
                  >
                    <option value="">Select result</option>
                    <option value="win_ko">Win by KO/TKO</option>
                    <option value="win_sub">Win by Submission</option>
                    <option value="win_dec">Win by Decision</option>
                    <option value="loss">Loss</option>
                    <option value="draw">Draw</option>
                    <option value="nc">No Contest</option>
                  </select>
                </div>
                <Input
                  label="Finish Round"
                  type="number"
                  placeholder="0 if decision"
                  {...statsForm.register("finish_round")}
                />
              </div>

              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? "Saving..." : "Save Stats"}
              </Button>
            </form>
          </Card>
        </motion.div>
      )}

      {/* Scoring Rules */}
      {activeTab === "scoring" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Card className="space-y-4">
            <h2 className="font-heading font-bold text-white">
              Scoring Rules
            </h2>
            {scoringRules.length === 0 ? (
              <p className="text-arena-muted text-sm">
                No scoring rules configured.
              </p>
            ) : (
              <div className="space-y-3">
                {scoringRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between py-2 border-b border-arena-border"
                  >
                    <div>
                      <p className="font-bold text-white text-sm">
                        {rule.rule_key}
                      </p>
                      <p className="text-xs text-arena-muted">
                        {rule.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        defaultValue={rule.value}
                        className="w-20 px-2 py-1 bg-arena-bg text-white border border-arena-border rounded text-sm font-mono text-center focus:outline-none focus:ring-2 focus:ring-accent-blue"
                        onBlur={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val) && val !== rule.value) {
                            updateRule(rule.id, val);
                          }
                        }}
                      />
                      <span className="text-xs text-arena-muted font-mono">
                        pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </motion.div>
      )}
    </div>
  );
}
