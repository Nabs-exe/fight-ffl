import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { calculateFighterScore, loadScoringRules } from '@/lib/scoring/engine';
import type { FightStats } from '@/lib/scoring/engine';

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(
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

    const { id: fightId } = await params;
    const body = await request.json();

    const {
      fighter_id,
      result,
      finish_round,
      sig_strikes = 0,
      takedowns = 0,
      knockdowns = 0,
      sub_attempts = 0,
      control_secs = 0,
      reversals = 0,
    } = body;

    if (!fighter_id || !result) {
      return NextResponse.json(
        { error: 'fighter_id and result are required' },
        { status: 400 }
      );
    }

    const fight = await prisma.fight.findUnique({
      where: { id: fightId },
      include: { event: true },
    });

    if (!fight) {
      return NextResponse.json({ error: 'Fight not found' }, { status: 404 });
    }

    if (fight.fighter_a_id !== fighter_id && fight.fighter_b_id !== fighter_id) {
      return NextResponse.json(
        { error: 'Fighter is not in this fight' },
        { status: 400 }
      );
    }

    // Upsert fight stats
    const stats = await prisma.fightStat.upsert({
      where: {
        fight_id_fighter_id: { fight_id: fightId, fighter_id },
      },
      create: {
        fight_id: fightId,
        fighter_id,
        result,
        finish_round: finish_round ?? null,
        sig_strikes,
        takedowns,
        knockdowns,
        sub_attempts,
        control_secs,
        reversals,
      },
      update: {
        result,
        finish_round: finish_round ?? null,
        sig_strikes,
        takedowns,
        knockdowns,
        sub_attempts,
        control_secs,
        reversals,
      },
    });

    const rules = await loadScoringRules();

    const fightStats: FightStats = {
      sig_strikes: stats.sig_strikes,
      knockdowns: stats.knockdowns,
      takedowns: stats.takedowns,
      sub_attempts: stats.sub_attempts,
      reversals: stats.reversals,
      control_secs: stats.control_secs,
    };

    // Update fantasy scores for all rosters that drafted this fighter
    const rosters = await prisma.roster.findMany({
      where: {
        league: { event_id: fight.event_id },
        draft_picks: { some: { fighter_id } },
      },
    });

    let recordsUpdated = 0;
    for (const roster of rosters) {
      const isCaptain = roster.captain_fighter_id === fighter_id;
      const { total, breakdown } = calculateFighterScore(
        fightStats,
        result,
        finish_round ?? null,
        isCaptain,
        rules
      );

      await prisma.fantasyScoreRecord.upsert({
        where: {
          roster_id_fighter_id: { roster_id: roster.id, fighter_id },
        },
        create: {
          roster_id: roster.id,
          fighter_id,
          total_pts: total,
          breakdown_json: breakdown,
        },
        update: {
          total_pts: total,
          breakdown_json: breakdown,
        },
      });
      recordsUpdated++;
    }

    return NextResponse.json(
      { stats, rosters_affected: recordsUpdated },
      { status: 201 }
    );
  } catch (error) {
    console.error('Submit fight stats error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
