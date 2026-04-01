import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

const MAX_STAT_POINTS = 30;
const MAX_SINGLE_STAT = 10;
const STAT_KEYS = ['striking', 'wrestling', 'bjj', 'cardio', 'chin'] as const;

interface CreateCustomFighterBody {
  name: string;
  style: string;
  weight_class: string;
  stats: {
    striking: number;
    wrestling: number;
    bjj: number;
    cardio: number;
    chin: number;
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const fighters = await prisma.customFighter.findMany({
      where: { user_id: user.id },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({ fighters }, { status: 200 });
  } catch (error) {
    console.error('List custom fighters error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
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

    const body: CreateCustomFighterBody = await request.json();
    const { name, style, weight_class, stats } = body;

    if (!name || !stats) {
      return NextResponse.json(
        { error: 'name and stats are required' },
        { status: 400 }
      );
    }

    // Validate all stat keys are present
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

    const fighter = await prisma.customFighter.create({
      data: {
        user_id: user.id,
        name,
        style: style ?? 'Orthodox',
        weight_class: weight_class ?? 'Middleweight',
        striking: stats.striking,
        wrestling: stats.wrestling,
        bjj: stats.bjj,
        cardio: stats.cardio,
        chin: stats.chin,
      },
    });

    return NextResponse.json({ fighter }, { status: 201 });
  } catch (error) {
    console.error('Create custom fighter error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
