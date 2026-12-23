import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import {
  VIDEO_EXTENSIONS,
  type FeedbackKind,
  type FeedbackToast,
  type FileLoadedPayload,
  type PlayerSnapshot,
  type TrackInfo,
} from "../types/player";
import { extractFilename, formatTrackLabel } from "../utils/format";

const INITIAL_SNAPSHOT: PlayerSnapshot = {
  mpvReady: true,
  mpvError: null,
  hasMedia: false,
  filePath: null,
  filename: null,
  mediaTitle: null,
  paused: true,
  timePos: 0,
  duration: 0,
  volume: 100,
  mute: false,
  speed: 1.0,
  eofReached: false,
  tracks: [],
};

export function useMpvPlayer() {
  const [state, setState] = useState<PlayerSnapshot>(INITIAL_SNAPSHOT);
  const [feedback, setFeedback] = useState<FeedbackToast | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const feedbackIdRef = useRef(0);
  const isScrubbingRef = useRef(false);
  const seekInFlightRef = useRef(false);
  const pendingSeekRef = useRef<number | null>(null);
  const lastSeekAtRef = useRef(0);
  const scrubTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback((kind: FeedbackKind, label: string) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    const id = ++feedbackIdRef.current;
    setFeedback({ id, kind, label });
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback((prev) => (prev?.id === id ? null : prev));
    }, 900);
  }, []);

  useEffect(() => {
    let active = true;
    const unlisteners: UnlistenFn[] = [];

    invoke<PlayerSnapshot>("get_player_state")
      .then((snap) => {
        if (active) {
          setState(snap);
        }
      })
      .catch(() => {});

    const register = async () => {
      const subs = await Promise.all([
        listen<number>("mpv://time-pos", (e) => {
          if (isScrubbingRef.current) return;
          setState((prev) => ({ ...prev, timePos: e.payload }));
        }),
        listen<number>("mpv://duration", (e) => {
          setState((prev) => ({ ...prev, duration: e.payload }));
        }),
        listen<boolean>("mpv://pause", (e) => {
          setState((prev) => ({ ...prev, paused: e.payload }));
        }),
        listen<number>("mpv://volume", (e) => {
          setState((prev) => ({ ...prev, volume: e.payload }));
        }),
        listen<boolean>("mpv://mute", (e) => {
          setState((prev) => ({ ...prev, mute: e.payload }));
        }),
        listen<number>("mpv://speed", (e) => {
          setState((prev) => ({ ...prev, speed: e.payload }));
        }),
        listen<boolean>("mpv://eof", (e) => {
          setState((prev) => ({ ...prev, eofReached: e.payload }));
        }),
        listen<TrackInfo[]>("mpv://tracks", (e) => {
          setState((prev) => ({ ...prev, tracks: e.payload }));
        }),
        listen<FileLoadedPayload>("mpv://file-loaded", (e) => {
          setState((prev) => ({
            ...prev,
            hasMedia: true,
            eofReached: false,
            filePath: e.payload.filePath ?? prev.filePath,
            filename: e.payload.filename ?? prev.filename,
            mediaTitle: e.payload.mediaTitle ?? prev.mediaTitle,
            duration: e.payload.duration ?? prev.duration,
          }));
        }),
        listen<string>("app://open-file", (e) => {
          const path = e.payload;
          setState((prev) => ({
            ...prev,
            hasMedia: true,
            filePath: path,
            filename: extractFilename(path),
            timePos: 0,
            eofReached: false,
          }));
        }),
        listen<string>("mpv://error", (e) => {
          showFeedback("error", e.payload);
        }),
      ]);

      if (!active) {
        subs.forEach((fn) => fn());
      } else {
        unlisteners.push(...subs);
      }
    };

    void register();

    return () => {
      active = false;
      unlisteners.forEach((fn) => fn());
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (scrubTimerRef.current !== null) {
        window.clearTimeout(scrubTimerRef.current);
      }
    };
  }, [showFeedback]);

  const loadFile = useCallback(
    async (path: string) => {
      setState((prev) => ({
        ...prev,
        hasMedia: true,
        filePath: path,
        filename: extractFilename(path),
        timePos: 0,
        eofReached: false,
      }));
      try {
        await invoke("load_file", { path });
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [showFeedback],
  );

  const openFileDialog = useCallback(async () => {
    const selected = await open({
      multiple: false,
      directory: false,
      title: "Open Video",
      filters: [
        {
          name: "Video Files",
          extensions: VIDEO_EXTENSIONS,
        },
        {
          name: "All Files",
          extensions: ["*"],
        },
      ],
    });
    if (typeof selected === "string" && selected.length > 0) {
      await loadFile(selected);
    }
  }, [loadFile]);

  const togglePause = useCallback(
    async (withToast = false) => {
      if (!state.hasMedia) return;
      try {
        const paused = await invoke<boolean>("toggle_pause");
        setState((prev) => ({ ...prev, paused, eofReached: false }));
        if (withToast) {
          showFeedback(paused ? "pause" : "play", paused ? "Paused" : "Playing");
        }
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [state.hasMedia, showFeedback],
  );

  const setScrubbing = useCallback((scrubbing: boolean) => {
    isScrubbingRef.current = scrubbing;
    if (!scrubbing) {
      pendingSeekRef.current = null;
      if (scrubTimerRef.current !== null) {
        window.clearTimeout(scrubTimerRef.current);
        scrubTimerRef.current = null;
      }
    }
  }, []);

  const dispatchScrubSeek = useCallback((target: number) => {
    seekInFlightRef.current = true;
    lastSeekAtRef.current = performance.now();

    void invoke("seek", { value: target, relative: false, exact: true })
      .catch(() => {})
      .finally(() => {
        seekInFlightRef.current = false;
        const next = pendingSeekRef.current;
        if (next === null || !isScrubbingRef.current) {
          return;
        }
        pendingSeekRef.current = null;
        const elapsed = performance.now() - lastSeekAtRef.current;
        if (elapsed >= 25) {
          dispatchScrubSeek(next);
        } else {
          if (scrubTimerRef.current !== null) {
            window.clearTimeout(scrubTimerRef.current);
          }
          scrubTimerRef.current = window.setTimeout(() => {
            scrubTimerRef.current = null;
            if (isScrubbingRef.current && !seekInFlightRef.current) {
              dispatchScrubSeek(next);
            }
          }, 25 - elapsed);
        }
      });
  }, []);

  const scrubSeek = useCallback(
    (seconds: number) => {
      if (!state.hasMedia) return;
      const clamped = Math.max(0, Math.min(seconds, state.duration || seconds));
      setState((prev) => ({ ...prev, timePos: clamped, eofReached: false }));

      if (seekInFlightRef.current) {
        pendingSeekRef.current = clamped;
        return;
      }

      const elapsed = performance.now() - lastSeekAtRef.current;
      if (elapsed >= 25) {
        dispatchScrubSeek(clamped);
      } else {
        pendingSeekRef.current = clamped;
        if (scrubTimerRef.current === null) {
          scrubTimerRef.current = window.setTimeout(() => {
            scrubTimerRef.current = null;
            const next = pendingSeekRef.current;
            if (next !== null && isScrubbingRef.current && !seekInFlightRef.current) {
              pendingSeekRef.current = null;
              dispatchScrubSeek(next);
            }
          }, 25 - elapsed);
        }
      }
    },
    [state.hasMedia, state.duration, dispatchScrubSeek],
  );

  const seekAbsolute = useCallback(
    async (seconds: number) => {
      if (!state.hasMedia) return;
      pendingSeekRef.current = null;
      if (scrubTimerRef.current !== null) {
        window.clearTimeout(scrubTimerRef.current);
        scrubTimerRef.current = null;
      }
      const clamped = Math.max(0, Math.min(seconds, state.duration || seconds));
      setState((prev) => ({ ...prev, timePos: clamped, eofReached: false }));
      try {
        await invoke("seek", { value: clamped, relative: false, exact: true });
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [state.hasMedia, state.duration, showFeedback],
  );

  const seekRelative = useCallback(
    async (delta: number, withToast = true) => {
      if (!state.hasMedia) return;
      const target = Math.max(
        0,
        Math.min(state.timePos + delta, state.duration > 0 ? state.duration : state.timePos + delta),
      );
      setState((prev) => ({ ...prev, timePos: target, eofReached: false }));
      if (withToast) {
        showFeedback(
          delta < 0 ? "seek-back" : "seek-forward",
          delta < 0 ? `${delta}s` : `+${delta}s`,
        );
      }
      try {
        await invoke("seek", { value: delta, relative: true });
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [state.hasMedia, state.timePos, state.duration, showFeedback],
  );

  const setVolume = useCallback(
    async (volume: number, withToast = false) => {
      const clamped = Math.max(0, Math.min(150, Math.round(volume)));
      setState((prev) => ({
        ...prev,
        volume: clamped,
        mute: clamped > 0 ? false : prev.mute,
      }));
      if (withToast) {
        showFeedback("volume", `${clamped}%`);
      }
      try {
        await invoke("set_volume", { volume: clamped });
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [showFeedback],
  );

  const adjustVolume = useCallback(
    async (delta: number) => {
      await setVolume(state.volume + delta, true);
    },
    [setVolume, state.volume],
  );

  const toggleMute = useCallback(
    async (withToast = true) => {
      try {
        const muted = await invoke<boolean>("toggle_mute");
        setState((prev) => ({ ...prev, mute: muted }));
        if (withToast) {
          showFeedback(muted ? "mute" : "volume", muted ? "Muted" : `${Math.round(state.volume)}%`);
        }
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [state.volume, showFeedback],
  );

  const setSpeed = useCallback(
    async (speed: number, withToast = true) => {
      setState((prev) => ({ ...prev, speed }));
      if (withToast) {
        showFeedback("speed", `${speed}x`);
      }
      try {
        await invoke("set_speed", { speed });
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [showFeedback],
  );

  const cycleSub = useCallback(async () => {
    if (!state.hasMedia) return;
    try {
      const tracks = await invoke<TrackInfo[]>("cycle_sub");
      setState((prev) => ({ ...prev, tracks }));
      const subs = tracks.filter((t) => t.trackType === "sub");
      const activeIdx = subs.findIndex((t) => t.selected);
      const label =
        activeIdx >= 0 ? `Sub: ${formatTrackLabel(subs[activeIdx], activeIdx)}` : "Sub: Off";
      showFeedback("sub", label);
    } catch (err) {
      showFeedback("error", String(err));
    }
  }, [state.hasMedia, showFeedback]);

  const cycleAudio = useCallback(async () => {
    if (!state.hasMedia) return;
    try {
      const tracks = await invoke<TrackInfo[]>("cycle_audio");
      setState((prev) => ({ ...prev, tracks }));
      const audio = tracks.filter((t) => t.trackType === "audio");
      const activeIdx = audio.findIndex((t) => t.selected);
      const label =
        activeIdx >= 0 ? `Audio: ${formatTrackLabel(audio[activeIdx], activeIdx)}` : "Audio: Off";
      showFeedback("audio", label);
    } catch (err) {
      showFeedback("error", String(err));
    }
  }, [state.hasMedia, showFeedback]);

  const setSubTrack = useCallback(
    async (id: number) => {
      try {
        const tracks = await invoke<TrackInfo[]>("set_sub_track", { id });
        setState((prev) => ({ ...prev, tracks }));
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [showFeedback],
  );

  const setAudioTrack = useCallback(
    async (id: number) => {
      try {
        const tracks = await invoke<TrackInfo[]>("set_audio_track", { id });
        setState((prev) => ({ ...prev, tracks }));
      } catch (err) {
        showFeedback("error", String(err));
      }
    },
    [showFeedback],
  );

  return {
    state,
    feedback,
    showFeedback,
    loadFile,
    openFileDialog,
    togglePause,
    setScrubbing,
    scrubSeek,
    seekAbsolute,
    seekRelative,
    setVolume,
    adjustVolume,
    toggleMute,
    setSpeed,
    cycleSub,
    cycleAudio,
    setSubTrack,
    setAudioTrack,
  };
}
