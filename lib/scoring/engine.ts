import prisma from "@/lib/db";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface FightStats {
  sig_strikes: number;
  knockdowns: number;
  takedowns: number;
  sub_attempts: number;
  reversals: number;
  control_secs: number;
}

export interface ScoringRules {
  sig_strike: number;
  knockdown: number;
  takedown: number;
  sub_attempt: number;
  reversal: number;
  control_per_sec: number;
  win: number;
  finish_bonus: number;
  ko_bonus: number;
  sub_win: number;
  decision_win: number;
  round_1_finish: number;
  round_2_finish: number;
  round_3_finish: number;
  knocked_down: number;
  loss: number;
  finished: number;
}

// ---------------------------------------------------------------------------
// Default scoring rules (from spec)
// ---------------------------------------------------------------------------

export const DEFAULT_RULES: ScoringRules = {
  sig_strike: 0.5,
  knockdown: 10,
  takedown: 5,
  sub_attempt: 5,
  reversal: 3,
  control_per_sec: 0.03,
  win: 20,
  finish_bonus: 20,
  ko_bonus: 15,
  sub_win: 15,
  decision_win: 5,
  round_1_finish: 25,
  round_2_finish: 15,
  round_3_finish: 10,
  knocked_down: -5,
  loss: -10,
  finished: -15,
};

// ---------------------------------------------------------------------------
// Load scoring rules from DB
// ---------------------------------------------------------------------------

export async function loadScoringRules(): Promise<ScoringRules> {
  const dbRules = await prisma.scoringRule.findMany();
  const ruleMap = new Map(dbRules.map((r) => [r.rule_key, r.value]));

  return {
    sig_strike: ruleMap.get("sig_strike") ?? DEFAULT_RULES.sig_strike,
    knockdown: ruleMap.get("knockdown") ?? DEFAULT_RULES.knockdown,
    takedown: ruleMap.get("takedown") ?? DEFAULT_RULES.takedown,
    sub_attempt: ruleMap.get("sub_attempt") ?? DEFAULT_RULES.sub_attempt,
    reversal: ruleMap.get("reversal") ?? DEFAULT_RULES.reversal,
    control_per_sec: ruleMap.get("control_per_sec") ?? DEFAULT_RULES.control_per_sec,
    win: ruleMap.get("win") ?? DEFAULT_RULES.win,
    finish_bonus: ruleMap.get("finish_bonus") ?? DEFAULT_RULES.finish_bonus,
    ko_bonus: ruleMap.get("ko_bonus") ?? DEFAULT_RULES.ko_bonus,
    sub_win: ruleMap.get("sub_win") ?? DEFAULT_RULES.sub_win,
    decision_win: ruleMap.get("decision_win") ?? DEFAULT_RULES.decision_win,
    round_1_finish: ruleMap.get("round_1_finish") ?? DEFAULT_RULES.round_1_finish,
    round_2_finish: ruleMap.get("round_2_finish") ?? DEFAULT_RULES.round_2_finish,
    round_3_finish: ruleMap.get("round_3_finish") ?? DEFAULT_RULES.round_3_finish,
    knocked_down: ruleMap.get("knocked_down") ?? DEFAULT_RULES.knocked_down,
    loss: ruleMap.get("loss") ?? DEFAULT_RULES.loss,
    finished: ruleMap.get("finished") ?? DEFAULT_RULES.finished,
  };
}

// ---------------------------------------------------------------------------
// Core scoring function
// ---------------------------------------------------------------------------

export function calculateFighterScore(
  stats: FightStats,
  result: string | null,
  finishRound: number | null,
  isCaptain: boolean = false,
  rules: ScoringRules = DEFAULT_RULES
): { total: number; breakdown: Record<string, number> } {
  const breakdown: Record<string, number> = {};
  let score = 0;

  // Stat-based points
  const sigStrikePts = stats.sig_strikes * rules.sig_strike;
  const knockdownPts = stats.knockdowns * rules.knockdown;
  const takedownPts = stats.takedowns * rules.takedown;
  const subAttemptPts = stats.sub_attempts * rules.sub_attempt;
  const reversalPts = stats.reversals * rules.reversal;
  const controlPts = stats.control_secs * rules.control_per_sec;

  breakdown.sig_strikes = sigStrikePts;
  breakdown.knockdowns = knockdownPts;
  breakdown.takedowns = takedownPts;
  breakdown.sub_attempts = subAttemptPts;
  breakdown.reversals = reversalPts;
  breakdown.control_time = controlPts;

  score += sigStrikePts + knockdownPts + takedownPts + subAttemptPts + reversalPts + controlPts;

  // Result bonuses
  if (result === "win" || result === "ko" || result === "tko" || result === "sub" || result === "dec") {
    breakdown.win = rules.win;
    score += rules.win;

    if (result === "ko" || result === "tko" || result === "sub") {
      breakdown.finish_bonus = rules.finish_bonus;
      score += rules.finish_bonus;

      if (result === "ko" || result === "tko") {
        breakdown.ko_bonus = rules.ko_bonus;
        score += rules.ko_bonus;
      }
      if (result === "sub") {
        breakdown.sub_win = rules.sub_win;
        score += rules.sub_win;
      }

      // Round bonuses
      if (finishRound === 1) {
        breakdown.round_bonus = rules.round_1_finish;
        score += rules.round_1_finish;
      } else if (finishRound === 2) {
        breakdown.round_bonus = rules.round_2_finish;
        score += rules.round_2_finish;
      } else if (finishRound === 3) {
        breakdown.round_bonus = rules.round_3_finish;
        score += rules.round_3_finish;
      }
    } else if (result === "dec") {
      breakdown.decision_win = rules.decision_win;
      score += rules.decision_win;
    }
  } else if (result === "loss") {
    breakdown.loss = rules.loss;
    score += rules.loss;
  }

  // Captain multiplier
  if (isCaptain) {
    score *= 1.5;
    breakdown.captain_multiplier = 1.5;
  }

  return {
    total: Math.round(score * 100) / 100,
    breakdown,
  };
}

// ---------------------------------------------------------------------------
// Process fight stats and update fantasy scores for a league
// ---------------------------------------------------------------------------

export async function processEventScores(
  eventId: string,
  leagueId: string
): Promise<void> {
  const rules = await loadScoringRules();

  // Fetch all fights for this event with their stats
  const fights = await prisma.fight.findMany({
    where: { event_id: eventId },
    include: { fight_stats: true },
  });

  // Fetch all rosters for this league with their draft picks
  const rosters = await prisma.roster.findMany({
    where: { league_id: leagueId },
    include: {
      draft_picks: true,
    },
  });

  // For each roster, score each drafted fighter
  for (const roster of rosters) {
    for (const pick of roster.draft_picks) {
      // Find fight stats for this fighter
      for (const fight of fights) {
        const stat = fight.fight_stats.find((s) => s.fighter_id === pick.fighter_id);
        if (!stat) continue;

        const isCaptain = roster.captain_fighter_id === pick.fighter_id;

        const { total, breakdown } = calculateFighterScore(
          {
            sig_strikes: stat.sig_strikes,
            knockdowns: stat.knockdowns,
            takedowns: stat.takedowns,
            sub_attempts: stat.sub_attempts,
            reversals: stat.reversals,
            control_secs: stat.control_secs,
          },
          stat.result,
          stat.finish_round,
          isCaptain,
          rules
        );

        await prisma.fantasyScoreRecord.upsert({
          where: {
            roster_id_fighter_id: {
              roster_id: roster.id,
              fighter_id: pick.fighter_id,
            },
          },
          update: {
            total_pts: total,
            breakdown_json: breakdown,
          },
          create: {
            roster_id: roster.id,
            fighter_id: pick.fighter_id,
            total_pts: total,
            breakdown_json: breakdown,
          },
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Recalculate leaderboard rankings for a league
// ---------------------------------------------------------------------------

export async function recalculateLeaderboard(leagueId: string) {
  const rosters = await prisma.roster.findMany({
    where: { league_id: leagueId },
    include: {
      score_records: true,
      user: { select: { id: true, username: true } },
    },
  });

  const standings = rosters
    .map((roster) => ({
      rosterId: roster.id,
      userId: roster.user_id,
      username: roster.user.username,
      totalPoints: roster.score_records.reduce((sum, r) => sum + r.total_pts, 0),
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints);

  return standings.map((s, i) => ({ ...s, rank: i + 1 }));
}
