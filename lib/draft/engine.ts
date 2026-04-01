import prisma from "@/lib/db";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DraftPick {
  pickNumber: number;
  round: number;
  memberIndex: number; // 0-based index in the member order
  memberId: string;
}

export interface DraftState {
  leagueId: string;
  memberIds: string[]; // ordered list of member IDs
  rosterSize: number;
  picks: DraftPick[];
  currentPickNumber: number;
  isComplete: boolean;
}

// ---------------------------------------------------------------------------
// Generate snake draft order
// ---------------------------------------------------------------------------

/**
 * Generates a full snake-draft pick order.
 *
 * In a snake draft, odd rounds go 1..N and even rounds go N..1.
 *
 * @returns Array of { pickNumber, round, memberIndex } for every pick
 *          in the entire draft.
 */
export function generateSnakeDraftOrder(
  memberCount: number,
  rosterSize: number
): Omit<DraftPick, "memberId">[] {
  const picks: Omit<DraftPick, "memberId">[] = [];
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
// Get the next pick from the draft state
// ---------------------------------------------------------------------------

/**
 * Returns the DraftPick for the current turn, or null if the draft is
 * complete.
 */
export function getNextPick(state: DraftState): DraftPick | null {
  if (state.isComplete) return null;

  const totalPicks = state.memberIds.length * state.rosterSize;
  if (state.currentPickNumber > totalPicks) return null;

  const order = generateSnakeDraftOrder(
    state.memberIds.length,
    state.rosterSize
  );

  const slot = order.find((p) => p.pickNumber === state.currentPickNumber);
  if (!slot) return null;

  return {
    ...slot,
    memberId: state.memberIds[slot.memberIndex],
  };
}

// ---------------------------------------------------------------------------
// Validate a pick
// ---------------------------------------------------------------------------

/**
 * Checks whether a fighter is still available (not already drafted) in the
 * given league.
 *
 * @returns `{ valid: true }` or `{ valid: false, reason: string }`
 */
export async function validatePick(
  leagueId: string,
  fighterId: string
): Promise<{ valid: true } | { valid: false; reason: string }> {
  // Check if the fighter exists
  const fighter = await prisma.fighter.findUnique({
    where: { id: fighterId },
  });

  if (!fighter) {
    return { valid: false, reason: "Fighter does not exist." };
  }

  // Check if fighter is already drafted in this league
  const existing = await prisma.draftPick.findFirst({
    where: {
      fighter_id: fighterId,
      roster: { league_id: leagueId },
    },
  });

  if (existing) {
    return { valid: false, reason: "Fighter has already been drafted in this league." };
  }

  return { valid: true };
}

// ---------------------------------------------------------------------------
// Auto-pick best available fighter
// ---------------------------------------------------------------------------

/**
 * Automatically drafts the highest-ranked available fighter for a user
 * in the given league.
 *
 * @returns The drafted fighter's ID, or null if no fighters are available.
 */
export async function autoPickBestAvailable(
  leagueId: string,
  userId: string
): Promise<string | null> {
  // Get all fighter IDs already drafted in this league
  const draftedPicks = await prisma.draftPick.findMany({
    where: { roster: { league_id: leagueId } },
    select: { fighter_id: true },
  });
  const draftedIds = new Set(draftedPicks.map((p) => p.fighter_id));

  // Get the best available fighter (lowest ufc_ranking number first)
  const bestFighter = await prisma.fighter.findFirst({
    where: {
      id: { notIn: Array.from(draftedIds) },
    },
    orderBy: [{ ufc_ranking: "asc" }, { name: "asc" }],
  });

  if (!bestFighter) return null;

  // Find or create the user's roster for this league
  let roster = await prisma.roster.findUnique({
    where: { league_id_user_id: { league_id: leagueId, user_id: userId } },
  });

  if (!roster) {
    roster = await prisma.roster.create({
      data: { league_id: leagueId, user_id: userId },
    });
  }

  // Get current pick count to determine pick/round number
  const pickCount = await prisma.draftPick.count({
    where: { roster: { league_id: leagueId } },
  });

  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    include: { memberships: true },
  });

  const memberCount = league?.memberships.length ?? 1;
  const pickNumber = pickCount + 1;
  const roundNumber = Math.ceil(pickNumber / memberCount);

  await prisma.draftPick.create({
    data: {
      roster_id: roster.id,
      fighter_id: bestFighter.id,
      pick_number: pickNumber,
      round_number: roundNumber,
    },
  });

  return bestFighter.id;
}
