import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { generateSnakeDraftOrder } from '@/lib/draft/engine';

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(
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

    const { id } = await params;

    const league = await prisma.league.findUnique({
      where: { id },
      include: {
        memberships: {
          include: {
            user: { select: { id: true, username: true } },
          },
          orderBy: { created_at: 'asc' },
        },
      },
    });

    if (!league) {
      return NextResponse.json(
        { error: 'League not found' },
        { status: 404 }
      );
    }

    const isMember = league.memberships.some((m) => m.user_id === user.id);
    if (!isMember) {
      return NextResponse.json(
        { error: 'You are not a member of this league' },
        { status: 403 }
      );
    }

    const picks = await prisma.draftPick.findMany({
      where: { roster: { league_id: id } },
      include: {
        fighter: true,
        roster: {
          include: {
            user: { select: { id: true, username: true } },
          },
        },
      },
      orderBy: { pick_number: 'asc' },
    });

    const totalPicks = league.memberships.length * league.roster_size;
    const draftOrder = generateSnakeDraftOrder(
      league.memberships.length,
      league.roster_size
    );

    const currentPickNumber = picks.length + 1;
    const memberIds = league.memberships.map((m) => m.user_id);
    const currentSlot = draftOrder.find((p) => p.pickNumber === currentPickNumber);
    const currentDrafter =
      currentPickNumber <= totalPicks && currentSlot
        ? memberIds[currentSlot.memberIndex] ?? null
        : null;

    const pickedFighterIds = picks.map((p) => p.fighter_id);

    const lastPick = picks.length > 0 ? picks[picks.length - 1] : null;
    const timerExpiresAt = lastPick
      ? new Date(
          new Date(lastPick.created_at).getTime() +
            league.draft_timer_secs * 1000
        ).toISOString()
      : null;

    return NextResponse.json(
      {
        draft_state: {
          league_id: id,
          status: league.status,
          total_picks: totalPicks,
          picks_made: picks.length,
          current_pick_number: currentPickNumber,
          current_drafter: currentDrafter,
          timer_expires_at: timerExpiresAt,
          draft_timer_secs: league.draft_timer_secs,
          picked_fighter_ids: pickedFighterIds,
          picks,
          draft_order: draftOrder,
          is_complete: picks.length >= totalPicks,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get draft state error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
