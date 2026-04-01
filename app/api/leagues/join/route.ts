import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

interface JoinLeagueBody {
  invite_code: string;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: JoinLeagueBody = await request.json();
    const { invite_code } = body;

    if (!invite_code) {
      return NextResponse.json(
        { error: 'invite_code is required' },
        { status: 400 }
      );
    }

    const league = await prisma.league.findUnique({
      where: { invite_code },
      include: {
        memberships: true,
      },
    });

    if (!league) {
      return NextResponse.json(
        { error: 'Invalid invite code' },
        { status: 404 }
      );
    }

    if (league.status !== 'OPEN') {
      return NextResponse.json(
        { error: 'This league is no longer accepting members' },
        { status: 422 }
      );
    }

    const alreadyMember = league.memberships.some((m) => m.user_id === user.id);
    if (alreadyMember) {
      return NextResponse.json(
        { error: 'You are already a member of this league' },
        { status: 409 }
      );
    }

    const nextDraftOrder = league.memberships.length + 1;

    const membership = await prisma.leagueMembership.create({
      data: {
        league_id: league.id,
        user_id: user.id,
        draft_order: nextDraftOrder,
      },
      include: {
        league: { select: { id: true, name: true } },
        user: { select: { id: true, username: true } },
      },
    });

    return NextResponse.json({ membership }, { status: 201 });
  } catch (error) {
    console.error('Join league error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
