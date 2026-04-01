import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { generateSnakeDraftOrder } from '@/lib/draft/engine';

type RouteParams = { params: Promise<{ id: string }> };

interface PickBody {
  fighter_id: string;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { id: leagueId } = await params;
    const body: PickBody = await request.json();
    const { fighter_id } = body;

    if (!fighter_id) {
      return NextResponse.json(
        { error: 'fighter_id is required' },
        { status: 400 }
      );
    }

    const league = await prisma.league.findUnique({
      where: { id: leagueId },
      include: {
        memberships: { orderBy: { draft_order: 'asc' } },
      },
    });

    if (!league) {
      return NextResponse.json(
        { error: 'League not found' },
        { status: 404 }
      );
    }

    if (league.status !== 'DRAFTING') {
      return NextResponse.json(
        { error: 'Draft is not currently active' },
        { status: 422 }
      );
    }

    const membership = league.memberships.find((m) => m.user_id === user.id);
    if (!membership) {
      return NextResponse.json(
        { error: 'You are not a member of this league' },
        { status: 403 }
      );
    }

    // Get existing picks for this league (through rosters)
    const existingPicks = await prisma.draftPick.findMany({
      where: { roster: { league_id: leagueId } },
      orderBy: { pick_number: 'asc' },
    });

    const memberIds = league.memberships.map((m) => m.user_id);
    const totalPicks = league.memberships.length * league.roster_size;

    if (existingPicks.length >= totalPicks) {
      return NextResponse.json(
        { error: 'Draft is complete' },
        { status: 422 }
      );
    }

    const draftOrder = generateSnakeDraftOrder(
      league.memberships.length,
      league.roster_size
    );

    const currentPickNumber = existingPicks.length + 1;
    const currentSlot = draftOrder.find((p) => p.pickNumber === currentPickNumber);

    if (!currentSlot) {
      return NextResponse.json(
        { error: 'Draft is complete' },
        { status: 422 }
      );
    }

    const expectedDrafterId = memberIds[currentSlot.memberIndex];
    if (expectedDrafterId !== user.id) {
      return NextResponse.json(
        { error: 'It is not your turn to pick' },
        { status: 422 }
      );
    }

    // Check fighter not already picked
    const alreadyPicked = existingPicks.some(
      (p) => p.fighter_id === fighter_id
    );
    if (alreadyPicked) {
      return NextResponse.json(
        { error: 'This fighter has already been drafted' },
        { status: 409 }
      );
    }

    // Verify fighter exists and belongs to the event
    const fight = await prisma.fight.findFirst({
      where: {
        event_id: league.event_id,
        OR: [
          { fighter_a_id: fighter_id },
          { fighter_b_id: fighter_id },
        ],
      },
    });

    if (!fight) {
      return NextResponse.json(
        { error: 'Fighter is not part of this event' },
        { status: 400 }
      );
    }

    // Create the pick and update/create roster in a transaction
    const pick = await prisma.$transaction(async (tx) => {
      // Upsert roster
      let roster = await tx.roster.findFirst({
        where: {
          league_id: leagueId,
          user_id: user.id,
        },
      });

      if (!roster) {
        roster = await tx.roster.create({
          data: {
            league_id: leagueId,
            user_id: user.id,
          },
        });
      }

      const draftPick = await tx.draftPick.create({
        data: {
          roster_id: roster.id,
          fighter_id,
          pick_number: currentPickNumber,
          round_number: currentSlot.round,
        },
        include: { fighter: true },
      });

      return draftPick;
    });

    return NextResponse.json({ pick }, { status: 201 });
  } catch (error) {
    console.error('Submit draft pick error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
