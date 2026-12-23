import { Check } from "lucide-react";
import { PLAYBACK_SPEEDS } from "../types/player";

interface SpeedMenuProps {
  speed: number;
  isOpen: boolean;
  onToggle: () => void;
  onSelectSpeed: (speed: number) => void;
}

export function SpeedMenu({
  speed,
  isOpen,
  onToggle,
  onSelectSpeed,
}: SpeedMenuProps) {
  const formatted = Number.isInteger(speed) ? `${speed}x` : `${speed}x`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        title="Playback speed"
        className={[
          "h-8 px-2.5 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer",
          isOpen || Math.abs(speed - 1.0) > 0.01
            ? "text-sky-400 bg-white/10"
            : "text-zinc-300 hover:text-white hover:bg-white/10",
        ].join(" ")}
      >
        {formatted}
      </button>

      {isOpen && (
        <div className="absolute bottom-11 right-0 w-32 p-1.5 rounded-xl bg-zinc-950/92 backdrop-blur-2xl border border-white/12 shadow-2xl z-40">
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Speed
          </div>
          {PLAYBACK_SPEEDS.map((preset) => {
            const active = Math.abs(speed - preset) < 0.01;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onSelectSpeed(preset)}
                className={[
                  "w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer tabular-nums",
                  active
                    ? "bg-sky-400/15 text-sky-300 font-medium"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white",
                ].join(" ")}
              >
                <span>{preset}x</span>
                {active && <Check className="w-3.5 h-3.5 text-sky-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
