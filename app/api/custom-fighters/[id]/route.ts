import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type RouteParams = { params: Promise<{ id: string }> };

const MAX_STAT_POINTS = 30;
const MAX_SINGLE_STAT = 10;
const STAT_KEYS = ['striking', 'wrestling', 'bjj', 'cardio', 'chin'] as const;

interface UpdateCustomFighterBody {
  name?: string;
  style?: string;
  weight_class?: string;
  stats?: {
    striking: number;
    wrestling: number;
    bjj: number;
    cardio: number;
    chin: number;
  };
}

export async function PATCH(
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

    const existing = await prisma.customFighter.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Custom fighter not found' },
        { status: 404 }
      );
    }

    if (existing.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You do not own this fighter' },
        { status: 403 }
      );
    }

    const body: UpdateCustomFighterBody = await request.json();
    const { name, style, weight_class, stats } = body;

    const updateData: Record<string, unknown> = {};

    if (name !== undefined) updateData.name = name;
    if (style !== undefined) updateData.style = style;
    if (weight_class !== undefined) updateData.weight_class = weight_class;

    if (stats) {
      for (const key of STAT_KEYS) {
        if (stats[key] === undefined || stats[key] === null) {
          return NextResponse.json(
            { error: `Missing stat: ${key}` },
            { status: 400 }
          );
        }

        if (!Number.isInteger(stats[key]) || stats[key] < 0) {
          return NextResponse.json(
            { error: `Stat ${key} must be a non-negative integer` },
            { status: 400 }
          );
        }

        if (stats[key] > MAX_SINGLE_STAT) {
          return NextResponse.json(
            { error: `Stat ${key} cannot exceed ${MAX_SINGLE_STAT}` },
            { status: 400 }
          );
        }
      }

      const totalPoints = STAT_KEYS.reduce((sum, key) => sum + stats[key], 0);
      if (totalPoints !== MAX_STAT_POINTS) {
        return NextResponse.json(
          {
            error: `Total stat points must equal ${MAX_STAT_POINTS}. Got ${totalPoints}.`,
          },
          { status: 400 }
        );
      }

      updateData.striking = stats.striking;
      updateData.wrestling = stats.wrestling;
      updateData.bjj = stats.bjj;
      updateData.cardio = stats.cardio;
      updateData.chin = stats.chin;
    }

    const fighter = await prisma.customFighter.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ fighter }, { status: 200 });
  } catch (error) {
    console.error('Update custom fighter error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
