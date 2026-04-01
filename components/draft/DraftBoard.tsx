"use client";

import { Card } from "@/components/ui/Card";
import type { DraftPick, Fighter, User } from "@/types";

interface DraftBoardPick extends DraftPick {
  fighter: Fighter;
  user: Pick<User, "id" | "username">;
}

interface DraftBoardProps {
  picks: DraftBoardPick[];
  members: Array<{ user_id: string; username: string; draft_order: number }>;
  currentPick: number;
  currentUserId?: string;
}

export function DraftBoard({
  picks,
  members,
  currentPick,
  currentUserId,
}: DraftBoardProps) {
  const sortedMembers = [...members].sort(
    (a, b) => a.draft_order - b.draft_order
  );

  // Calculate total rounds from picks or default
  const maxRound = picks.length > 0
    ? Math.max(...picks.map((p) => p.round_number))
    : 3;
  const rounds = Array.from({ length: Math.max(maxRound, 3) }, (_, i) => i + 1);

  // Get pick for a specific user and round
  function getPickForSlot(userId: string, round: number): DraftBoardPick | undefined {
    return picks.find(
      (p) => p.user.id === userId && p.round_number === round
    );
  }

  // Determine if a slot is the current pick
  function isCurrentSlot(userId: string, round: number): boolean {
    // In snake draft, even rounds reverse order
    const memberIndex = sortedMembers.findIndex((m) => m.user_id === userId);
    const isReversed = round % 2 === 0;
    const orderInRound = isReversed
      ? sortedMembers.length - 1 - memberIndex
      : memberIndex;
    const pickNum = (round - 1) * sortedMembers.length + orderInRound + 1;
    return pickNum === currentPick;
  }

  return (
    <div className="space-y-3">
      <h3 className="font-heading font-bold text-white text-sm">
        DRAFT BOARD
      </h3>
      <Card className="p-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className="text-left text-arena-muted font-medium py-1 px-2 sticky left-0 bg-arena-surface">
                Player
              </th>
              {rounds.map((r) => (
                <th
                  key={r}
                  className="text-center text-arena-muted font-medium py-1 px-2"
                >
                  R{r}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedMembers.map((member) => (
              <tr key={member.user_id} className="border-t border-arena-border">
                <td
                  className={`py-2 px-2 font-bold sticky left-0 bg-arena-surface whitespace-nowrap ${
                    member.user_id === currentUserId
                      ? "text-accent-blue"
                      : "text-white"
                  }`}
                >
                  {member.username}
                </td>
                {rounds.map((round) => {
                  const pick = getPickForSlot(member.user_id, round);
                  const isCurrent = isCurrentSlot(member.user_id, round);

                  return (
                    <td key={round} className="py-2 px-2 text-center">
                      {pick ? (
                        <div
                          className={`rounded-md px-1.5 py-1 ${
                            pick.user.id === currentUserId
                              ? "bg-accent-blue/20 text-brand-blue-light"
                              : "bg-arena-bg text-white"
                          }`}
                        >
                          <p className="font-bold truncate max-w-[80px]">
                            {pick.fighter.name.split(" ").pop()}
                          </p>
                        </div>
                      ) : isCurrent ? (
                        <div className="rounded-md px-1.5 py-1 bg-accent-amber/20 border border-accent-amber/40 animate-pulse">
                          <span className="text-accent-amber font-bold">
                            NOW
                          </span>
                        </div>
                      ) : (
                        <div className="rounded-md px-1.5 py-1 bg-arena-bg/50 text-arena-muted">
                          &mdash;
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
