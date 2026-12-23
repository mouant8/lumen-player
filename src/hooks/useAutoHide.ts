import { useCallback, useEffect, useRef, useState } from "react";

interface UseAutoHideOptions {
  hasMedia: boolean;
  paused: boolean;
  pinned: boolean;
  timeoutMs?: number;
}

export function useAutoHide({
  hasMedia,
  paused,
  pinned,
  timeoutMs = 2000,
}: UseAutoHideOptions) {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const wake = useCallback(() => {
    setVisible(true);
    clearTimer();
    if (hasMedia && !paused && !pinned) {
      timerRef.current = window.setTimeout(() => {
        setVisible(false);
      }, timeoutMs);
    }
  }, [hasMedia, paused, pinned, timeoutMs, clearTimer]);

  useEffect(() => {
    if (!hasMedia || paused || pinned) {
      clearTimer();
      setVisible(true);
      return;
    }
    wake();
    return clearTimer;
  }, [hasMedia, paused, pinned, wake, clearTimer]);

  return { visible, wake };
}
