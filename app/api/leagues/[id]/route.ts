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
        event: true,
        memberships: {
          include: {
            user: {
              select: { id: true, username: true, email: true },
            },
          },
        },
        rosters: {
          include: {
            draft_picks: {
              include: { fighter: true },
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

    return NextResponse.json({ league }, { status: 200 });
  } catch (error) {
    console.error('Get league error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
