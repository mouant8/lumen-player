import { Coffee, FolderOpen, RefreshCw } from "lucide-react";
import { KOFI_URL, openExternalUrl } from "../hooks/useAppUpdater";
import { LumenLogo } from "./LumenLogo";

interface EmptyStateProps {
  currentVersion: string;
  onOpenFile: () => void;
  onCheckUpdates: () => void;
}

const SHORTCUTS = [
  { keys: "Space", label: "Play / Pause" },
  { keys: "← / →", label: "Seek 5s" },
  { keys: "↑ / ↓", label: "Volume" },
  { keys: "F", label: "Fullscreen" },
  { keys: "Ctrl + O", label: "Open" },
];

export function EmptyState({
  currentVersion,
  onOpenFile,
  onCheckUpdates,
}: EmptyStateProps) {
  return (
    <div className="fixed inset-0 z-10 bg-zinc-950 flex flex-col items-center justify-center px-6">
      <div className="max-w-md w-full flex flex-col items-center text-center">
        <div className="mb-6 rounded-[20px] shadow-[0_0_50px_rgba(56,189,248,0.16)]">
          <LumenLogo className="w-16 h-16" />
        </div>

        <h1 className="text-lg font-medium tracking-tight text-zinc-100">
          Drop a video to play
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Hardware-accelerated playback via libmpv
        </p>

        <button
          type="button"
          onClick={onOpenFile}
          className="mt-6 h-10 px-5 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 active:scale-[0.98] text-sm font-medium inline-flex items-center gap-2 transition-all shadow-lg cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
          <span>Open Video</span>
        </button>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[11px] text-zinc-400 flex items-center gap-1.5"
            >
              <kbd className="font-mono text-zinc-200">{item.keys}</kbd>
              <span className="text-zinc-600">·</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        <div className="mt-8 flex items-center gap-3 text-[11px] text-zinc-500">
          <span>v{currentVersion} · by mouant8</span>
          <span className="text-zinc-700">·</span>
          <button
            type="button"
            onClick={() => void openExternalUrl(KOFI_URL)}
            className="inline-flex items-center gap-1 text-amber-300/80 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <Coffee className="w-3 h-3" />
            <span>Support on Ko-fi</span>
          </button>
          <span className="text-zinc-700">·</span>
          <button
            type="button"
            onClick={onCheckUpdates}
            className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Check for Updates</span>
          </button>
        </div>
      </div>
    </div>
  );
}
