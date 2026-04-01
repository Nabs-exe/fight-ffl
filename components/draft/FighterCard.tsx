"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Fighter } from "@/types";

interface FighterCardProps {
  fighter: Fighter;
  onPick: (fighterId: string) => void;
  disabled: boolean;
  isMyTurn: boolean;
}

export function FighterCard({
  fighter,
  onPick,
  disabled,
  isMyTurn,
}: FighterCardProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`bg-arena-surface border rounded-xl p-4 transition-all ${
        isMyTurn && !disabled
          ? "border-accent-blue/50 hover:border-accent-blue hover:shadow-glow-sm cursor-pointer"
          : "border-arena-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-white text-sm truncate">
            {fighter.name}
          </p>
          {fighter.nickname && (
            <p className="text-[11px] text-arena-muted italic truncate">
              &quot;{fighter.nickname}&quot;
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <Badge variant="blue">{fighter.weight_class}</Badge>
            {fighter.ufc_ranking && (
              <Badge variant="amber">#{fighter.ufc_ranking}</Badge>
            )}
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          disabled={disabled}
          onClick={() => onPick(fighter.id)}
          className="shrink-0"
        >
          Draft
        </Button>
      </div>
    </motion.div>
  );
}
