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

    const { id } = await params;

    const league = await prisma.league.findUnique({
      where: { id },
      include: {
        memberships: {
          include: {
            user: { select: { id: true, username: true } },
          },
        },
        rosters: {
          include: {
            user: { select: { id: true, username: true } },
            score_records: {
              include: {
                fighter: true,
              },
            },
          },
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
    if (!isMember && user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'You are not a member of this league' },
        { status: 403 }
      );
    }

    const leaderboard = league.rosters
      .map((roster) => {
        const totalScore = roster.score_records.reduce(
          (sum, sr) => sum + sr.total_pts,
          0
        );

        const fighterScores = roster.score_records.map((sr) => ({
          fighter_id: sr.fighter_id,
          fighter_name: sr.fighter.name,
          score: sr.total_pts,
          is_captain: roster.captain_fighter_id === sr.fighter_id,
        }));

        return {
          user_id: roster.user_id,
          username: roster.user.username,
          total_score: totalScore,
          fighter_scores: fighterScores,
        };
      })
      .sort((a, b) => b.total_score - a.total_score)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));

    return NextResponse.json({ leaderboard }, { status: 200 });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
