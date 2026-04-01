import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

interface CreateSessionBody {
  opponent_type: string;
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

    const body: CreateSessionBody = await request.json();
    const { opponent_type } = body;

    if (!opponent_type) {
      return NextResponse.json(
        { error: 'opponent_type is required' },
        { status: 400 }
      );
    }

    const session = await prisma.gameSession.create({
      data: {
        user_id: user.id,
        opponent_type,
        rounds_json: { rounds: [], state: 'IN_PROGRESS' },
      },
      include: {
        user: { select: { id: true, username: true } },
      },
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error('Create game session error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
