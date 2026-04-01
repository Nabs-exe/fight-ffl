import { Worker, Job } from "bullmq";
import { PrismaClient } from "@prisma/client";
import IORedis from "ioredis";

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

const prisma = new PrismaClient();
const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProcessFightStatsJob {
  fightId: string;
  leagueId: string;
}

interface ScoringBreakdown {
  sig_strikes: number;
  knockdowns: number;
  takedowns: number;
  sub_attempts: number;
  reversals: number;
  control_time: number;
  win?: number;
  finish_bonus?: number;
  ko_bonus?: number;
  sub_win?: number;
  decision_win?: number;
  round_finish?: number;
  loss?: number;
  finished?: number;
  knocked_down?: number;
  captain_multiplier?: number;
}

// ---------------------------------------------------------------------------
// WebSocket event emitter placeholder
// ---------------------------------------------------------------------------

// TODO: Replace with actual Socket.IO server instance
function emitWSEvent(room: string, event: string, payload: unknown): void {
  console.log(`[WS] Emit "${event}" to room "${room}":`, JSON.stringify(payload).slice(0, 200));
  // In production, this would be:
  // io.to(room).emit(event, payload);
}

// ---------------------------------------------------------------------------
// Scoring logic
// ---------------------------------------------------------------------------

async function loadScoringRules(): Promise<Map<string, number>> {
  const rules = await prisma.scoringRule.findMany();
  const map = new Map<string, number>();
  for (const rule of rules) {
    map.set(rule.rule_key, rule.value);
  }
  return map;
}

function rv(ruleMap: Map<string, number>, key: string, fallback: number = 0): number {
  return ruleMap.get(key) ?? fallback;
}

function calculateFighterScore(
  ruleMap: Map<string, number>,
  stats: {
    sig_strikes: number;
    knockdowns: number;
    takedowns: number;
    sub_attempts: number;
    reversals: number;
    control_secs: number;
    result: string;
    finish_round: number | null;
  },
  opponentKnockdowns: number,
  isCaptain: boolean
): { total: number; breakdown: ScoringBreakdown } {
  const breakdown: ScoringBreakdown = {
    sig_strikes: stats.sig_strikes * rv(ruleMap, "sig_strike", 0.5),
    knockdowns: stats.knockdowns * rv(ruleMap, "knockdown", 10),
    takedowns: stats.takedowns * rv(ruleMap, "takedown", 5),
    sub_attempts: stats.sub_attempts * rv(ruleMap, "sub_attempt", 5),
    reversals: stats.reversals * rv(ruleMap, "reversal", 3),
    control_time: stats.control_secs * rv(ruleMap, "control_per_sec", 0.03),
  };

  const isWin = stats.result.startsWith("WIN");
  const isLoss = stats.result.startsWith("LOSS");

  if (isWin) {
    breakdown.win = rv(ruleMap, "win", 20);

    if (stats.result === "WIN_KO" || stats.result === "WIN_TKO") {
      breakdown.finish_bonus = rv(ruleMap, "finish_bonus", 20);
      breakdown.ko_bonus = rv(ruleMap, "ko_bonus", 15);
      if (stats.finish_round === 1) breakdown.round_finish = rv(ruleMap, "round_1_finish", 25);
      else if (stats.finish_round === 2) breakdown.round_finish = rv(ruleMap, "round_2_finish", 15);
      else if (stats.finish_round === 3) breakdown.round_finish = rv(ruleMap, "round_3_finish", 10);
    } else if (stats.result === "WIN_SUB") {
      breakdown.finish_bonus = rv(ruleMap, "finish_bonus", 20);
      breakdown.sub_win = rv(ruleMap, "sub_win", 15);
      if (stats.finish_round === 1) breakdown.round_finish = rv(ruleMap, "round_1_finish", 25);
      else if (stats.finish_round === 2) breakdown.round_finish = rv(ruleMap, "round_2_finish", 15);
      else if (stats.finish_round === 3) breakdown.round_finish = rv(ruleMap, "round_3_finish", 10);
    } else if (stats.result === "WIN_DEC") {
      breakdown.decision_win = rv(ruleMap, "decision_win", 5);
    }
  }

  if (isLoss) {
    breakdown.loss = rv(ruleMap, "loss", -10);
    if (
      stats.result === "LOSS_KO" ||
      stats.result === "LOSS_TKO" ||
      stats.result === "LOSS_SUB"
    ) {
      breakdown.finished = rv(ruleMap, "finished", -15);
    }
  }

  // Penalty for being knocked down (based on opponent's knockdown stat)
  if (opponentKnockdowns > 0) {
    breakdown.knocked_down = opponentKnockdowns * rv(ruleMap, "knocked_down", -5);
  }

  let total = Object.entries(breakdown).reduce((sum, [key, val]) => {
    if (key === "captain_multiplier") return sum;
    return sum + (val ?? 0);
  }, 0);

  if (isCaptain) {
    breakdown.captain_multiplier = 1.5;
    total *= 1.5;
  }

  return { total: Math.round(total * 100) / 100, breakdown };
}

// ---------------------------------------------------------------------------
// Re-rank leaderboard for a league
// ---------------------------------------------------------------------------

async function reRankLeaderboard(leagueId: string): Promise<void> {
  // Aggregate total fantasy points per roster
  const rosters = await prisma.roster.findMany({
    where: { league_id: leagueId },
    include: {
      score_records: true,
      user: { select: { id: true, username: true } },
    },
  });

  const standings = rosters
    .map((roster) => {
      const totalPoints = roster.score_records.reduce(
        (sum, sr) => sum + sr.total_pts,
        0
      );
      return {
        rosterId: roster.id,
        userId: roster.user_id,
        username: roster.user.username,
        totalPoints: Math.round(totalPoints * 100) / 100,
      };
    })
    .sort((a, b) => b.totalPoints - a.totalPoints);

  // Emit updated leaderboard via WebSocket
  emitWSEvent(`league:${leagueId}`, "score:leaderboard", {
    league_id: leagueId,
    standings: standings.map((s, i) => ({
      rank: i + 1,
      user_id: s.userId,
      username: s.username,
      roster_id: s.rosterId,
      total_points: s.totalPoints,
    })),
  });
}

// ---------------------------------------------------------------------------
// Worker
// ---------------------------------------------------------------------------

const scoringWorker = new Worker<ProcessFightStatsJob>(
  "process-fight-stats",
  async (job: Job<ProcessFightStatsJob>) => {
    const { fightId, leagueId } = job.data;
    console.log(`[ScoringWorker] Processing fight ${fightId} for league ${leagueId}`);

    // 1. Load scoring rules
    const ruleMap = await loadScoringRules();

    // 2. Load fight stats for this fight
    const fightStats = await prisma.fightStat.findMany({
      where: { fight_id: fightId },
    });

    if (fightStats.length === 0) {
      console.log(`[ScoringWorker] No fight stats found for fight ${fightId}`);
      return;
    }

    // Build lookup for opponent knockdowns
    const statsById = new Map(fightStats.map((fs) => [fs.fighter_id, fs]));

    // 3. Load all rosters in the league to check which fighters are drafted
    const rosters = await prisma.roster.findMany({
      where: { league_id: leagueId },
      include: {
        draft_picks: true,
      },
    });

    // Build a map: fighter_id -> [{ roster_id, isCaptain }]
    const fighterRosterMap = new Map<
      string,
      { rosterId: string; isCaptain: boolean }[]
    >();

    for (const roster of rosters) {
      for (const pick of roster.draft_picks) {
        const existing = fighterRosterMap.get(pick.fighter_id) ?? [];
        existing.push({
          rosterId: roster.id,
          isCaptain: roster.captain_fighter_id === pick.fighter_id,
        });
        fighterRosterMap.set(pick.fighter_id, existing);
      }
    }

    // 4. Calculate and write scores per fighter
    for (const stat of fightStats) {
      const rosterEntries = fighterRosterMap.get(stat.fighter_id);
      if (!rosterEntries || rosterEntries.length === 0) continue;

      // Find opponent's knockdowns against this fighter
      const opponentStats = fightStats.find((fs) => fs.fighter_id !== stat.fighter_id);
      const opponentKnockdowns = opponentStats?.knockdowns ?? 0;

      for (const entry of rosterEntries) {
        const { total, breakdown } = calculateFighterScore(
          ruleMap,
          stat,
          opponentKnockdowns,
          entry.isCaptain
        );

        // Upsert fantasy score record
        await prisma.fantasyScoreRecord.upsert({
          where: {
            roster_id_fighter_id: {
              roster_id: entry.rosterId,
              fighter_id: stat.fighter_id,
            },
          },
          update: {
            total_pts: total,
            breakdown_json: breakdown as unknown as Record<string, unknown>,
          },
          create: {
            roster_id: entry.rosterId,
            fighter_id: stat.fighter_id,
            total_pts: total,
            breakdown_json: breakdown as unknown as Record<string, unknown>,
          },
        });

        // Emit per-fighter score update
        emitWSEvent(`league:${leagueId}`, "score:update", {
          league_id: leagueId,
          roster_id: entry.rosterId,
          fighter_id: stat.fighter_id,
          total_points: total,
          breakdown,
          is_captain: entry.isCaptain,
        });
      }
    }

    // 5. Re-rank leaderboard
    await reRankLeaderboard(leagueId);

    console.log(`[ScoringWorker] Completed processing fight ${fightId}`);
  },
  {
    connection,
    concurrency: 5,
    limiter: {
      max: 10,
      duration: 1000,
    },
  }
);

// ---------------------------------------------------------------------------
// Event handlers
// ---------------------------------------------------------------------------

scoringWorker.on("completed", (job) => {
  console.log(`[ScoringWorker] Job ${job.id} completed successfully`);
});

scoringWorker.on("failed", (job, err) => {
  console.error(`[ScoringWorker] Job ${job?.id} failed:`, err.message);
});

scoringWorker.on("error", (err) => {
  console.error("[ScoringWorker] Worker error:", err.message);
});

console.log("[ScoringWorker] Started and listening for jobs...");

export default scoringWorker;
