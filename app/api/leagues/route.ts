import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { generateInviteCode } from '@/lib/utils';

interface CreateLeagueBody {
  event_id: string;
  name: string;
  draft_timer_secs: number;
  roster_size: number;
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

    const body: CreateLeagueBody = await request.json();
    const { event_id, name, draft_timer_secs, roster_size } = body;

    if (!event_id || !name || !draft_timer_secs || !roster_size) {
      return NextResponse.json(
        { error: 'event_id, name, draft_timer_secs, and roster_size are required' },
        { status: 400 }
      );
    }

    if (draft_timer_secs < 10 || draft_timer_secs > 300) {
      return NextResponse.json(
        { error: 'draft_timer_secs must be between 10 and 300' },
        { status: 400 }
      );
    }

    if (roster_size < 1 || roster_size > 20) {
      return NextResponse.json(
        { error: 'roster_size must be between 1 and 20' },
        { status: 400 }
      );
    }

    const event = await prisma.event.findUnique({
      where: { id: event_id },
    });

    if (!event) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }

    const invite_code = generateInviteCode();

    const league = await prisma.league.create({
      data: {
        name,
        event_id,
        owner_id: user.id,
        invite_code,
        draft_timer_secs,
        roster_size,
        status: 'OPEN',
        memberships: {
          create: {
            user_id: user.id,
            draft_order: 1,
          },
        },
      },
      include: {
        memberships: {
          include: { user: { select: { id: true, username: true } } },
        },
        event: true,
      },
    });

    return NextResponse.json({ league }, { status: 201 });
  } catch (error) {
    console.error('Create league error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
