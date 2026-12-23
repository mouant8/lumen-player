import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export const KOFI_URL = "https://ko-fi.com/mouant8";
export const RELEASES_URL = "https://github.com/mouant8/lumen-player/releases";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "up-to-date"
  | "downloading"
  | "installing"
  | "error";

export async function openExternalUrl(url: string): Promise<void> {
  try {
    await invoke("open_external_url", { url });
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function useAppUpdater() {
  const [currentVersion, setCurrentVersion] = useState("0.1.0");
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [bannerOpen, setBannerOpen] = useState(false);
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const [releaseNotes, setReleaseNotes] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pendingUpdateRef = useRef<Update | null>(null);

  useEffect(() => {
    void invoke<string>("get_app_version")
      .then((v) => {
        if (v) setCurrentVersion(v);
      })
      .catch(() => {});
  }, []);

  const checkForUpdates = useCallback(async (manual: boolean) => {
    setStatus("checking");
    setErrorMessage(null);
    if (manual) {
      setBannerOpen(true);
    }

    try {
      const update = await check();
      if (update) {
        pendingUpdateRef.current = update;
        setUpdateVersion(update.version);
        setReleaseNotes(update.body ?? null);
        setStatus("available");
        setBannerOpen(true);
      } else {
        pendingUpdateRef.current = null;
        setUpdateVersion(null);
        setStatus("up-to-date");
        if (!manual) {
          setBannerOpen(false);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (manual) {
        setErrorMessage(msg);
        setStatus("error");
        setBannerOpen(true);
      } else {
        setStatus("idle");
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [checkForUpdates]);

  const installUpdate = useCallback(async () => {
    const update = pendingUpdateRef.current;
    if (!update) return;

    setStatus("downloading");
    setProgressPct(0);
    setErrorMessage(null);

    let totalBytes = 0;
    let downloadedBytes = 0;

    try {
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalBytes = event.data.contentLength ?? 0;
          downloadedBytes = 0;
          setProgressPct(0);
        } else if (event.event === "Progress") {
          downloadedBytes += event.data.chunkLength;
          if (totalBytes > 0) {
            setProgressPct(Math.min(100, Math.round((downloadedBytes / totalBytes) * 100)));
          }
        } else if (event.event === "Finished") {
          setProgressPct(100);
          setStatus("installing");
        }
      });

      await relaunch();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
      setStatus("error");
    }
  }, []);

  const dismissBanner = useCallback(() => {
    if (status === "downloading" || status === "installing") return;
    setBannerOpen(false);
  }, [status]);

  return {
    currentVersion,
    status,
    bannerOpen,
    updateVersion,
    releaseNotes,
    progressPct,
    errorMessage,
    checkForUpdates,
    installUpdate,
    dismissBanner,
    openBanner: () => setBannerOpen(true),
  };
}
