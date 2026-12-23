import { useCallback, useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Upload } from "lucide-react";
import { CenterFeedback } from "./components/CenterFeedback";
import { ControlBar } from "./components/ControlBar";
import { EmptyState } from "./components/EmptyState";
import { MissingDllBanner } from "./components/MissingDllBanner";
import { TitleBar } from "./components/TitleBar";
import { UpdateBanner } from "./components/UpdateBanner";
import { useAppUpdater } from "./hooks/useAppUpdater";
import { useAutoHide } from "./hooks/useAutoHide";
import { useMpvPlayer } from "./hooks/useMpvPlayer";
import { useShortcuts } from "./hooks/useShortcuts";
import type { ActiveMenu } from "./types/player";

export default function App() {
  const {
    state,
    feedback,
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
  } = useMpvPlayer();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isHoveringControls, setIsHoveringControls] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>(null);
  const updater = useAppUpdater();

  const { visible, wake } = useAutoHide({
    hasMedia: state.hasMedia,
    paused: state.paused,
    pinned: isHoveringControls || isScrubbing || activeMenu !== null,
    timeoutMs: 2000,
  });

  // Sync fullscreen state on window resize
  useEffect(() => {
    const win = getCurrentWindow();
    let mounted = true;

    const syncFullscreen = async () => {
      try {
        const fs = await win.isFullscreen();
        if (mounted) setIsFullscreen(fs);
      } catch {
        // Ignore outside Tauri
      }
    };

    void syncFullscreen();
    const unlistenPromise = win.onResized(() => {
      void syncFullscreen();
    });

    return () => {
      mounted = false;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // Native Tauri drag-and-drop listener
  useEffect(() => {
    let mounted = true;
    const unlistenPromise = getCurrentWebview().onDragDropEvent((event) => {
      if (!mounted) return;
      if (event.payload.type === "enter" || event.payload.type === "over") {
        setIsDraggingFile(true);
      } else if (event.payload.type === "drop") {
        setIsDraggingFile(false);
        const firstPath = event.payload.paths[0];
        if (firstPath) {
          void loadFile(firstPath);
        }
      } else {
        setIsDraggingFile(false);
      }
    });

    return () => {
      mounted = false;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [loadFile]);

  const toggleFullscreen = useCallback(async () => {
    try {
      const win = getCurrentWindow();
      const current = await win.isFullscreen();
      const next = !current;
      await win.setFullscreen(next);
      setIsFullscreen(next);
    } catch {
      // Ignore outside Tauri
    }
  }, []);

  const handleEscape = useCallback(async () => {
    if (activeMenu !== null) {
      setActiveMenu(null);
      return;
    }
    try {
      const win = getCurrentWindow();
      if (await win.isFullscreen()) {
        await win.setFullscreen(false);
        setIsFullscreen(false);
      }
    } catch {
      // Ignore outside Tauri
    }
  }, [activeMenu]);

  useShortcuts({
    onTogglePause: () => void togglePause(true),
    onSeekBack: () => void seekRelative(-5, true),
    onSeekForward: () => void seekRelative(5, true),
    onVolumeUp: () => void adjustVolume(5),
    onVolumeDown: () => void adjustVolume(-5),
    onToggleMute: () => void toggleMute(true),
    onToggleFullscreen: () => void toggleFullscreen(),
    onEscape: () => void handleEscape(),
    onOpenFile: () => void openFileDialog(),
    onWakeControls: wake,
  });

  const handleSurfaceClick = () => {
    if (activeMenu !== null) {
      setActiveMenu(null);
      return;
    }
    wake();
  };

  const handleSurfaceDoubleClick = () => {
    if (state.hasMedia) {
      void toggleFullscreen();
    }
  };

  return (
    <div
      onMouseMove={wake}
      className={[
        "relative w-screen h-screen overflow-hidden bg-transparent",
        state.hasMedia && !visible ? "cursor-none" : "cursor-default",
      ].join(" ")}
    >
      <TitleBar
        filename={state.filename}
        hasMedia={state.hasMedia}
        visible={visible || !state.hasMedia}
        isFullscreen={isFullscreen}
        updateAvailable={updater.status === "available"}
        updateStatus={updater.status}
        onOpenFile={() => void openFileDialog()}
        onCheckUpdates={() => {
          if (updater.status === "available") updater.openBanner();
          else void updater.checkForUpdates(true);
        }}
      />

      <UpdateBanner
        open={updater.bannerOpen}
        currentVersion={updater.currentVersion}
        status={updater.status}
        updateVersion={updater.updateVersion}
        releaseNotes={updater.releaseNotes}
        progressPct={updater.progressPct}
        errorMessage={updater.errorMessage}
        onCheckAgain={() => void updater.checkForUpdates(true)}
        onInstall={() => void updater.installUpdate()}
        onClose={updater.dismissBanner}
      />

      {!state.hasMedia ? (
        <EmptyState
          currentVersion={updater.currentVersion}
          onOpenFile={() => void openFileDialog()}
          onCheckUpdates={() => void updater.checkForUpdates(true)}
        />
      ) : (
        <div
          onClick={handleSurfaceClick}
          onDoubleClick={handleSurfaceDoubleClick}
          className="fixed inset-0 z-10 bg-transparent"
        />
      )}

      <CenterFeedback feedback={feedback} />

      <ControlBar
        hasMedia={state.hasMedia}
        paused={state.paused}
        timePos={state.timePos}
        duration={state.duration}
        volume={state.volume}
        mute={state.mute}
        speed={state.speed}
        tracks={state.tracks}
        isFullscreen={isFullscreen}
        visible={visible}
        activeMenu={activeMenu}
        onSetActiveMenu={setActiveMenu}
        onHoverChange={setIsHoveringControls}
        onScrubbingChange={(scrubbing) => {
          setIsScrubbing(scrubbing);
          setScrubbing(scrubbing);
        }}
        onTogglePause={() => void togglePause(false)}
        onScrub={scrubSeek}
        onSeek={(seconds) => void seekAbsolute(seconds)}
        onVolumeChange={(vol) => void setVolume(vol, false)}
        onToggleMute={() => void toggleMute(false)}
        onSelectSpeed={(s) => void setSpeed(s, true)}
        onSelectAudio={(id) => void setAudioTrack(id)}
        onSelectSub={(id) => void setSubTrack(id)}
        onCycleAudio={() => void cycleAudio()}
        onCycleSub={() => void cycleSub()}
        onToggleFullscreen={() => void toggleFullscreen()}
      />

      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-3 z-40 rounded-2xl bg-zinc-950/75 backdrop-blur-md border-2 border-dashed border-sky-400/70 flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-400/15 border border-sky-400/30 flex items-center justify-center">
            <Upload className="w-5 h-5 text-sky-300" />
          </div>
          <p className="text-sm font-medium text-zinc-100">
            Drop video file to play
          </p>
        </div>
      )}

      {!state.mpvReady && state.mpvError && (
        <MissingDllBanner error={state.mpvError} />
      )}
    </div>
  );
}
