import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type RouteParams = { params: Promise<{ id: string }> };

const VALID_MOVES = [
  'jab',
  'cross',
  'headkick',
  'bodykick',
  'takedown',
  'submission',
  'guard',
  'clinch',
] as const;

type Move = (typeof VALID_MOVES)[number];

interface ActionBody {
  move: Move;
}

interface GameState {
  round: number;
  max_rounds: number;
  turn: number;
  player_hp: number;
  opponent_hp: number;
  player_stamina: number;
  opponent_stamina: number;
  player_actions: string[];
  opponent_actions: string[];
  log: string[];
  status: string;
  result: string | null;
}

// Damage and stamina cost tables based on move type
const MOVE_CONFIG: Record<
  Move,
  {
    base_damage: number;
    stamina_cost: number;
    countered_by: Move[];
  }
> = {
  jab: {
    base_damage: 5,
    stamina_cost: 3,
    countered_by: ['guard', 'clinch'],
  },
  cross: {
    base_damage: 10,
    stamina_cost: 7,
    countered_by: ['guard', 'clinch'],
  },
  headkick: {
    base_damage: 15,
    stamina_cost: 12,
    countered_by: ['guard', 'takedown'],
  },
  bodykick: {
    base_damage: 12,
    stamina_cost: 10,
    countered_by: ['guard', 'clinch'],
  },
  takedown: {
    base_damage: 8,
    stamina_cost: 15,
    countered_by: ['submission', 'headkick'],
  },
  submission: {
    base_damage: 20,
    stamina_cost: 20,
    countered_by: ['jab', 'cross'],
  },
  guard: {
    base_damage: 0,
    stamina_cost: 2,
    countered_by: ['takedown', 'submission'],
  },
  clinch: {
    base_damage: 3,
    stamina_cost: 5,
    countered_by: ['headkick', 'bodykick'],
  },
};

function calculateDamage(
  move: Move,
  isCountered: boolean
): number {
  const config = MOVE_CONFIG[move];
  if (isCountered) return Math.floor(config.base_damage * 0.25);
  return Math.max(1, config.base_damage);
}

function pickAIMove(state: GameState): Move {
  if (state.opponent_stamina < 20) return 'guard';
  if (state.opponent_hp < 30) {
    const finishMoves: Move[] = ['cross', 'headkick', 'submission'];
    return finishMoves[Math.floor(Math.random() * finishMoves.length)] as Move;
  }
  return VALID_MOVES[Math.floor(Math.random() * VALID_MOVES.length)] as Move;
}

export async function POST(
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
    const body: ActionBody = await request.json();
    const { move } = body;

    if (!move || !VALID_MOVES.includes(move)) {
      return NextResponse.json(
        {
          error: `Invalid move. Valid moves: ${VALID_MOVES.join(', ')}`,
        },
        { status: 400 }
      );
    }

    const session = await prisma.gameSession.findUnique({
      where: { id },
    });

    if (!session) {
      return NextResponse.json(
        { error: 'Game session not found' },
        { status: 404 }
      );
    }

    if (session.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You do not own this game session' },
        { status: 403 }
      );
    }

    const roundsData = session.rounds_json as unknown as GameState | null;
    if (!roundsData || roundsData.status !== 'IN_PROGRESS') {
      return NextResponse.json(
        { error: 'Game session is not in progress' },
        { status: 422 }
      );
    }

    const state: GameState = { ...roundsData };

    // Player move config
    const playerMoveConfig = MOVE_CONFIG[move];

    // Check stamina
    if (state.player_stamina < playerMoveConfig.stamina_cost) {
      return NextResponse.json(
        { error: 'Not enough stamina for this move' },
        { status: 422 }
      );
    }

    // AI picks a move
    const aiMove = pickAIMove(state);
    const aiMoveConfig = MOVE_CONFIG[aiMove];

    // Determine counters
    const playerIsCountered = playerMoveConfig.countered_by.includes(aiMove);
    const aiIsCountered = aiMoveConfig.countered_by.includes(move);

    // Calculate damage
    const playerDamage = calculateDamage(move, playerIsCountered);
    const aiDamage = calculateDamage(aiMove, aiIsCountered);

    // Apply results
    state.opponent_hp = Math.max(0, state.opponent_hp - playerDamage);
    state.player_hp = Math.max(0, state.player_hp - aiDamage);
    state.player_stamina = Math.max(0, state.player_stamina - playerMoveConfig.stamina_cost);
    state.opponent_stamina = Math.max(0, state.opponent_stamina - aiMoveConfig.stamina_cost);

    // Stamina recovery per turn
    state.player_stamina = Math.min(100, state.player_stamina + 3);
    state.opponent_stamina = Math.min(100, state.opponent_stamina + 3);

    // Build log entry
    const turnLog: string[] = [];
    turnLog.push(
      `Turn ${state.turn}: You used ${move}${playerIsCountered ? ' (COUNTERED!)' : ''} dealing ${playerDamage} dmg.`
    );
    turnLog.push(
      `Opponent used ${aiMove}${aiIsCountered ? ' (COUNTERED!)' : ''} dealing ${aiDamage} dmg.`
    );

    state.player_actions.push(move);
    state.opponent_actions.push(aiMove);
    state.log.push(...turnLog);

    // Check for KO
    let winner: string | null = null;

    if (state.opponent_hp <= 0 && state.player_hp <= 0) {
      state.status = 'COMPLETED';
      state.result = 'DRAW';
      winner = 'DRAW';
      state.log.push('Double KO! The fight is a draw.');
    } else if (state.opponent_hp <= 0) {
      state.status = 'COMPLETED';
      state.result = 'WIN';
      winner = 'PLAYER';
      state.log.push('KO! You win the fight!');
    } else if (state.player_hp <= 0) {
      state.status = 'COMPLETED';
      state.result = 'LOSS';
      winner = 'OPPONENT';
      state.log.push('KO! You have been knocked out.');
    }

    // Advance turn/round
    state.turn += 1;
    const turnsPerRound = 10;
    if (state.turn > turnsPerRound && state.status === 'IN_PROGRESS') {
      state.round += 1;
      state.turn = 1;

      state.player_stamina = Math.min(100, state.player_stamina + 15);
      state.opponent_stamina = Math.min(100, state.opponent_stamina + 15);

      state.log.push(`--- Round ${state.round} ---`);

      if (state.round > state.max_rounds) {
        state.status = 'COMPLETED';
        if (state.player_hp > state.opponent_hp) {
          state.result = 'WIN';
          winner = 'PLAYER';
          state.log.push("Decision! You win by judges' decision.");
        } else if (state.opponent_hp > state.player_hp) {
          state.result = 'LOSS';
          winner = 'OPPONENT';
          state.log.push("Decision! You lose by judges' decision.");
        } else {
          state.result = 'DRAW';
          winner = 'DRAW';
          state.log.push('Decision! The fight is a draw.');
        }
      }
    }

    const updatedSession = await prisma.gameSession.update({
      where: { id },
      data: {
        rounds_json: JSON.parse(JSON.stringify(state)),
        winner,
        coins_earned: winner === 'PLAYER' ? 100 : 0,
      },
    });

    return NextResponse.json(
      {
        session: updatedSession,
        turn_result: {
          player_move: move,
          opponent_move: aiMove,
          player_damage_dealt: playerDamage,
          player_damage_received: aiDamage,
          player_countered: playerIsCountered,
          opponent_countered: aiIsCountered,
          log: turnLog,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Game action error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
