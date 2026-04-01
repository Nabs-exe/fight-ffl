import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params;

    const event = await prisma.event.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!event) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }

    const fights = await prisma.fight.findMany({
      where: { event_id: id },
      include: {
        fighter_a: true,
        fighter_b: true,
      },
    });

    const fighterMap = new Map<string, typeof fights[0]['fighter_a']>();
    for (const fight of fights) {
      fighterMap.set(fight.fighter_a.id, fight.fighter_a);
      fighterMap.set(fight.fighter_b.id, fight.fighter_b);
    }

    const fighters = Array.from(fighterMap.values());

    return NextResponse.json({ fighters }, { status: 200 });
  } catch (error) {
    console.error('Get event fighters error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
