mod mpv_ffi;
mod mpv_player;
#[cfg(target_os = "windows")]
mod win32_host;

use std::path::Path;

use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow, WindowEvent};

use crate::mpv_player::{MpvPlayer, PlayerSnapshot, TrackInfo};

struct HostWindowState {
    #[cfg(target_os = "windows")]
    main_hwnd: isize,
    #[cfg(target_os = "windows")]
    host_hwnd: isize,
}

fn find_media_arg<'a, I>(args: I) -> Option<String>
where
    I: IntoIterator<Item = &'a str>,
{
    for arg in args {
        if arg.starts_with('-') || arg.trim().is_empty() {
            continue;
        }
        let path = Path::new(arg);
        if path.is_file() {
            return Some(arg.to_string());
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn get_window_hwnd(window: &WebviewWindow) -> Result<isize, String> {
    let handle = window
        .window_handle()
        .map_err(|e| format!("Failed to get window handle: {e}"))?;
    match handle.as_raw() {
        RawWindowHandle::Win32(win32) => Ok(win32.hwnd.get()),
        _ => Err("Expected a Win32 window handle on Windows".to_string()),
    }
}

#[tauri::command]
fn load_file(
    state: State<'_, MpvPlayer>,
    host_state: State<'_, HostWindowState>,
    path: String,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    win32_host::sync_host_window(host_state.main_hwnd, host_state.host_hwnd);
    #[cfg(not(target_os = "windows"))]
    let _ = host_state;
    state.load_file(&path)
}

#[tauri::command]
fn toggle_pause(state: State<'_, MpvPlayer>) -> Result<bool, String> {
    state.toggle_pause()
}

#[tauri::command]
fn seek(
    state: State<'_, MpvPlayer>,
    value: f64,
    relative: Option<bool>,
    exact: Option<bool>,
) -> Result<(), String> {
    state.seek(value, relative.unwrap_or(false), exact.unwrap_or(false))
}

#[tauri::command]
fn set_volume(state: State<'_, MpvPlayer>, volume: f64) -> Result<(), String> {
    state.set_volume(volume)
}

#[tauri::command]
fn toggle_mute(state: State<'_, MpvPlayer>) -> Result<bool, String> {
    state.toggle_mute()
}

#[tauri::command]
fn set_speed(state: State<'_, MpvPlayer>, speed: f64) -> Result<(), String> {
    state.set_speed(speed)
}

#[tauri::command]
fn cycle_sub(state: State<'_, MpvPlayer>) -> Result<Vec<TrackInfo>, String> {
    state.cycle_sub()
}

#[tauri::command]
fn cycle_audio(state: State<'_, MpvPlayer>) -> Result<Vec<TrackInfo>, String> {
    state.cycle_audio()
}

#[tauri::command]
fn set_sub_track(state: State<'_, MpvPlayer>, id: i64) -> Result<Vec<TrackInfo>, String> {
    state.set_sub_track(id)
}

#[tauri::command]
fn set_audio_track(state: State<'_, MpvPlayer>, id: i64) -> Result<Vec<TrackInfo>, String> {
    state.set_audio_track(id)
}

#[tauri::command]
fn get_player_state(state: State<'_, MpvPlayer>) -> PlayerSnapshot {
    state.snapshot()
}

#[tauri::command]
fn get_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Only https:// URLs are allowed".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;
        use std::ptr;
        use windows_sys::Win32::UI::Shell::ShellExecuteW;

        let op: Vec<u16> = std::ffi::OsStr::new("open").encode_wide().chain(Some(0)).collect();
        let target: Vec<u16> = std::ffi::OsStr::new(&url).encode_wide().chain(Some(0)).collect();
        let res = unsafe { ShellExecuteW(ptr::null_mut(), op.as_ptr(), target.as_ptr(), ptr::null(), ptr::null(), 1) };
        if (res as isize) <= 32 {
            return Err("Failed to launch browser".to_string());
        }
        return Ok(());
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = url;
        Err("Unsupported platform".to_string())
    }
}

fn handle_second_instance(app: &AppHandle, argv: Vec<String>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let refs: Vec<&str> = argv.iter().skip(1).map(String::as_str).collect();
    if let Some(file_path) = find_media_arg(refs) {
        if let Some(player) = app.try_state::<MpvPlayer>() {
            if player.load_file(&file_path).is_ok() {
                let _ = app.emit("app://open-file", file_path);
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            handle_second_instance(app, argv);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let main_window = app
                .get_webview_window("main")
                .ok_or_else(|| "Main window not found".to_string())?;

            #[cfg(target_os = "windows")]
            let (main_hwnd, host_hwnd) = {
                let main_hwnd = get_window_hwnd(&main_window)?;
                let host_hwnd = win32_host::create_host_window(main_hwnd)?;
                (main_hwnd, host_hwnd)
            };

            #[cfg(not(target_os = "windows"))]
            let host_hwnd: isize = 0;

            app.manage(HostWindowState {
                #[cfg(target_os = "windows")]
                main_hwnd,
                #[cfg(target_os = "windows")]
                host_hwnd,
            });

            let player = MpvPlayer::new(app.handle().clone(), host_hwnd);

            let startup_args: Vec<String> = std::env::args().skip(1).collect();
            let startup_refs: Vec<&str> = startup_args.iter().map(String::as_str).collect();
            if let Some(file_path) = find_media_arg(startup_refs) {
                let _ = player.load_file(&file_path);
            }

            app.manage(player);
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            match event {
                WindowEvent::Moved(_) | WindowEvent::Resized(_) | WindowEvent::Focused(true) => {
                    #[cfg(target_os = "windows")]
                    if let Some(host_state) = window.try_state::<HostWindowState>() {
                        win32_host::sync_host_window(host_state.main_hwnd, host_state.host_hwnd);
                    }
                }
                WindowEvent::Destroyed => {
                    if let Some(player) = window.try_state::<MpvPlayer>() {
                        player.shutdown();
                    }
                    #[cfg(target_os = "windows")]
                    if let Some(host_state) = window.try_state::<HostWindowState>() {
                        win32_host::destroy_host_window(host_state.host_hwnd);
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            load_file,
            toggle_pause,
            seek,
            set_volume,
            toggle_mute,
            set_speed,
            cycle_sub,
            cycle_audio,
            set_sub_track,
            set_audio_track,
            get_player_state,
            get_app_version,
            open_external_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running Lumen");
}
