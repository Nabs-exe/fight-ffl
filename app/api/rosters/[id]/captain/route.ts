import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type RouteParams = { params: Promise<{ id: string }> };

interface SetCaptainBody {
  fighter_id: string;
}

export async function PATCH(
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

    const { id: rosterId } = await params;
    const body: SetCaptainBody = await request.json();
    const { fighter_id } = body;

    if (!fighter_id) {
      return NextResponse.json(
        { error: 'fighter_id is required' },
        { status: 400 }
      );
    }

    const roster = await prisma.roster.findUnique({
      where: { id: rosterId },
      include: {
        draft_picks: true,
        league: true,
      },
    });

    if (!roster) {
      return NextResponse.json(
        { error: 'Roster not found' },
        { status: 404 }
      );
    }

    if (roster.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You do not own this roster' },
        { status: 403 }
      );
    }

    const fighterOnRoster = roster.draft_picks.find(
      (dp) => dp.fighter_id === fighter_id
    );

    if (!fighterOnRoster) {
      return NextResponse.json(
        { error: 'Fighter is not on this roster' },
        { status: 400 }
      );
    }

    // Cannot change captain once event is LIVE or COMPLETED
    if (['ACTIVE', 'COMPLETED'].includes(roster.league.status)) {
      return NextResponse.json(
        { error: 'Cannot change captain after the event has started' },
        { status: 422 }
      );
    }

    const updatedRoster = await prisma.roster.update({
      where: { id: rosterId },
      data: {
        captain_fighter_id: fighter_id,
      },
      include: {
        draft_picks: {
          include: { fighter: true },
        },
        captain_fighter: true,
      },
    });

    return NextResponse.json({ roster: updatedRoster }, { status: 200 });
  } catch (error) {
    console.error('Set captain error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
