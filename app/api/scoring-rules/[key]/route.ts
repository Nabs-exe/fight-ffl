import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type RouteParams = { params: Promise<{ key: string }> };

interface UpdateRuleBody {
  value: number;
  description?: string;
}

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

    const { key } = await params;
    const body: UpdateRuleBody = await request.json();
    const { value, description } = body;

    if (value === undefined || value === null) {
      return NextResponse.json(
        { error: 'value is required' },
        { status: 400 }
      );
    }

    const existing = await prisma.scoringRule.findUnique({
      where: { rule_key: key },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Scoring rule not found' },
        { status: 404 }
      );
    }

    const rule = await prisma.scoringRule.update({
      where: { rule_key: key },
      data: {
        value,
        ...(description !== undefined ? { description } : {}),
      },
    });

    return NextResponse.json({ rule }, { status: 200 });
  } catch (error) {
    console.error('Update scoring rule error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
