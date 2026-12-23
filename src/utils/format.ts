import type { TrackInfo } from "../types/player";

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatTrackLabel(track: TrackInfo, index: number): string {
  const parts: string[] = [];
  if (track.title && track.title.trim().length > 0) {
    parts.push(track.title.trim());
  }
  if (track.lang && track.lang.trim().length > 0) {
    const langUpper = track.lang.trim().toUpperCase();
    if (!parts.some((p) => p.toUpperCase() === langUpper)) {
      parts.push(langUpper);
    }
  }
  if (parts.length === 0) {
    parts.push(`Track ${index + 1}`);
  }
  if (track.codec) {
    parts.push(track.codec.toUpperCase());
  }
  return parts.join(" · ");
}

export function extractFilename(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  return idx >= 0 ? normalized.slice(idx + 1) : filePath;
}
