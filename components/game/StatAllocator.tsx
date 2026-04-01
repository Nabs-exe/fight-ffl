"use client";

interface Stats {
  striking: number;
  wrestling: number;
  bjj: number;
  cardio: number;
  chin: number;
}

interface StatAllocatorProps {
  stats: Stats;
  onStatChange: (key: keyof Stats, value: number) => void;
  maxPerStat: number;
  remaining: number;
}

const STAT_META: Array<{
  key: keyof Stats;
  label: string;
  fullLabel: string;
  color: string;
  bgColor: string;
}> = [
  {
    key: "striking",
    label: "STR",
    fullLabel: "Striking",
    color: "bg-red-500",
    bgColor: "bg-red-500/20",
  },
  {
    key: "wrestling",
    label: "WRS",
    fullLabel: "Wrestling",
    color: "bg-blue-500",
    bgColor: "bg-blue-500/20",
  },
  {
    key: "bjj",
    label: "BJJ",
    fullLabel: "Brazilian Jiu-Jitsu",
    color: "bg-purple-500",
    bgColor: "bg-purple-500/20",
  },
  {
    key: "cardio",
    label: "CRD",
    fullLabel: "Cardio",
    color: "bg-green-500",
    bgColor: "bg-green-500/20",
  },
  {
    key: "chin",
    label: "CHN",
    fullLabel: "Chin",
    color: "bg-accent-amber",
    bgColor: "bg-accent-amber/20",
  },
];

export function StatAllocator({
  stats,
  onStatChange,
  maxPerStat,
  remaining,
}: StatAllocatorProps) {
  return (
    <div className="space-y-4">
      {STAT_META.map((meta) => {
        const value = stats[meta.key];
        const canIncrease = remaining > 0 && value < maxPerStat;
        const canDecrease = value > 0;

        return (
          <div key={meta.key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-arena-muted w-6">
                  {meta.label}
                </span>
                <span className="text-sm text-arena-text">
                  {meta.fullLabel}
                </span>
              </div>
              <span className="font-mono text-sm font-bold text-white">
                {value}/{maxPerStat}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {/* Minus button */}
              <button
                type="button"
                onClick={() => onStatChange(meta.key, value - 1)}
                disabled={!canDecrease}
                className="w-8 h-8 rounded-lg bg-arena-bg border border-arena-border flex items-center justify-center text-white font-bold disabled:opacity-30 hover:border-red-500 transition-colors"
              >
                -
              </button>

              {/* Visual bar */}
              <div className="flex-1 h-5 bg-arena-bg rounded-full overflow-hidden relative">
                <div
                  className={`h-full ${meta.color} rounded-full transition-all duration-200`}
                  style={{ width: `${(value / maxPerStat) * 100}%` }}
                />
                {/* Segmented markers */}
                <div className="absolute inset-0 flex">
                  {Array.from({ length: maxPerStat }, (_, i) => (
                    <div
                      key={i}
                      className="flex-1 border-r border-arena-bg/40 last:border-0"
                    />
                  ))}
                </div>
              </div>

              {/* Plus button */}
              <button
                type="button"
                onClick={() => onStatChange(meta.key, value + 1)}
                disabled={!canIncrease}
                className="w-8 h-8 rounded-lg bg-arena-bg border border-arena-border flex items-center justify-center text-white font-bold disabled:opacity-30 hover:border-green-500 transition-colors"
              >
                +
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
