import { Volume1, Volume2, VolumeX } from "lucide-react";

interface VolumeControlProps {
  volume: number;
  mute: boolean;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
}

export function VolumeControl({
  volume,
  mute,
  onVolumeChange,
  onToggleMute,
}: VolumeControlProps) {
  const effectiveVolume = mute ? 0 : Math.min(100, Math.max(0, volume));

  const VolumeIcon =
    mute || volume <= 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

  return (
    <div className="flex items-center gap-2 group/vol">
      <button
        type="button"
        onClick={onToggleMute}
        title={mute ? "Unmute (M)" : "Mute (M)"}
        aria-label={mute ? "Unmute" : "Mute"}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
      >
        <VolumeIcon className="w-4 h-4" />
      </button>

      <div className="relative w-20 flex items-center">
        <div className="w-full h-1 rounded-full bg-white/18 overflow-hidden pointer-events-none">
          <div
            style={{ width: `${effectiveVolume}%` }}
            className="h-full bg-zinc-100 group-hover/vol:bg-sky-400 transition-colors rounded-full"
          />
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(effectiveVolume)}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          aria-label="Volume"
          title={`Volume: ${Math.round(volume)}%`}
          className="absolute inset-0 w-full h-5 opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
}
