import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type RouteParams = { params: Promise<{ id: string }> };

const VALID_TRANSITIONS: Record<string, string[]> = {
  UPCOMING: ['DRAFT_OPEN', 'CANCELLED'],
  DRAFT_OPEN: ['DRAFT_LOCKED', 'CANCELLED'],
  DRAFT_LOCKED: ['LIVE', 'CANCELLED'],
  LIVE: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const user = await getCurrentUser(request);

    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden: admin access required' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const { status } = await request.json();

    if (!status) {
      return NextResponse.json(
        { error: 'Status is required' },
        { status: 400 }
      );
    }

    const event = await prisma.event.findUnique({
      where: { id },
    });

    if (!event) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }

    const allowed = VALID_TRANSITIONS[event.status] ?? [];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        {
          error: `Cannot transition from ${event.status} to ${status}. Allowed: ${allowed.join(', ') || 'none'}`,
        },
        { status: 422 }
      );
    }

    const updated = await prisma.event.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({ event: updated }, { status: 200 });
  } catch (error) {
    console.error('Update event status error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
