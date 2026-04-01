import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { EventStatus } from '@prisma/client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as EventStatus | null;

    const where = status ? { status } : {};

    const events = await prisma.event.findMany({
      where,
      include: {
        fights: {
          include: {
            fighter_a: true,
            fighter_b: true,
          },
        },
      },
      orderBy: { date_time: 'desc' },
    });

    return NextResponse.json({ events }, { status: 200 });
  } catch (error) {
    console.error('List events error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

interface CreateEventBody {
  name: string;
  date_time: string;
  venue: string;
  fights: Array<{
    fighter_a_id: string;
    fighter_b_id: string;
    order_num: number;
  }>;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);

    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden: admin access required' },
        { status: 403 }
      );
    }

    const body: CreateEventBody = await request.json();
    const { name, date_time, venue, fights } = body;

    if (!name || !date_time || !venue || !fights || fights.length === 0) {
      return NextResponse.json(
        { error: 'Name, date_time, venue, and at least one fight are required' },
        { status: 400 }
      );
    }

    const event = await prisma.event.create({
      data: {
        name,
        date_time: new Date(date_time),
        venue,
        status: 'UPCOMING',
        fights: {
          create: fights.map((f) => ({
            fighter_a_id: f.fighter_a_id,
            fighter_b_id: f.fighter_b_id,
            order_num: f.order_num,
            status: 'SCHEDULED',
          })),
        },
      },
      include: {
        fights: {
          include: {
            fighter_a: true,
            fighter_b: true,
          },
        },
      },
    });

    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    console.error('Create event error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
