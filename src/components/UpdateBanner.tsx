import {
  ArrowUpCircle,
  CheckCircle2,
  Coffee,
  ExternalLink,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import {
  KOFI_URL,
  openExternalUrl,
  RELEASES_URL,
  type UpdateStatus,
} from "../hooks/useAppUpdater";

interface UpdateBannerProps {
  open: boolean;
  currentVersion: string;
  status: UpdateStatus;
  updateVersion: string | null;
  releaseNotes: string | null;
  progressPct: number;
  errorMessage: string | null;
  onCheckAgain: () => void;
  onInstall: () => void;
  onClose: () => void;
}

export function UpdateBanner({
  open,
  currentVersion,
  status,
  updateVersion,
  releaseNotes,
  progressPct,
  errorMessage,
  onCheckAgain,
  onInstall,
  onClose,
}: UpdateBannerProps) {
  if (!open) return null;

  const busy = status === "checking" || status === "downloading" || status === "installing";

  return (
    <div className="fixed top-12 right-3 z-50 w-80 rounded-2xl bg-zinc-950/90 backdrop-blur-2xl border border-white/12 shadow-[0_18px_50px_rgba(0,0,0,0.65)] p-4 text-zinc-100">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {status === "checking" || status === "downloading" || status === "installing" ? (
            <Loader2 className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
          ) : status === "up-to-date" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <ArrowUpCircle className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <div>
            <div className="text-xs font-semibold tracking-wide">
              {status === "available" && updateVersion
                ? `Update Available · v${updateVersion}`
                : status === "checking"
                ? "Checking for updates..."
                : status === "downloading"
                ? `Downloading update (${progressPct}%)`
                : status === "installing"
                ? "Installing & restarting..."
                : status === "up-to-date"
                ? "Lumen Player is up to date"
                : status === "error"
                ? "Update check failed"
                : "Software Updates"}
            </div>
            <div className="text-[11px] text-zinc-400">
              Current version: v{currentVersion}
            </div>
          </div>
        </div>

        {!busy && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {releaseNotes && (status === "available" || status === "downloading") && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-300/90 max-h-24 overflow-y-auto whitespace-pre-wrap">
          {releaseNotes}
        </p>
      )}

      {(status === "downloading" || status === "installing") && (
        <div className="mt-3 w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-sky-400 transition-all duration-150"
            style={{ width: `${status === "installing" ? 100 : progressPct}%` }}
          />
        </div>
      )}

      {status === "error" && errorMessage && (
        <p className="mt-2 text-[11px] text-red-300/90 break-words line-clamp-3">
          {errorMessage}
        </p>
      )}

      <div className="mt-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {status === "available" && (
            <button
              type="button"
              onClick={onInstall}
              className="h-7 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              Update & Restart
            </button>
          )}
          {(status === "up-to-date" || status === "error" || status === "idle") && (
            <button
              type="button"
              onClick={onCheckAgain}
              className="h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-100 text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Check Again</span>
            </button>
          )}
          {status === "error" && (
            <button
              type="button"
              onClick={() => void openExternalUrl(RELEASES_URL)}
              className="h-7 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Releases</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => void openExternalUrl(KOFI_URL)}
          title="Tip mouant8 on Ko-fi"
          className="h-7 px-2.5 rounded-lg bg-amber-400/12 hover:bg-amber-400/20 border border-amber-400/25 text-amber-200 text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Coffee className="w-3 h-3" />
          <span>Tip</span>
        </button>
      </div>
    </div>
  );
}
