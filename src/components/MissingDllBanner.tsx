import { AlertTriangle } from "lucide-react";

interface MissingDllBannerProps {
  error: string;
}

export function MissingDllBanner({ error }: MissingDllBannerProps) {
  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-xl rounded-xl bg-amber-950/90 backdrop-blur-xl border border-amber-500/30 p-3.5 shadow-2xl flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
      <div className="min-w-0 text-xs leading-relaxed text-amber-100">
        <p className="font-semibold text-amber-200">libmpv engine unavailable</p>
        <p className="mt-0.5 text-amber-100/85 break-words">{error}</p>
        <p className="mt-1.5 text-amber-200/90">
          Run{" "}
          <code className="px-1.5 py-0.5 rounded bg-black/40 font-mono text-[11px]">
            npm run setup:mpv
          </code>{" "}
          and restart the app.
        </p>
      </div>
    </div>
  );
}
