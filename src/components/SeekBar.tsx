import { useCallback, useRef, useState } from "react";
import { formatTime } from "../utils/format";

interface SeekBarProps {
  currentTime: number;
  duration: number;
  disabled: boolean;
  onScrub: (seconds: number) => void;
  onSeek: (seconds: number) => void;
  onScrubbingChange: (scrubbing: boolean) => void;
}

export function SeekBar({
  currentTime,
  duration,
  disabled,
  onScrub,
  onSeek,
  onScrubbingChange,
}: SeekBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverRatio, setHoverRatio] = useState(0);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);

  const safeDuration = duration > 0 ? duration : 0;

  const computeRatio = useCallback((clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || safeDuration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = computeRatio(e.clientX);
    setIsScrubbing(true);
    setScrubRatio(ratio);
    setHoverRatio(ratio);
    onScrubbingChange(true);
    onScrub(ratio * safeDuration);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ratio = computeRatio(e.clientX);
    setHoverRatio(ratio);
    if (isScrubbing && safeDuration > 0) {
      setScrubRatio(ratio);
      onScrub(ratio * safeDuration);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const ratio = computeRatio(e.clientX);
    setIsScrubbing(false);
    setScrubRatio(null);
    onScrubbingChange(false);
    if (safeDuration > 0) {
      onSeek(ratio * safeDuration);
    }
  };

  const playbackRatio =
    scrubRatio !== null
      ? scrubRatio
      : safeDuration > 0
        ? Math.max(0, Math.min(1, currentTime / safeDuration))
        : 0;

  const activePreviewRatio = scrubRatio !== null ? scrubRatio : hoverRatio;
  const previewTime = activePreviewRatio * safeDuration;
  const clampedTooltipPercent = Math.max(4, Math.min(96, activePreviewRatio * 100));

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Seek timeline"
      aria-valuemin={0}
      aria-valuemax={Math.round(safeDuration)}
      aria-valuenow={Math.round(currentTime)}
      onPointerEnter={() => setIsHovering(true)}
      onPointerLeave={() => {
        setIsHovering(false);
        if (!isScrubbing) {
          onScrubbingChange(false);
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={[
        "relative w-full py-2.5 flex items-center group",
        disabled || safeDuration <= 0 ? "cursor-default opacity-50" : "cursor-pointer",
      ].join(" ")}
    >
      {/* Hover timestamp tooltip */}
      {(isHovering || isScrubbing) && safeDuration > 0 && (
        <div
          style={{ left: `${clampedTooltipPercent}%` }}
          className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-md bg-zinc-900/95 border border-white/15 text-[11px] font-medium tabular-nums text-zinc-100 shadow-lg whitespace-nowrap"
        >
          {formatTime(previewTime)}
        </div>
      )}

      {/* Track rail */}
      <div
        className={[
          "relative w-full rounded-full bg-white/18 overflow-hidden transition-[height] duration-150",
          isHovering || isScrubbing ? "h-[5px]" : "h-[3px]",
        ].join(" ")}
      >
        {/* Ghost hover indicator */}
        {isHovering && safeDuration > 0 && (
          <div
            style={{ width: `${hoverRatio * 100}%` }}
            className="absolute inset-y-0 left-0 bg-white/20 rounded-full"
          />
        )}

        {/* Active progress fill */}
        <div
          style={{ width: `${playbackRatio * 100}%` }}
          className="absolute inset-y-0 left-0 bg-sky-400 rounded-full"
        />
      </div>

      {/* Scrub thumb */}
      {safeDuration > 0 && (
        <div
          style={{ left: `${playbackRatio * 100}%` }}
          className={[
            "pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_rgba(56,189,248,0.65)] transition-all duration-150",
            isHovering || isScrubbing
              ? "w-3.5 h-3.5 opacity-100 scale-100"
              : "w-2.5 h-2.5 opacity-0 scale-75",
          ].join(" ")}
        />
      )}
    </div>
  );
}
