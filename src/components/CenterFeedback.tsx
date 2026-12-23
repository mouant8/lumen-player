import {
  AlertCircle,
  AudioLines,
  FastForward,
  Gauge,
  Maximize2,
  Pause,
  Play,
  Rewind,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { FeedbackToast } from "../types/player";

interface CenterFeedbackProps {
  feedback: FeedbackToast | null;
}

export function CenterFeedback({ feedback }: CenterFeedbackProps) {
  if (!feedback) {
    return null;
  }

  const renderIcon = () => {
    switch (feedback.kind) {
      case "play":
        return <Play className="w-5 h-5 fill-white text-white" />;
      case "pause":
        return <Pause className="w-5 h-5 fill-white text-white" />;
      case "seek-back":
        return <Rewind className="w-5 h-5 text-sky-400" />;
      case "seek-forward":
        return <FastForward className="w-5 h-5 text-sky-400" />;
      case "volume":
        return <Volume2 className="w-5 h-5 text-sky-400" />;
      case "mute":
        return <VolumeX className="w-5 h-5 text-zinc-300" />;
      case "speed":
        return <Gauge className="w-5 h-5 text-sky-400" />;
      case "sub":
        return <Subtitles className="w-5 h-5 text-sky-400" />;
      case "audio":
        return <AudioLines className="w-5 h-5 text-sky-400" />;
      case "fullscreen":
        return <Maximize2 className="w-5 h-5 text-sky-400" />;
      case "error":
        return <AlertCircle className="w-5 h-5 text-red-400" />;
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
      <div
        key={feedback.id}
        className="px-4 py-2.5 rounded-2xl bg-zinc-950/78 backdrop-blur-xl border border-white/12 shadow-2xl flex items-center gap-2.5 text-sm font-medium text-zinc-100 tabular-nums animate-pulse"
        style={{ animationIterationCount: 1, animationDuration: "220ms" }}
      >
        {renderIcon()}
        <span className="max-w-xs truncate">{feedback.label}</span>
      </div>
    </div>
  );
}
