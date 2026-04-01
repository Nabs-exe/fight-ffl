import { Worker, Job, Queue } from "bullmq";
import { PrismaClient } from "@prisma/client";
import IORedis from "ioredis";

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

const prisma = new PrismaClient();
const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

// Queue for scheduling follow-up timers
const draftTimerQueue = new Queue("draft-timer", { connection });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface DraftTimerJob {
  leagueId: string;
  pickNumber: number;
  round: number;
  userId: string;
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
// Snake draft order helpers
// ---------------------------------------------------------------------------

function generateSnakeDraftOrder(
  memberCount: number,
  rosterSize: number
): { pickNumber: number; round: number; memberIndex: number }[] {
  const picks: { pickNumber: number; round: number; memberIndex: number }[] = [];
  let pickNumber = 1;

  for (let round = 1; round <= rosterSize; round++) {
    const isEvenRound = round % 2 === 0;
    for (let i = 0; i < memberCount; i++) {
      const memberIndex = isEvenRound ? memberCount - 1 - i : i;
      picks.push({ pickNumber, round, memberIndex });
      pickNumber++;
    }
  }

  return picks;
}

// ---------------------------------------------------------------------------
// Auto-pick: select highest-ranked available fighter
// ---------------------------------------------------------------------------

async function autoPickBestAvailable(
  leagueId: string,
  rosterId: string,
  eventId: string
): Promise<{ fighterId: string; fighterName: string } | null> {
  // Get all fighter IDs already drafted in this league
  const draftedPicks = await prisma.draftPick.findMany({
    where: { roster: { league_id: leagueId } },
    select: { fighter_id: true },
  });
  const draftedIds = new Set(draftedPicks.map((p) => p.fighter_id));

  // Get fighters on the event card who haven't been drafted
  const eventFights = await prisma.fight.findMany({
    where: { event_id: eventId },
    select: { fighter_a_id: true, fighter_b_id: true },
  });

  const eventFighterIds = new Set<string>();
  for (const fight of eventFights) {
    eventFighterIds.add(fight.fighter_a_id);
    eventFighterIds.add(fight.fighter_b_id);
  }

  const availableIds = Array.from(eventFighterIds).filter(
    (id) => !draftedIds.has(id)
  );

  if (availableIds.length === 0) return null;

  // Pick the highest-ranked available fighter (lowest ufc_ranking, nulls last, then alphabetical)
  const bestFighter = await prisma.fighter.findFirst({
    where: { id: { in: availableIds } },
    orderBy: [
      { ufc_ranking: { sort: "asc", nulls: "last" } },
      { name: "asc" },
    ],
  });

  if (!bestFighter) return null;

  return { fighterId: bestFighter.id, fighterName: bestFighter.name };
}

// ---------------------------------------------------------------------------
// Worker
// ---------------------------------------------------------------------------

const draftTimerWorker = new Worker<DraftTimerJob>(
  "draft-timer",
  async (job: Job<DraftTimerJob>) => {
    const { leagueId, pickNumber, round, userId } = job.data;
    console.log(
      `[DraftTimer] Timer expired for league ${leagueId}, pick #${pickNumber} (round ${round}), user ${userId}`
    );

    // 1. Check if the pick has already been made (user beat the timer)
    const league = await prisma.league.findUnique({
      where: { id: leagueId },
      include: {
        memberships: { orderBy: { draft_order: "asc" } },
        rosters: { include: { draft_picks: true } },
        event: true,
      },
    });

    if (!league) {
      console.log(`[DraftTimer] League ${leagueId} not found, skipping`);
      return;
    }

    if (league.status !== "DRAFTING") {
      console.log(`[DraftTimer] League ${leagueId} is not in DRAFTING status, skipping`);
      return;
    }

    // Count total picks already made
    const totalPicksMade = league.rosters.reduce(
      (sum, r) => sum + r.draft_picks.length,
      0
    );

    // If this pick was already made, skip
    if (totalPicksMade >= pickNumber) {
      console.log(`[DraftTimer] Pick #${pickNumber} already made, skipping auto-pick`);
      return;
    }

    // 2. Find the user's roster
    const roster = league.rosters.find((r) => r.user_id === userId);
    if (!roster) {
      console.error(`[DraftTimer] No roster found for user ${userId} in league ${leagueId}`);
      return;
    }

    // 3. Auto-pick the best available fighter
    const picked = await autoPickBestAvailable(leagueId, roster.id, league.event_id);
    if (!picked) {
      console.log(`[DraftTimer] No available fighters to auto-pick`);
      return;
    }

    // 4. Create the draft pick
    await prisma.draftPick.create({
      data: {
        roster_id: roster.id,
        fighter_id: picked.fighterId,
        pick_number: pickNumber,
        round_number: round,
      },
    });

    console.log(
      `[DraftTimer] Auto-picked ${picked.fighterName} for user ${userId} (pick #${pickNumber})`
    );

    // 5. Emit auto-pick event
    emitWSEvent(`league:${leagueId}`, "draft:auto_picked", {
      league_id: leagueId,
      user_id: userId,
      fighter_id: picked.fighterId,
      fighter_name: picked.fighterName,
      pick_number: pickNumber,
      round: round,
    });

    // 6. Advance to next turn
    const memberCount = league.memberships.length;
    const rosterSize = league.roster_size;
    const totalPicks = memberCount * rosterSize;
    const nextPickNumber = pickNumber + 1;

    if (nextPickNumber > totalPicks) {
      // Draft is complete
      await prisma.league.update({
        where: { id: leagueId },
        data: { status: "ACTIVE" },
      });

      emitWSEvent(`league:${leagueId}`, "draft:complete", {
        league_id: leagueId,
        message: "Draft is complete!",
      });

      console.log(`[DraftTimer] Draft complete for league ${leagueId}`);
      return;
    }

    // Determine who picks next using snake order
    const draftOrder = generateSnakeDraftOrder(memberCount, rosterSize);
    const nextSlot = draftOrder.find((p) => p.pickNumber === nextPickNumber);
    if (!nextSlot) {
      console.error(`[DraftTimer] Could not find next slot for pick #${nextPickNumber}`);
      return;
    }

    const nextMembership = league.memberships[nextSlot.memberIndex];
    if (!nextMembership) {
      console.error(`[DraftTimer] No membership at index ${nextSlot.memberIndex}`);
      return;
    }

    // Emit turn changed event
    emitWSEvent(`league:${leagueId}`, "draft:turn_changed", {
      league_id: leagueId,
      current_pick: nextPickNumber,
      current_round: nextSlot.round,
      current_drafter_id: nextMembership.user_id,
      timer_secs: league.draft_timer_secs,
    });

    // 7. Schedule the next timer
    await draftTimerQueue.add(
      "draft-timer",
      {
        leagueId,
        pickNumber: nextPickNumber,
        round: nextSlot.round,
        userId: nextMembership.user_id,
      },
      {
        delay: league.draft_timer_secs * 1000,
        jobId: `draft-timer-${leagueId}-pick-${nextPickNumber}`,
        removeOnComplete: true,
        removeOnFail: { count: 50 },
      }
    );

    console.log(
      `[DraftTimer] Next timer set for pick #${nextPickNumber}, user ${nextMembership.user_id} (${league.draft_timer_secs}s)`
    );
  },
  {
    connection,
    concurrency: 10,
  }
);

// ---------------------------------------------------------------------------
// Event handlers
// ---------------------------------------------------------------------------

draftTimerWorker.on("completed", (job) => {
  console.log(`[DraftTimer] Job ${job.id} completed`);
});

draftTimerWorker.on("failed", (job, err) => {
  console.error(`[DraftTimer] Job ${job?.id} failed:`, err.message);
});

draftTimerWorker.on("error", (err) => {
  console.error("[DraftTimer] Worker error:", err.message);
});

console.log("[DraftTimer] Started and listening for jobs...");

export { draftTimerQueue };
export default draftTimerWorker;
