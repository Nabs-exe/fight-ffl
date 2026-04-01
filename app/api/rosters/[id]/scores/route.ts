import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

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

    const { id: rosterId } = await params;

    const roster = await prisma.roster.findUnique({
      where: { id: rosterId },
      include: {
        draft_picks: {
          include: {
            fighter: true,
          },
        },
        score_records: {
          include: {
            fighter: true,
          },
        },
        league: { select: { id: true, name: true } },
      },
    });

    if (!roster) {
      return NextResponse.json(
        { error: 'Roster not found' },
        { status: 404 }
      );
    }

    if (roster.user_id !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    const breakdown = roster.draft_picks.map((dp) => {
      const scoreRecord = roster.score_records.find(
        (sr) => sr.fighter_id === dp.fighter_id
      );
      const isCaptain = roster.captain_fighter_id === dp.fighter_id;
      const rawScore = scoreRecord?.total_pts ?? 0;
      const multiplier = isCaptain ? 1.5 : 1;

      return {
        fighter_id: dp.fighter_id,
        fighter_name: dp.fighter.name,
        is_captain: isCaptain,
        raw_score: rawScore,
        captain_multiplier: multiplier,
        adjusted_score: rawScore * multiplier,
        breakdown: scoreRecord?.breakdown_json ?? null,
      };
    });

    const totalScore = breakdown.reduce(
      (sum, f) => sum + f.adjusted_score,
      0
    );

    return NextResponse.json(
      {
        roster_id: rosterId,
        league: roster.league,
        total_score: totalScore,
        fighters: breakdown,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get roster scores error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
