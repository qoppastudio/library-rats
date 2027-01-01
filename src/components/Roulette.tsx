import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";

export interface RouletteEntry {
  id: string;
  title: string;
}

const SIZE = 300;
const C = SIZE / 2;
const R = C - 6;
const FILLS = [
  { slice: "fill-primary", text: "fill-primary-foreground" },
  { slice: "fill-highlight", text: "fill-highlight-foreground" },
  { slice: "fill-secondary", text: "fill-secondary-foreground" },
  { slice: "fill-primary-glow", text: "fill-primary-foreground" },
] as const;

// Angles are measured clockwise from the top, where the pointer sits.
function point(angle: number, radius: number): [number, number] {
  const rad = (angle * Math.PI) / 180;
  return [C + radius * Math.sin(rad), C - radius * Math.cos(rad)];
}

function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * Wheel with one slice per nominated book. `onSpin` asks the server to draw and resolves with
 * the winning entry id; the wheel then turns until that slice stops under the pointer.
 */
export function Roulette({
  entries,
  onSpin,
  onSettled,
}: {
  entries: RouletteEntry[];
  onSpin: () => Promise<string>;
  onSettled: (winner: RouletteEntry) => void;
}) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const winner = useRef<RouletteEntry | null>(null);
  const step = 360 / Math.max(entries.length, 1);

  async function spin() {
    if (spinning || entries.length === 0) return;
    setSpinning(true);
    let winnerId: string;
    try {
      winnerId = await onSpin();
    } catch {
      setSpinning(false);
      return;
    }
    const index = Math.max(
      entries.findIndex((e) => e.id === winnerId),
      0,
    );
    const entry = entries[index];
    if (!entry) return;
    winner.current = entry;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setRotation(360 - (index + 0.5) * step);
      onSettled(entry);
      return;
    }
    const turns = 360 * 6;
    setRotation((prev) => prev - (prev % 360) + turns + (360 - (index + 0.5) * step));
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <div
          className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1"
          aria-hidden="true"
        >
          <div className="size-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-foreground" />
        </div>
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="size-64 drop-shadow-md sm:size-72"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? "transform 4.5s cubic-bezier(0.12, 0.8, 0.16, 1)" : "none",
          }}
          onTransitionEnd={() => {
            if (winner.current) onSettled(winner.current);
          }}
          role="img"
          aria-label="Roleta com os livros indicados"
        >
          {entries.length <= 1 ? (
            <circle cx={C} cy={C} r={R} className="fill-primary" />
          ) : (
            entries.map((entry, i) => {
              const [x0, y0] = point(i * step, R);
              const [x1, y1] = point((i + 1) * step, R);
              const fill = FILLS[i % FILLS.length] ?? FILLS[0];
              return (
                <path
                  key={entry.id}
                  d={`M ${C} ${C} L ${x0} ${y0} A ${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${x1} ${y1} Z`}
                  className={`${fill.slice} stroke-background`}
                  strokeWidth={2}
                />
              );
            })
          )}
          {entries.map((entry, i) => {
            const fill = entries.length <= 1 ? FILLS[0] : (FILLS[i % FILLS.length] ?? FILLS[0]);
            return (
              <text
                key={entry.id}
                x={C + R * 0.56}
                y={C}
                textAnchor="middle"
                dominantBaseline="central"
                transform={`rotate(${(i + 0.5) * step - 90} ${C} ${C})`}
                className={`${fill.text} text-[11px] font-semibold`}
              >
                {shorten(entry.title, entries.length > 8 ? 12 : 16)}
              </text>
            );
          })}
          <circle
            cx={C}
            cy={C}
            r={16}
            className="fill-background stroke-foreground"
            strokeWidth={3}
          />
        </svg>
      </div>
      <Button size="lg" onClick={spin} disabled={spinning || entries.length === 0}>
        {spinning ? "Girando…" : "Girar a roleta"}
      </Button>
    </div>
  );
}
