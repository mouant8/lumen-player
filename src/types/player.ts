export interface TrackInfo {
  id: number;
  trackType: "video" | "audio" | "sub" | string;
  title: string | null;
  lang: string | null;
  codec: string | null;
  selected: boolean;
  default: boolean;
  external: boolean;
}

export interface PlayerSnapshot {
  mpvReady: boolean;
  mpvError: string | null;
  hasMedia: boolean;
  filePath: string | null;
  filename: string | null;
  mediaTitle: string | null;
  paused: boolean;
  timePos: number;
  duration: number;
  volume: number;
  mute: boolean;
  speed: number;
  eofReached: boolean;
  tracks: TrackInfo[];
}

export interface FileLoadedPayload {
  filePath: string | null;
  filename: string | null;
  mediaTitle: string | null;
  duration: number;
}

export type FeedbackKind =
  | "play"
  | "pause"
  | "seek-back"
  | "seek-forward"
  | "volume"
  | "mute"
  | "speed"
  | "sub"
  | "audio"
  | "fullscreen"
  | "error";

export interface FeedbackToast {
  id: number;
  kind: FeedbackKind;
  label: string;
}

export type ActiveMenu = "speed" | "audio" | "sub" | null;

export const VIDEO_EXTENSIONS = [
  "mp4",
  "mkv",
  "webm",
  "avi",
  "mov",
  "flv",
  "wmv",
  "m4v",
  "ts",
  "m2ts",
  "mpg",
  "mpeg",
  "ogv",
  "3gp",
];

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
