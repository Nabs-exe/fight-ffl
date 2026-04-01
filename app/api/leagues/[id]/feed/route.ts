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
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') ?? '20', 10)));
    const offset = (page - 1) * limit;

    const league = await prisma.league.findUnique({
      where: { id },
      include: { memberships: true },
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

    // Get fantasy score records for rosters in this league
    const [records, total] = await Promise.all([
      prisma.fantasyScoreRecord.findMany({
        where: { roster: { league_id: id } },
        include: {
          fighter: { select: { id: true, name: true } },
          roster: {
            include: {
              user: { select: { id: true, username: true } },
            },
          },
        },
        orderBy: { created_at: 'desc' },
        skip: offset,
        take: limit,
      }),
      prisma.fantasyScoreRecord.count({
        where: { roster: { league_id: id } },
      }),
    ]);

    return NextResponse.json(
      {
        feed: records,
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get feed error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
