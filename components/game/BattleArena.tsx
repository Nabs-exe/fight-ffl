"use client";

import { useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { showToast } from "@/components/ui/Toast";
import { useGameStore, type GamePhase, type Move } from "@/store/gameStore";
import type { CustomFighter } from "@/types";

interface BattleArenaProps {
  playerFighter: CustomFighter;
}

// CPU fighter generator
function generateCPU(playerTotal: number): CustomFighter {
  const budget = Math.max(20, Math.min(30, playerTotal));
  const stats = { striking: 0, wrestling: 0, bjj: 0, cardio: 0, chin: 0 };
  let remaining = budget;
  const keys = Object.keys(stats) as (keyof typeof stats)[];
  // Random distribution
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    if (i === keys.length - 1) {
      stats[key] = Math.min(10, remaining);
    } else {
      stats[key] = Math.min(10, Math.floor(Math.random() * (remaining / (keys.length - i) * 2)));
      remaining -= stats[key];
    }
  }

  return {
    id: "cpu",
    user_id: "cpu",
    name: "CPU Fighter",
    style: ["Boxing", "Wrestling", "Muay Thai", "BJJ"][
      Math.floor(Math.random() * 4)
    ] as string,
    weight_class: "Any",
    ...stats,
    coins_spent: 0,
    created_at: new Date(),
    updated_at: new Date(),
  };
}

const MOVES: Record<GamePhase, Move[]> = {
  standUp: [
    { id: "jab", name: "Jab", type: "strike", staminaCost: 5, baseDamage: 8, stat: "striking" },
    { id: "cross", name: "Cross", type: "strike", staminaCost: 8, baseDamage: 14, stat: "striking" },
    { id: "kick", name: "Leg Kick", type: "strike", staminaCost: 7, baseDamage: 10, stat: "striking" },
    { id: "headkick", name: "Head Kick", type: "strike", staminaCost: 12, baseDamage: 22, stat: "striking" },
    { id: "takedown", name: "Takedown", type: "grapple", staminaCost: 15, baseDamage: 0, stat: "wrestling" },
    { id: "clinch", name: "Clinch", type: "grapple", staminaCost: 10, baseDamage: 5, stat: "wrestling" },
  ],
  grapple: [
    { id: "gnp", name: "Ground & Pound", type: "strike", staminaCost: 8, baseDamage: 12, stat: "striking" },
    { id: "sub_attempt", name: "Submission Attempt", type: "submission", staminaCost: 12, baseDamage: 0, stat: "bjj" },
    { id: "advance", name: "Advance Position", type: "grapple", staminaCost: 10, baseDamage: 0, stat: "wrestling" },
    { id: "standup", name: "Stand Up", type: "escape", staminaCost: 10, baseDamage: 0, stat: "wrestling" },
  ],
  submission: [
    { id: "tighten", name: "Tighten Hold", type: "submission", staminaCost: 10, baseDamage: 0, stat: "bjj" },
    { id: "escape_sub", name: "Escape", type: "escape", staminaCost: 12, baseDamage: 0, stat: "bjj" },
  ],
  roundEnd: [],
  fightEnd: [],
};

function HPBar({
  current,
  max,
  label,
  color,
}: {
  current: number;
  max: number;
  label: string;
  color: string;
}) {
  const pct = Math.max(0, (current / max) * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-arena-muted">{label}</span>
        <span className="font-mono text-white">
          {Math.round(current)}/{max}
        </span>
      </div>
      <div className="h-3 bg-arena-bg rounded-full overflow-hidden">
        <motion.div
          className={`h-full ${color} rounded-full`}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </div>
  );
}

export function BattleArena({ playerFighter }: BattleArenaProps) {
  const {
    phase,
    round,
    playerHP,
    playerStamina,
    cpuHP,
    cpuStamina,
    playerMaxHP,
    cpuMaxHP,
    battleLog,
    isPlayerTurn,
    winner,
    setPhase,
    setRound,
    setPlayerHP,
    setPlayerStamina,
    setCpuHP,
    setCpuStamina,
    setIsPlayerTurn,
    setWinner,
    addLog,
    initFight,
  } = useGameStore();

  // Initialize fight
  useEffect(() => {
    const playerTotal =
      playerFighter.striking +
      playerFighter.wrestling +
      playerFighter.bjj +
      playerFighter.cardio +
      playerFighter.chin;
    const cpu = generateCPU(playerTotal);
    initFight(playerFighter, cpu);
  }, [playerFighter, initFight]);

  const cpuFighter = useGameStore((s) => s.cpuFighter);

  // Calculate damage
  const calcDamage = useCallback(
    (move: Move, attacker: CustomFighter, defender: CustomFighter): number => {
      const statBonus = attacker[move.stat as keyof CustomFighter] as number;
      const defStat =
        move.type === "strike"
          ? (defender.chin as number)
          : move.type === "grapple"
          ? (defender.wrestling as number)
          : (defender.bjj as number);
      const variance = 0.8 + Math.random() * 0.4;
      return Math.round(
        move.baseDamage * (1 + statBonus * 0.1) * (1 - defStat * 0.05) * variance
      );
    },
    []
  );

  // Check submission
  const checkSubmission = useCallback(
    (attacker: CustomFighter, defender: CustomFighter): boolean => {
      const attackBJJ = attacker.bjj;
      const defBJJ = defender.bjj;
      const chance = 0.1 + (attackBJJ - defBJJ) * 0.05;
      return Math.random() < Math.max(0.02, Math.min(0.4, chance));
    },
    []
  );

  // Check KO
  const checkKO = useCallback(
    (damage: number, defenderHP: number, maxHP: number): boolean => {
      if (defenderHP - damage <= 0) return true;
      const hpRatio = (defenderHP - damage) / maxHP;
      if (hpRatio < 0.15 && damage > 15) return Math.random() < 0.3;
      return false;
    },
    []
  );

  // Execute a move
  const executeMove = useCallback(
    (move: Move) => {
      if (!cpuFighter || phase === "roundEnd" || phase === "fightEnd") return;

      // Player move
      if (playerStamina < move.staminaCost) {
        addLog({ text: "Not enough stamina!", type: "system" });
        return;
      }

      setPlayerStamina(Math.max(0, playerStamina - move.staminaCost));

      // Resolve player action
      if (move.type === "strike") {
        const damage = calcDamage(move, playerFighter, cpuFighter);
        setCpuHP(Math.max(0, cpuHP - damage));
        addLog({
          text: `${playerFighter.name} lands ${move.name} for ${damage} damage!`,
          type: "player",
        });

        if (checkKO(damage, cpuHP, cpuMaxHP)) {
          setWinner("player");
          setPhase("fightEnd");
          addLog({ text: `KO! ${playerFighter.name} wins!`, type: "ko" });
          showToast({
            type: "ko",
            title: "KNOCKOUT!",
            description: `${playerFighter.name} knocks out the opponent!`,
          });
          return;
        }
      } else if (move.type === "grapple") {
        if (move.id === "takedown" || move.id === "clinch") {
          const success =
            Math.random() <
            0.4 + (playerFighter.wrestling - cpuFighter.wrestling) * 0.08;
          if (success) {
            setPhase("grapple");
            addLog({
              text: `${playerFighter.name} gets the ${move.name}!`,
              type: "player",
            });
          } else {
            addLog({
              text: `${move.name} defended by opponent!`,
              type: "system",
            });
          }
        } else if (move.id === "standup") {
          const success =
            Math.random() <
            0.5 + (playerFighter.wrestling - cpuFighter.wrestling) * 0.06;
          if (success) {
            setPhase("standUp");
            addLog({ text: `${playerFighter.name} gets back up!`, type: "player" });
          } else {
            addLog({ text: "Kept down by opponent!", type: "system" });
          }
        } else if (move.id === "advance") {
          const damage = Math.round(3 + playerFighter.wrestling * 0.5);
          setCpuHP(Math.max(0, cpuHP - damage));
          addLog({
            text: `${playerFighter.name} advances position (+${damage})`,
            type: "player",
          });
        }
      } else if (move.type === "submission") {
        if (move.id === "sub_attempt" || move.id === "tighten") {
          setPhase("submission");
          if (checkSubmission(playerFighter, cpuFighter)) {
            setWinner("player");
            setPhase("fightEnd");
            addLog({
              text: `SUBMISSION! ${playerFighter.name} wins!`,
              type: "submission",
            });
            showToast({
              type: "submission",
              title: "SUBMISSION!",
              description: `${playerFighter.name} forces the tap!`,
            });
            return;
          } else {
            addLog({ text: "Opponent defends the submission!", type: "system" });
            // Defender might escape
            if (Math.random() < 0.4) {
              setPhase("grapple");
              addLog({ text: "Back to grappling!", type: "system" });
            }
          }
        } else if (move.id === "escape_sub") {
          setPhase("grapple");
          addLog({ text: `${playerFighter.name} escapes!`, type: "player" });
        }
      } else if (move.type === "escape") {
        if (move.id === "standup") {
          setPhase("standUp");
          addLog({ text: `${playerFighter.name} gets up!`, type: "player" });
        } else {
          setPhase("grapple");
          addLog({ text: `${playerFighter.name} escapes!`, type: "player" });
        }
      }

      // CPU turn (after short delay)
      setIsPlayerTurn(false);
      setTimeout(() => {
        cpuTurn();
      }, 800);
    },
    [
      cpuFighter,
      phase,
      playerStamina,
      cpuHP,
      cpuMaxHP,
      playerFighter,
      setPlayerStamina,
      setCpuHP,
      addLog,
      setPhase,
      setWinner,
      setIsPlayerTurn,
      calcDamage,
      checkKO,
      checkSubmission,
    ]
  );

  // CPU turn
  const cpuTurn = useCallback(() => {
    if (!cpuFighter || phase === "fightEnd") return;

    const currentPhase = useGameStore.getState().phase;
    const currentCpuStamina = useGameStore.getState().cpuStamina;
    const currentPlayerHP = useGameStore.getState().playerHP;

    const availableMoves = (MOVES[currentPhase] ?? []).filter(
      (m) => m.staminaCost <= currentCpuStamina
    );
    if (availableMoves.length === 0) {
      addLog({ text: "CPU is exhausted!", type: "system" });
      setIsPlayerTurn(true);
      return;
    }

    const move =
      availableMoves[Math.floor(Math.random() * availableMoves.length)]!;
    setCpuStamina(Math.max(0, currentCpuStamina - move.staminaCost));

    if (move.type === "strike") {
      const damage = calcDamage(move, cpuFighter, playerFighter);
      const newHP = Math.max(0, currentPlayerHP - damage);
      setPlayerHP(newHP);
      addLog({
        text: `CPU lands ${move.name} for ${damage} damage!`,
        type: "cpu",
      });

      if (checkKO(damage, currentPlayerHP, playerMaxHP)) {
        setWinner("cpu");
        useGameStore.getState().setPhase("fightEnd");
        addLog({ text: "KO! CPU wins!", type: "ko" });
        return;
      }
    } else if (move.type === "grapple") {
      if (move.id === "takedown" || move.id === "clinch") {
        const success =
          Math.random() <
          0.4 + (cpuFighter.wrestling - playerFighter.wrestling) * 0.08;
        if (success) {
          useGameStore.getState().setPhase("grapple");
          addLog({ text: `CPU gets the ${move.name}!`, type: "cpu" });
        } else {
          addLog({ text: `You defend the ${move.name}!`, type: "system" });
        }
      } else if (move.id === "standup") {
        useGameStore.getState().setPhase("standUp");
        addLog({ text: "CPU gets back up!", type: "cpu" });
      } else if (move.id === "advance") {
        const damage = Math.round(3 + cpuFighter.wrestling * 0.5);
        setPlayerHP(Math.max(0, currentPlayerHP - damage));
        addLog({ text: `CPU advances position (+${damage})`, type: "cpu" });
      }
    } else if (move.type === "submission") {
      if (move.id === "sub_attempt" || move.id === "tighten") {
        useGameStore.getState().setPhase("submission");
        if (checkSubmission(cpuFighter, playerFighter)) {
          setWinner("cpu");
          useGameStore.getState().setPhase("fightEnd");
          addLog({ text: "SUBMISSION! CPU wins!", type: "submission" });
          return;
        }
        addLog({ text: "You defend the submission!", type: "system" });
        if (Math.random() < 0.4) {
          useGameStore.getState().setPhase("grapple");
        }
      } else {
        useGameStore.getState().setPhase("grapple");
        addLog({ text: "CPU escapes!", type: "cpu" });
      }
    } else if (move.type === "escape") {
      if (move.id === "standup") {
        useGameStore.getState().setPhase("standUp");
        addLog({ text: "CPU gets up!", type: "cpu" });
      } else {
        useGameStore.getState().setPhase("grapple");
        addLog({ text: "CPU escapes!", type: "cpu" });
      }
    }

    // Stamina recovery
    const staminaRecovery = 3 + playerFighter.cardio * 0.5;
    setPlayerStamina(
      Math.min(100, useGameStore.getState().playerStamina + staminaRecovery)
    );
    setCpuStamina(
      Math.min(100, useGameStore.getState().cpuStamina + (cpuFighter?.cardio ?? 5) * 0.5 + 3)
    );

    setIsPlayerTurn(true);
  }, [
    cpuFighter,
    phase,
    playerFighter,
    playerMaxHP,
    addLog,
    setCpuStamina,
    setPlayerHP,
    setPlayerStamina,
    setIsPlayerTurn,
    setWinner,
    calcDamage,
    checkKO,
    checkSubmission,
  ]);

  const availableMoves = MOVES[phase] ?? [];
  const logTypeColors: Record<string, string> = {
    player: "text-brand-blue-light",
    cpu: "text-red-400",
    system: "text-arena-muted",
    ko: "text-accent-amber font-bold",
    submission: "text-purple-400 font-bold",
  };

  return (
    <div className="space-y-4">
      {/* Round / Phase Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Badge variant="amber">Round {round}</Badge>
          <Badge
            variant={
              phase === "standUp"
                ? "blue"
                : phase === "grapple"
                ? "default"
                : phase === "submission"
                ? "red"
                : "ended"
            }
          >
            {phase === "standUp"
              ? "STAND UP"
              : phase === "grapple"
              ? "GROUND"
              : phase === "submission"
              ? "SUBMISSION"
              : phase === "roundEnd"
              ? "ROUND END"
              : "FIGHT OVER"}
          </Badge>
        </div>
        <Badge variant={isPlayerTurn ? "green" : "red"}>
          {phase === "fightEnd"
            ? winner === "player"
              ? "YOU WIN!"
              : "YOU LOSE"
            : isPlayerTurn
            ? "Your Turn"
            : "CPU Turn"}
        </Badge>
      </div>

      {/* Fighter Panels */}
      <div className="grid grid-cols-2 gap-4">
        {/* Player */}
        <motion.div
          animate={
            !isPlayerTurn && phase !== "fightEnd"
              ? { x: [0, -3, 3, -2, 0] }
              : {}
          }
          transition={{ duration: 0.3 }}
        >
          <Card
            className={`border-2 ${
              isPlayerTurn && phase !== "fightEnd"
                ? "border-accent-blue shadow-glow"
                : "border-arena-border"
            }`}
          >
            <p className="font-heading font-bold text-white text-lg truncate">
              {playerFighter.name}
            </p>
            <p className="text-xs text-arena-muted mb-3">{playerFighter.style}</p>
            <HPBar
              current={playerHP}
              max={playerMaxHP}
              label="HP"
              color="bg-green-500"
            />
            <div className="mt-2">
              <HPBar
                current={playerStamina}
                max={100}
                label="Stamina"
                color="bg-accent-blue"
              />
            </div>
          </Card>
        </motion.div>

        {/* CPU */}
        <motion.div
          animate={
            isPlayerTurn && phase !== "fightEnd"
              ? {}
              : phase !== "fightEnd"
              ? { x: [0, 3, -3, 2, 0] }
              : {}
          }
          transition={{ duration: 0.3 }}
        >
          <Card
            className={`border-2 ${
              !isPlayerTurn && phase !== "fightEnd"
                ? "border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]"
                : "border-arena-border"
            }`}
          >
            <p className="font-heading font-bold text-white text-lg truncate">
              {cpuFighter?.name ?? "CPU"}
            </p>
            <p className="text-xs text-arena-muted mb-3">
              {cpuFighter?.style ?? "Unknown"}
            </p>
            <HPBar
              current={cpuHP}
              max={cpuMaxHP}
              label="HP"
              color="bg-red-500"
            />
            <div className="mt-2">
              <HPBar
                current={cpuStamina}
                max={100}
                label="Stamina"
                color="bg-orange-500"
              />
            </div>
          </Card>
        </motion.div>
      </div>

      {/* VS Divider */}
      <div className="text-center">
        <span className="font-heading text-2xl font-black text-accent-amber">
          VS
        </span>
      </div>

      {/* Move Panel */}
      {phase !== "fightEnd" && phase !== "roundEnd" && (
        <Card className="space-y-3">
          <h3 className="font-heading font-bold text-white text-sm">
            CHOOSE YOUR MOVE
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {availableMoves.map((move) => {
              const canAfford = playerStamina >= move.staminaCost;
              return (
                <Button
                  key={move.id}
                  variant={
                    move.type === "strike"
                      ? "danger"
                      : move.type === "submission"
                      ? "primary"
                      : "secondary"
                  }
                  size="sm"
                  disabled={!isPlayerTurn || !canAfford}
                  onClick={() => executeMove(move)}
                  className="flex flex-col items-center py-3"
                >
                  <span className="font-bold text-xs">{move.name}</span>
                  <span className="text-[10px] opacity-70 font-mono mt-0.5">
                    {move.baseDamage > 0 && `${move.baseDamage} dmg `}
                    -{move.staminaCost} sta
                  </span>
                </Button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Fight Over */}
      <AnimatePresence>
        {phase === "fightEnd" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8"
          >
            <h2
              className={`font-heading text-4xl font-black ${
                winner === "player" ? "text-accent-amber" : "text-red-400"
              }`}
            >
              {winner === "player" ? "VICTORY!" : "DEFEAT"}
            </h2>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Battle Log */}
      <Card className="max-h-48 overflow-y-auto p-3">
        <h4 className="text-xs font-bold text-arena-muted uppercase tracking-wider mb-2">
          Battle Log
        </h4>
        <div className="space-y-1">
          {battleLog
            .slice()
            .reverse()
            .map((entry, i) => (
              <p
                key={i}
                className={`text-xs ${logTypeColors[entry.type] ?? "text-arena-muted"}`}
              >
                {entry.text}
              </p>
            ))}
          {battleLog.length === 0 && (
            <p className="text-xs text-arena-muted">Fight starting...</p>
          )}
        </div>
      </Card>
    </div>
  );
}
