import { AudioLines, Check, RefreshCw, Subtitles } from "lucide-react";
import type { ActiveMenu, TrackInfo } from "../types/player";
import { formatTrackLabel } from "../utils/format";

interface TrackMenuProps {
  tracks: TrackInfo[];
  activeMenu: ActiveMenu;
  onToggleMenu: (menu: "audio" | "sub") => void;
  onSelectAudio: (id: number) => void;
  onSelectSub: (id: number) => void;
  onCycleAudio: () => void;
  onCycleSub: () => void;
}

export function TrackMenu({
  tracks,
  activeMenu,
  onToggleMenu,
  onSelectAudio,
  onSelectSub,
  onCycleAudio,
  onCycleSub,
}: TrackMenuProps) {
  const audioTracks = tracks.filter((t) => t.trackType === "audio");
  const subTracks = tracks.filter((t) => t.trackType === "sub");
  const hasSelectedSub = subTracks.some((t) => t.selected);

  return (
    <div className="flex items-center gap-1 relative">
      {/* Audio tracks */}
      <div className="relative">
        <button
          type="button"
          onClick={() => onToggleMenu("audio")}
          title="Audio tracks"
          aria-label="Audio tracks"
          className={[
            "w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
            activeMenu === "audio"
              ? "text-sky-400 bg-white/10"
              : "text-zinc-300 hover:text-white hover:bg-white/10",
          ].join(" ")}
        >
          <AudioLines className="w-4 h-4" />
        </button>

        {activeMenu === "audio" && (
          <div className="absolute bottom-11 right-0 w-64 max-h-60 overflow-y-auto lumen-scroll p-1.5 rounded-xl bg-zinc-950/92 backdrop-blur-2xl border border-white/12 shadow-2xl z-40">
            <div className="px-2 py-1 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Audio Track
              </span>
              {audioTracks.length > 1 && (
                <button
                  type="button"
                  onClick={onCycleAudio}
                  title="Cycle audio track"
                  className="text-[11px] text-zinc-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Cycle</span>
                </button>
              )}
            </div>

            {audioTracks.length === 0 ? (
              <div className="px-2.5 py-2 text-xs text-zinc-500">
                No audio tracks
              </div>
            ) : (
              audioTracks.map((track, idx) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onSelectAudio(track.id)}
                  className={[
                    "w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer",
                    track.selected
                      ? "bg-sky-400/15 text-sky-300 font-medium"
                      : "text-zinc-300 hover:bg-white/10 hover:text-white",
                  ].join(" ")}
                >
                  <span className="truncate">{formatTrackLabel(track, idx)}</span>
                  {track.selected && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Subtitle tracks */}
      <div className="relative">
        <button
          type="button"
          onClick={() => onToggleMenu("sub")}
          title="Subtitles"
          aria-label="Subtitles"
          className={[
            "w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
            activeMenu === "sub" || hasSelectedSub
              ? "text-sky-400 bg-white/10"
              : "text-zinc-300 hover:text-white hover:bg-white/10",
          ].join(" ")}
        >
          <Subtitles className="w-4 h-4" />
        </button>

        {activeMenu === "sub" && (
          <div className="absolute bottom-11 right-0 w-64 max-h-60 overflow-y-auto lumen-scroll p-1.5 rounded-xl bg-zinc-950/92 backdrop-blur-2xl border border-white/12 shadow-2xl z-40">
            <div className="px-2 py-1 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Subtitles
              </span>
              {subTracks.length > 0 && (
                <button
                  type="button"
                  onClick={onCycleSub}
                  title="Cycle subtitle track"
                  className="text-[11px] text-zinc-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Cycle</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectSub(0)}
              className={[
                "w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer",
                !hasSelectedSub
                  ? "bg-sky-400/15 text-sky-300 font-medium"
                  : "text-zinc-300 hover:bg-white/10 hover:text-white",
              ].join(" ")}
            >
              <span>Off</span>
              {!hasSelectedSub && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
            </button>

            {subTracks.map((track, idx) => (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectSub(track.id)}
                className={[
                  "w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer",
                  track.selected
                    ? "bg-sky-400/15 text-sky-300 font-medium"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white",
                ].join(" ")}
              >
                <span className="truncate">{formatTrackLabel(track, idx)}</span>
                {track.selected && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
