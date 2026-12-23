import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ArrowUpCircle,
  Coffee,
  Copy,
  FolderOpen,
  Minus,
  RefreshCw,
  Square,
  X,
} from "lucide-react";
import { KOFI_URL, openExternalUrl, type UpdateStatus } from "../hooks/useAppUpdater";
import { LumenLogo } from "./LumenLogo";

interface TitleBarProps {
  filename: string | null;
  hasMedia: boolean;
  visible: boolean;
  isFullscreen: boolean;
  updateAvailable: boolean;
  updateStatus: UpdateStatus;
  onOpenFile: () => void;
  onCheckUpdates: () => void;
}

export function TitleBar({
  filename,
  hasMedia,
  visible,
  isFullscreen,
  updateAvailable,
  updateStatus,
  onOpenFile,
  onCheckUpdates,
}: TitleBarProps) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const win = getCurrentWindow();
    let mounted = true;

    const syncMaximized = async () => {
      try {
        const max = await win.isMaximized();
        if (mounted) setIsMaximized(max);
      } catch {
        // Ignore outside Tauri runtime
      }
    };

    void syncMaximized();
    const unlistenPromise = win.onResized(() => {
      void syncMaximized();
    });

    return () => {
      mounted = false;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  if (isFullscreen && !visible) {
    return null;
  }

  const handleMinimize = () => {
    void getCurrentWindow().minimize();
  };

  const handleMaximizeToggle = () => {
    void getCurrentWindow().toggleMaximize();
  };

  const handleClose = () => {
    void getCurrentWindow().close();
  };

  return (
    <header
      data-tauri-drag-region
      className={[
        "fixed top-0 left-0 right-0 z-30 h-10 flex items-center justify-between px-3 transition-all duration-300 ease-out",
        hasMedia
          ? "bg-gradient-to-b from-black/75 via-black/35 to-transparent"
          : "bg-zinc-950/90 border-b border-white/[0.06]",
        visible
          ? "opacity-100 translate-y-0"
          : "opacity-0 -translate-y-2 pointer-events-none",
      ].join(" ")}
    >
      <div
        data-tauri-drag-region
        className="flex items-center gap-2.5 min-w-0 pr-4"
      >
        <LumenLogo className="w-5 h-5 shrink-0 pointer-events-none" />
        <span
          data-tauri-drag-region
          title={filename ?? "Lumen"}
          className="text-xs font-medium tracking-wide text-zinc-200/95 truncate"
        >
          {filename ?? "Lumen"}
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => void openExternalUrl(KOFI_URL)}
          title="Support / Tip mouant8 on Ko-fi"
          className="h-7 px-2.5 rounded-md flex items-center gap-1.5 text-[11px] font-medium text-amber-200/90 hover:text-amber-100 hover:bg-amber-400/15 transition-colors cursor-pointer"
        >
          <Coffee className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tip</span>
        </button>

        <button
          type="button"
          onClick={onCheckUpdates}
          title={updateAvailable ? "Update available — click to install" : "Check for updates"}
          className={[
            "relative h-7 px-2.5 rounded-md flex items-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer",
            updateAvailable
              ? "text-sky-300 bg-sky-500/15 hover:bg-sky-500/25"
              : "text-zinc-300 hover:text-white hover:bg-white/10",
          ].join(" ")}
        >
          {updateStatus === "checking" ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ArrowUpCircle className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">
            {updateAvailable ? "Update" : "Updates"}
          </span>
          {updateAvailable && (
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenFile}
          title="Open file (Ctrl+O)"
          className="h-7 px-2.5 rounded-md flex items-center gap-1.5 text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Open</span>
        </button>

        <div className="w-px h-3.5 bg-white/10 mx-1" />

        <button
          type="button"
          onClick={handleMinimize}
          aria-label="Minimize"
          className="w-8 h-7 rounded-md flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleMaximizeToggle}
          aria-label={isMaximized ? "Restore" : "Maximize"}
          className="w-8 h-7 rounded-md flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          {isMaximized ? (
            <Copy className="w-3 h-3" />
          ) : (
            <Square className="w-3 h-3" />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          className="w-8 h-7 rounded-md flex items-center justify-center text-zinc-300 hover:text-white hover:bg-red-500/85 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
