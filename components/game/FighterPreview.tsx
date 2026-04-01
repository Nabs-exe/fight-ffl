"use client";

import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

interface FighterPreviewProps {
  name: string;
  nickname?: string;
  weightClass: string;
  style: string;
  stats: {
    striking: number;
    wrestling: number;
    bjj: number;
    cardio: number;
    chin: number;
  };
}

const STAT_COLORS: Record<string, string> = {
  striking: "#EF4444",
  wrestling: "#3B82F6",
  bjj: "#8B5CF6",
  cardio: "#22C55E",
  chin: "#F59E0B",
};

const STAT_LABELS: Record<string, string> = {
  striking: "Striking",
  wrestling: "Wrestling",
  bjj: "BJJ",
  cardio: "Cardio",
  chin: "Chin",
};

export function FighterPreview({
  name,
  nickname,
  weightClass,
  style,
  stats,
}: FighterPreviewProps) {
  const total = Object.values(stats).reduce((s, v) => s + v, 0);
  const maxStat = Math.max(...Object.values(stats), 1);

  // Radar chart points
  const statKeys = Object.keys(stats) as (keyof typeof stats)[];
  const centerX = 100;
  const centerY = 100;
  const radius = 70;

  function getPoint(index: number, value: number): { x: number; y: number } {
    const angle = (Math.PI * 2 * index) / statKeys.length - Math.PI / 2;
    const r = (value / 10) * radius;
    return {
      x: centerX + r * Math.cos(angle),
      y: centerY + r * Math.sin(angle),
    };
  }

  const polygonPoints = statKeys
    .map((key, i) => {
      const p = getPoint(i, stats[key]);
      return `${p.x},${p.y}`;
    })
    .join(" ");

  const gridPolygons = [2, 4, 6, 8, 10].map((level) =>
    statKeys
      .map((_, i) => {
        const p = getPoint(i, level);
        return `${p.x},${p.y}`;
      })
      .join(" ")
  );

  return (
    <Card className="sticky top-20 space-y-4">
      <div className="text-center">
        {/* Fighter Icon Placeholder */}
        <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-accent-blue/30 to-accent-amber/30 border-2 border-arena-border flex items-center justify-center mb-3">
          <span className="font-heading text-3xl font-black text-white">
            {name.charAt(0).toUpperCase()}
          </span>
        </div>

        <h3 className="font-heading text-xl font-black text-white">
          {name}
        </h3>
        {nickname && (
          <p className="text-sm text-arena-muted italic">
            &quot;{nickname}&quot;
          </p>
        )}
        <div className="flex items-center gap-2 justify-center mt-2">
          <Badge variant="blue">{weightClass}</Badge>
          <Badge variant="default">{style}</Badge>
        </div>
      </div>

      {/* Radar Chart */}
      <div className="flex justify-center">
        <svg width="200" height="200" viewBox="0 0 200 200">
          {/* Grid */}
          {gridPolygons.map((points, i) => (
            <polygon
              key={i}
              points={points}
              fill="none"
              stroke="#334155"
              strokeWidth="0.5"
              opacity={0.5}
            />
          ))}

          {/* Axis lines */}
          {statKeys.map((_, i) => {
            const p = getPoint(i, 10);
            return (
              <line
                key={i}
                x1={centerX}
                y1={centerY}
                x2={p.x}
                y2={p.y}
                stroke="#334155"
                strokeWidth="0.5"
                opacity={0.5}
              />
            );
          })}

          {/* Stat polygon */}
          <polygon
            points={polygonPoints}
            fill="rgba(26, 86, 219, 0.2)"
            stroke="#1A56DB"
            strokeWidth="2"
          />

          {/* Stat dots */}
          {statKeys.map((key, i) => {
            const p = getPoint(i, stats[key]);
            return (
              <circle
                key={key}
                cx={p.x}
                cy={p.y}
                r="4"
                fill={STAT_COLORS[key]}
                stroke="#0F172A"
                strokeWidth="1.5"
              />
            );
          })}

          {/* Labels */}
          {statKeys.map((key, i) => {
            const p = getPoint(i, 12);
            return (
              <text
                key={key}
                x={p.x}
                y={p.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#94A3B8"
                fontSize="9"
                fontFamily="monospace"
              >
                {STAT_LABELS[key]}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Stat List */}
      <div className="space-y-2">
        {statKeys.map((key) => (
          <div key={key} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: STAT_COLORS[key] }}
              />
              <span className="text-sm text-arena-text">
                {STAT_LABELS[key]}
              </span>
            </div>
            <span className="font-mono text-sm font-bold text-white">
              {stats[key]}
            </span>
          </div>
        ))}
        <div className="border-t border-arena-border pt-2 flex items-center justify-between">
          <span className="text-sm font-medium text-arena-text">Total</span>
          <span className="font-mono text-sm font-bold text-accent-amber">
            {total}/30
          </span>
        </div>
      </div>
    </Card>
  );
}
