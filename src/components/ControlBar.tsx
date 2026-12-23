import { Maximize2, Minimize2, Pause, Play } from "lucide-react";
import type { ActiveMenu, TrackInfo } from "../types/player";
import { formatTime } from "../utils/format";
import { SeekBar } from "./SeekBar";
import { SpeedMenu } from "./SpeedMenu";
import { TrackMenu } from "./TrackMenu";
import { VolumeControl } from "./VolumeControl";

interface ControlBarProps {
  hasMedia: boolean;
  paused: boolean;
  timePos: number;
  duration: number;
  volume: number;
  mute: boolean;
  speed: number;
  tracks: TrackInfo[];
  isFullscreen: boolean;
  visible: boolean;
  activeMenu: ActiveMenu;
  onSetActiveMenu: (menu: ActiveMenu) => void;
  onHoverChange: (hovering: boolean) => void;
  onScrubbingChange: (scrubbing: boolean) => void;
  onTogglePause: () => void;
  onScrub: (seconds: number) => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onSelectSpeed: (speed: number) => void;
  onSelectAudio: (id: number) => void;
  onSelectSub: (id: number) => void;
  onCycleAudio: () => void;
  onCycleSub: () => void;
  onToggleFullscreen: () => void;
}

export function ControlBar({
  hasMedia,
  paused,
  timePos,
  duration,
  volume,
  mute,
  speed,
  tracks,
  isFullscreen,
  visible,
  activeMenu,
  onSetActiveMenu,
  onHoverChange,
  onScrubbingChange,
  onTogglePause,
  onScrub,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onSelectSpeed,
  onSelectAudio,
  onSelectSub,
  onCycleAudio,
  onCycleSub,
  onToggleFullscreen,
}: ControlBarProps) {
  if (!hasMedia) {
    return null;
  }

  return (
    <div
      onPointerEnter={() => onHoverChange(true)}
      onPointerLeave={() => onHoverChange(false)}
      className={[
        "fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[min(92%,780px)] transition-all duration-300 ease-out",
        visible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-4 pointer-events-none",
      ].join(" ")}
    >
      <div className="rounded-2xl bg-zinc-950/72 backdrop-blur-2xl border border-white/10 shadow-[0_14px_45px_rgba(0,0,0,0.6)] px-4 pt-2 pb-3">
        <SeekBar
          currentTime={timePos}
          duration={duration}
          disabled={!hasMedia}
          onScrub={onScrub}
          onSeek={onSeek}
          onScrubbingChange={onScrubbingChange}
        />

        <div className="mt-1 flex items-center justify-between gap-3">
          {/* Left: Play/Pause + Time */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onTogglePause}
              title={paused ? "Play (Space)" : "Pause (Space)"}
              aria-label={paused ? "Play" : "Pause"}
              className="w-9 h-9 rounded-xl bg-white/12 hover:bg-white/20 text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              {paused ? (
                <Play className="w-4 h-4 fill-white translate-x-[1px]" />
              ) : (
                <Pause className="w-4 h-4 fill-white" />
              )}
            </button>

            <div className="text-xs font-medium tabular-nums tracking-tight text-zinc-200">
              <span>{formatTime(timePos)}</span>
              <span className="text-zinc-500 mx-1.5">/</span>
              <span className="text-zinc-400">{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right: Volume + Speed + Tracks + Fullscreen */}
          <div className="flex items-center gap-1.5">
            <VolumeControl
              volume={volume}
              mute={mute}
              onVolumeChange={onVolumeChange}
              onToggleMute={onToggleMute}
            />

            <div className="w-px h-4 bg-white/10 mx-1" />

            <SpeedMenu
              speed={speed}
              isOpen={activeMenu === "speed"}
              onToggle={() =>
                onSetActiveMenu(activeMenu === "speed" ? null : "speed")
              }
              onSelectSpeed={(s) => {
                onSelectSpeed(s);
                onSetActiveMenu(null);
              }}
            />

            <TrackMenu
              tracks={tracks}
              activeMenu={activeMenu}
              onToggleMenu={(m) => onSetActiveMenu(activeMenu === m ? null : m)}
              onSelectAudio={(id) => {
                onSelectAudio(id);
                onSetActiveMenu(null);
              }}
              onSelectSub={(id) => {
                onSelectSub(id);
                onSetActiveMenu(null);
              }}
              onCycleAudio={onCycleAudio}
              onCycleSub={onCycleSub}
            />

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
