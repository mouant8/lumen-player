import { useEffect } from "react";

interface ShortcutHandlers {
  onTogglePause: () => void;
  onSeekBack: () => void;
  onSeekForward: () => void;
  onVolumeUp: () => void;
  onVolumeDown: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onEscape: () => void;
  onOpenFile: () => void;
  onWakeControls: () => void;
}

export function useShortcuts({
  onTogglePause,
  onSeekBack,
  onSeekForward,
  onVolumeUp,
  onVolumeDown,
  onToggleMute,
  onToggleFullscreen,
  onEscape,
  onOpenFile,
  onWakeControls,
}: ShortcutHandlers) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        if (e.key !== "Escape") return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        onOpenFile();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      switch (e.key) {
        case " ":
        case "Spacebar":
          e.preventDefault();
          onWakeControls();
          onTogglePause();
          break;
        case "ArrowLeft":
          e.preventDefault();
          onWakeControls();
          onSeekBack();
          break;
        case "ArrowRight":
          e.preventDefault();
          onWakeControls();
          onSeekForward();
          break;
        case "ArrowUp":
          e.preventDefault();
          onWakeControls();
          onVolumeUp();
          break;
        case "ArrowDown":
          e.preventDefault();
          onWakeControls();
          onVolumeDown();
          break;
        case "f":
        case "F":
          e.preventDefault();
          onWakeControls();
          onToggleFullscreen();
          break;
        case "m":
        case "M":
          e.preventDefault();
          onWakeControls();
          onToggleMute();
          break;
        case "Escape":
          e.preventDefault();
          onEscape();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    onTogglePause,
    onSeekBack,
    onSeekForward,
    onVolumeUp,
    onVolumeDown,
    onToggleMute,
    onToggleFullscreen,
    onEscape,
    onOpenFile,
    onWakeControls,
  ]);
}
