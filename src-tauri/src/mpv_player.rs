use std::ffi::CStr;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

use crate::mpv_ffi::{
    MpvEventEndFile, MpvEventProperty, MpvHandle, MpvLib, MPV_END_FILE_REASON_EOF,
    MPV_END_FILE_REASON_ERROR, MPV_EVENT_END_FILE, MPV_EVENT_FILE_LOADED, MPV_EVENT_NONE,
    MPV_EVENT_PROPERTY_CHANGE, MPV_EVENT_SHUTDOWN, MPV_EVENT_START_FILE, MPV_FORMAT_DOUBLE,
    MPV_FORMAT_FLAG, MPV_FORMAT_INT64, MPV_FORMAT_STRING,
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackInfo {
    pub id: i64,
    pub track_type: String,
    pub title: Option<String>,
    pub lang: Option<String>,
    pub codec: Option<String>,
    pub selected: bool,
    pub default: bool,
    pub external: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerSnapshot {
    pub mpv_ready: bool,
    pub mpv_error: Option<String>,
    pub has_media: bool,
    pub file_path: Option<String>,
    pub filename: Option<String>,
    pub media_title: Option<String>,
    pub paused: bool,
    pub time_pos: f64,
    pub duration: f64,
    pub volume: f64,
    pub mute: bool,
    pub speed: f64,
    pub eof_reached: bool,
    pub tracks: Vec<TrackInfo>,
}

impl Default for PlayerSnapshot {
    fn default() -> Self {
        Self {
            mpv_ready: false,
            mpv_error: None,
            has_media: false,
            file_path: None,
            filename: None,
            media_title: None,
            paused: true,
            time_pos: 0.0,
            duration: 0.0,
            volume: 100.0,
            mute: false,
            speed: 1.0,
            eof_reached: false,
            tracks: Vec::new(),
        }
    }
}

#[derive(Debug, Deserialize)]
struct RawTrackItem {
    id: i64,
    #[serde(rename = "type")]
    track_type: String,
    title: Option<String>,
    lang: Option<String>,
    codec: Option<String>,
    #[serde(default)]
    selected: bool,
    #[serde(default)]
    default: bool,
    #[serde(default)]
    external: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct FileLoadedPayload {
    file_path: Option<String>,
    filename: Option<String>,
    media_title: Option<String>,
    duration: f64,
}

struct MpvCore {
    lib: MpvLib,
    handle: *mut MpvHandle,
    snapshot: Mutex<PlayerSnapshot>,
    shutting_down: AtomicBool,
}

// SAFETY: libmpv API calls are thread-safe (`mpv_command`, `mpv_set_property`, etc.)
// and `handle` lives until `shutdown()` joins the event loop thread.
unsafe impl Send for MpvCore {}
unsafe impl Sync for MpvCore {}

pub struct MpvPlayer {
    core: Option<Arc<MpvCore>>,
    fallback_snapshot: Mutex<PlayerSnapshot>,
    event_thread: Mutex<Option<JoinHandle<()>>>,
}

impl MpvPlayer {
    pub fn new(app: AppHandle, host_hwnd: isize) -> Self {
        match Self::try_init(app, host_hwnd) {
            Ok((core, handle)) => Self {
                core: Some(core),
                fallback_snapshot: Mutex::new(PlayerSnapshot::default()),
                event_thread: Mutex::new(Some(handle)),
            },
            Err(err) => {
                let mut snap = PlayerSnapshot::default();
                snap.mpv_ready = false;
                snap.mpv_error = Some(err);
                Self {
                    core: None,
                    fallback_snapshot: Mutex::new(snap),
                    event_thread: Mutex::new(None),
                }
            }
        }
    }

    fn try_init(app: AppHandle, host_hwnd: isize) -> Result<(Arc<MpvCore>, JoinHandle<()>), String> {
        let lib = MpvLib::load()?;
        let api_ver = lib.client_api_version();
        if api_ver < (2 << 16) {
            return Err(format!(
                "Incompatible libmpv client API version: {api_ver:#x} (expected >= 2.0)"
            ));
        }
        let handle = lib.create()?;

        let init_result = (|| -> Result<(), String> {
            if host_hwnd != 0 {
                lib.set_option_i64(handle, "wid", host_hwnd as i64)?;
            }
            lib.set_option_string(handle, "vo", "gpu")?;
            lib.set_option_string(handle, "hwdec", "auto-safe")?;
            lib.set_option_string(handle, "keepaspect", "yes")?;
            lib.set_option_string(handle, "force-window", "yes")?;
            lib.set_option_string(handle, "keep-open", "yes")?;
            lib.set_option_string(handle, "idle", "yes")?;
            lib.set_option_string(handle, "osc", "no")?;
            lib.set_option_string(handle, "osd-level", "0")?;
            lib.set_option_string(handle, "input-default-bindings", "no")?;
            lib.set_option_string(handle, "input-vo-keyboard", "no")?;
            lib.set_option_string(handle, "cursor-autohide", "no")?;
            lib.set_option_string(handle, "ytdl", "no")?;
            lib.set_option_string(handle, "volume-max", "150")?;

            lib.initialize(handle)?;

            lib.observe_property(handle, 1, "time-pos", MPV_FORMAT_DOUBLE)?;
            lib.observe_property(handle, 2, "duration", MPV_FORMAT_DOUBLE)?;
            lib.observe_property(handle, 3, "pause", MPV_FORMAT_FLAG)?;
            lib.observe_property(handle, 4, "volume", MPV_FORMAT_DOUBLE)?;
            lib.observe_property(handle, 5, "mute", MPV_FORMAT_FLAG)?;
            lib.observe_property(handle, 6, "speed", MPV_FORMAT_DOUBLE)?;
            lib.observe_property(handle, 7, "eof-reached", MPV_FORMAT_FLAG)?;
            lib.observe_property(handle, 8, "media-title", MPV_FORMAT_STRING)?;
            lib.observe_property(handle, 9, "aid", MPV_FORMAT_STRING)?;
            lib.observe_property(handle, 10, "sid", MPV_FORMAT_STRING)?;
            lib.observe_property(handle, 11, "track-list/count", MPV_FORMAT_INT64)?;
            Ok(())
        })();

        if let Err(err) = init_result {
            lib.terminate_destroy(handle);
            return Err(err);
        }

        let mut initial = PlayerSnapshot::default();
        initial.mpv_ready = true;
        if let Ok(vol) = lib.get_property_f64(handle, "volume") {
            initial.volume = vol;
        }

        let core = Arc::new(MpvCore {
            lib,
            handle,
            snapshot: Mutex::new(initial),
            shutting_down: AtomicBool::new(false),
        });

        let thread_core = Arc::clone(&core);
        let join_handle = thread::Builder::new()
            .name("lumen-mpv-events".to_string())
            .spawn(move || Self::event_loop(thread_core, app))
            .map_err(|e| format!("Failed to spawn mpv event loop: {e}"))?;

        Ok((core, join_handle))
    }

    fn require_core(&self) -> Result<&Arc<MpvCore>, String> {
        self.core.as_ref().ok_or_else(|| {
            self.fallback_snapshot
                .lock()
                .ok()
                .and_then(|s| s.mpv_error.clone())
                .unwrap_or_else(|| "libmpv is not initialized".to_string())
        })
    }

    fn read_tracks(core: &MpvCore) -> Vec<TrackInfo> {
        let Ok(json_str) = core.lib.get_property_string(core.handle, "track-list") else {
            return Vec::new();
        };
        let Ok(items) = serde_json::from_str::<Vec<RawTrackItem>>(&json_str) else {
            return Vec::new();
        };

        items
            .into_iter()
            .filter(|t| t.track_type == "audio" || t.track_type == "sub" || t.track_type == "video")
            .map(|t| TrackInfo {
                id: t.id,
                track_type: t.track_type,
                title: t.title,
                lang: t.lang,
                codec: t.codec,
                selected: t.selected,
                default: t.default,
                external: t.external,
            })
            .collect()
    }

    fn event_loop(core: Arc<MpvCore>, app: AppHandle) {
        let mut last_time_emit = Instant::now() - Duration::from_secs(1);

        while !core.shutting_down.load(Ordering::Acquire) {
            let ev_ptr = core.lib.wait_event(core.handle, 0.25);
            if ev_ptr.is_null() {
                continue;
            }

            let ev = unsafe { &*ev_ptr };
            match ev.event_id {
                MPV_EVENT_NONE => continue,
                MPV_EVENT_SHUTDOWN => break,
                MPV_EVENT_START_FILE => {
                    if let Ok(mut snap) = core.snapshot.lock() {
                        snap.has_media = true;
                        snap.eof_reached = false;
                        snap.time_pos = 0.0;
                    }
                }
                MPV_EVENT_FILE_LOADED => {
                    let duration = core.lib.get_property_f64(core.handle, "duration").unwrap_or(0.0);
                    let media_title = core.lib.get_property_string(core.handle, "media-title").ok();
                    let paused = core.lib.get_property_bool(core.handle, "pause").unwrap_or(false);
                    let tracks = Self::read_tracks(&core);

                    let payload = {
                        let mut snap = core.snapshot.lock().unwrap();
                        snap.has_media = true;
                        snap.duration = duration;
                        snap.paused = paused;
                        snap.eof_reached = false;
                        snap.media_title = media_title.clone();
                        snap.tracks = tracks.clone();
                        FileLoadedPayload {
                            file_path: snap.file_path.clone(),
                            filename: snap.filename.clone(),
                            media_title,
                            duration,
                        }
                    };

                    let _ = app.emit("mpv://file-loaded", payload);
                    let _ = app.emit("mpv://duration", duration);
                    let _ = app.emit("mpv://pause", paused);
                    let _ = app.emit("mpv://tracks", tracks);
                }
                MPV_EVENT_END_FILE => {
                    if !ev.data.is_null() {
                        let end = unsafe { &*(ev.data as *const MpvEventEndFile) };
                        if end.reason == MPV_END_FILE_REASON_ERROR {
                            let msg = format!(
                                "Playback failed: {}",
                                core.lib.error_string(end.error)
                            );
                            let _ = app.emit("mpv://error", msg);
                        } else if end.reason == MPV_END_FILE_REASON_EOF {
                            if let Ok(mut snap) = core.snapshot.lock() {
                                snap.eof_reached = true;
                            }
                            let _ = app.emit("mpv://eof", true);
                        }
                    }
                }
                MPV_EVENT_PROPERTY_CHANGE => {
                    if ev.data.is_null() {
                        continue;
                    }
                    let prop = unsafe { &*(ev.data as *const MpvEventProperty) };
                    if prop.name.is_null() {
                        continue;
                    }
                    let name = unsafe { CStr::from_ptr(prop.name).to_string_lossy() };

                    match name.as_ref() {
                        "time-pos" => {
                            if prop.format == MPV_FORMAT_DOUBLE && !prop.data.is_null() {
                                let val = unsafe { *(prop.data as *const f64) };
                                if let Ok(mut snap) = core.snapshot.lock() {
                                    snap.time_pos = val;
                                }
                                let now = Instant::now();
                                if now.duration_since(last_time_emit) >= Duration::from_millis(50) {
                                    last_time_emit = now;
                                    let _ = app.emit("mpv://time-pos", val);
                                }
                            }
                        }
                        "duration" => {
                            if prop.format == MPV_FORMAT_DOUBLE && !prop.data.is_null() {
                                let val = unsafe { *(prop.data as *const f64) };
                                if let Ok(mut snap) = core.snapshot.lock() {
                                    snap.duration = val;
                                }
                                let _ = app.emit("mpv://duration", val);
                            }
                        }
                        "pause" => {
                            if prop.format == MPV_FORMAT_FLAG && !prop.data.is_null() {
                                let val = unsafe { *(prop.data as *const i32) != 0 };
                                if let Ok(mut snap) = core.snapshot.lock() {
                                    snap.paused = val;
                                }
                                let _ = app.emit("mpv://pause", val);
                            }
                        }
                        "volume" => {
                            if prop.format == MPV_FORMAT_DOUBLE && !prop.data.is_null() {
                                let val = unsafe { *(prop.data as *const f64) };
                                if let Ok(mut snap) = core.snapshot.lock() {
                                    snap.volume = val;
                                }
                                let _ = app.emit("mpv://volume", val);
                            }
                        }
                        "mute" => {
                            if prop.format == MPV_FORMAT_FLAG && !prop.data.is_null() {
                                let val = unsafe { *(prop.data as *const i32) != 0 };
                                if let Ok(mut snap) = core.snapshot.lock() {
                                    snap.mute = val;
                                }
                                let _ = app.emit("mpv://mute", val);
                            }
                        }
                        "speed" => {
                            if prop.format == MPV_FORMAT_DOUBLE && !prop.data.is_null() {
                                let val = unsafe { *(prop.data as *const f64) };
                                if let Ok(mut snap) = core.snapshot.lock() {
                                    snap.speed = val;
                                }
                                let _ = app.emit("mpv://speed", val);
                            }
                        }
                        "eof-reached" => {
                            if prop.format == MPV_FORMAT_FLAG && !prop.data.is_null() {
                                let val = unsafe { *(prop.data as *const i32) != 0 };
                                if let Ok(mut snap) = core.snapshot.lock() {
                                    snap.eof_reached = val;
                                }
                                let _ = app.emit("mpv://eof", val);
                            }
                        }
                        "media-title" => {
                            if prop.format == MPV_FORMAT_STRING && !prop.data.is_null() {
                                let ptr = unsafe { *(prop.data as *const *const std::ffi::c_char) };
                                if !ptr.is_null() {
                                    let val = unsafe { CStr::from_ptr(ptr).to_string_lossy().into_owned() };
                                    if let Ok(mut snap) = core.snapshot.lock() {
                                        snap.media_title = Some(val);
                                    }
                                }
                            }
                        }
                        "aid" | "sid" | "track-list/count" => {
                            let tracks = Self::read_tracks(&core);
                            if let Ok(mut snap) = core.snapshot.lock() {
                                snap.tracks = tracks.clone();
                            }
                            let _ = app.emit("mpv://tracks", tracks);
                        }
                        _ => {}
                    }
                }
                _ => {}
            }
        }
    }

    pub fn snapshot(&self) -> PlayerSnapshot {
        match &self.core {
            Some(core) => core.snapshot.lock().unwrap().clone(),
            None => self.fallback_snapshot.lock().unwrap().clone(),
        }
    }

    pub fn load_file(&self, path: &str) -> Result<(), String> {
        let core = self.require_core()?;
        let filename = Path::new(path)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .or_else(|| Some(path.to_string()));

        {
            let mut snap = core.snapshot.lock().unwrap();
            snap.has_media = true;
            snap.file_path = Some(path.to_string());
            snap.filename = filename;
            snap.eof_reached = false;
            snap.time_pos = 0.0;
        }

        let _ = core.lib.set_property_bool(core.handle, "pause", false);
        core.lib.command(core.handle, &["loadfile", path, "replace"])
    }

    pub fn toggle_pause(&self) -> Result<bool, String> {
        let core = self.require_core()?;
        let at_eof = core.snapshot.lock().map(|s| s.eof_reached).unwrap_or(false);
        if at_eof {
            core.lib.command(core.handle, &["seek", "0", "absolute"])?;
            core.lib.set_property_bool(core.handle, "pause", false)?;
            return Ok(false);
        }
        core.lib.command(core.handle, &["cycle", "pause"])?;
        Ok(core.lib.get_property_bool(core.handle, "pause").unwrap_or(false))
    }

    pub fn seek(&self, value: f64, relative: bool, exact: bool) -> Result<(), String> {
        let core = self.require_core()?;
        let val_str = format!("{value:.3}");
        let mode = match (relative, exact) {
            (true, true) => "relative+exact",
            (true, false) => "relative",
            (false, true) => "absolute+exact",
            (false, false) => "absolute+keyframes",
        };
        if !relative {
            if let Ok(mut snap) = core.snapshot.lock() {
                snap.time_pos = value.max(0.0);
                snap.eof_reached = false;
            }
        }
        core.lib.command(core.handle, &["seek", &val_str, mode])
    }

    pub fn set_volume(&self, volume: f64) -> Result<(), String> {
        let core = self.require_core()?;
        let clamped = volume.clamp(0.0, 150.0);
        core.lib.set_property_f64(core.handle, "volume", clamped)?;
        if clamped > 0.0 && core.lib.get_property_bool(core.handle, "mute").unwrap_or(false) {
            let _ = core.lib.set_property_bool(core.handle, "mute", false);
        }
        Ok(())
    }

    pub fn toggle_mute(&self) -> Result<bool, String> {
        let core = self.require_core()?;
        core.lib.command(core.handle, &["cycle", "mute"])?;
        Ok(core.lib.get_property_bool(core.handle, "mute").unwrap_or(false))
    }

    pub fn set_speed(&self, speed: f64) -> Result<(), String> {
        let core = self.require_core()?;
        let clamped = speed.clamp(0.25, 4.0);
        core.lib.set_property_f64(core.handle, "speed", clamped)
    }

    pub fn cycle_sub(&self) -> Result<Vec<TrackInfo>, String> {
        let core = self.require_core()?;
        core.lib.command(core.handle, &["cycle", "sub"])?;
        let tracks = Self::read_tracks(core);
        if let Ok(mut snap) = core.snapshot.lock() {
            snap.tracks = tracks.clone();
        }
        Ok(tracks)
    }

    pub fn cycle_audio(&self) -> Result<Vec<TrackInfo>, String> {
        let core = self.require_core()?;
        core.lib.command(core.handle, &["cycle", "audio"])?;
        let tracks = Self::read_tracks(core);
        if let Ok(mut snap) = core.snapshot.lock() {
            snap.tracks = tracks.clone();
        }
        Ok(tracks)
    }

    pub fn set_sub_track(&self, id: i64) -> Result<Vec<TrackInfo>, String> {
        let core = self.require_core()?;
        let val = if id <= 0 {
            "no".to_string()
        } else {
            id.to_string()
        };
        core.lib.set_property_string(core.handle, "sid", &val)?;
        let tracks = Self::read_tracks(core);
        if let Ok(mut snap) = core.snapshot.lock() {
            snap.tracks = tracks.clone();
        }
        Ok(tracks)
    }

    pub fn set_audio_track(&self, id: i64) -> Result<Vec<TrackInfo>, String> {
        let core = self.require_core()?;
        let val = if id <= 0 {
            "no".to_string()
        } else {
            id.to_string()
        };
        core.lib.set_property_string(core.handle, "aid", &val)?;
        let tracks = Self::read_tracks(core);
        if let Ok(mut snap) = core.snapshot.lock() {
            snap.tracks = tracks.clone();
        }
        Ok(tracks)
    }

    pub fn shutdown(&self) {
        if let Some(core) = &self.core {
            if core.shutting_down.swap(true, Ordering::AcqRel) {
                return;
            }
            let _ = core.lib.command(core.handle, &["quit"]);
            core.lib.wakeup(core.handle);
            if let Ok(mut guard) = self.event_thread.lock() {
                if let Some(jh) = guard.take() {
                    let _ = jh.join();
                }
            }
            core.lib.terminate_destroy(core.handle);
        }
    }
}

impl Drop for MpvPlayer {
    fn drop(&mut self) {
        self.shutdown();
    }
}
