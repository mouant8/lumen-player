#![cfg(target_os = "windows")]

use std::ffi::c_void;
use std::ptr::{null, null_mut};
use std::sync::Once;

use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{ClientToScreen, GetStockObject, BLACK_BRUSH, HBRUSH};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, GetClientRect, IsIconic, IsWindowVisible,
    RegisterClassExW, SetWindowPos, ShowWindow, CS_HREDRAW, CS_VREDRAW, SWP_NOACTIVATE,
    SWP_SHOWWINDOW, SW_HIDE, WNDCLASSEXW, WS_CLIPCHILDREN, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    WS_POPUP,
};

static REGISTER_CLASS: Once = Once::new();

fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

unsafe extern "system" fn host_wnd_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    DefWindowProcW(hwnd, msg, wparam, lparam)
}

/// Computes the exact screen-space rectangle of `main_hwnd`'s client area in physical pixels.
unsafe fn client_screen_rect(main_hwnd: HWND) -> (i32, i32, i32, i32) {
    let mut rect = RECT {
        left: 0,
        top: 0,
        right: 1280,
        bottom: 720,
    };
    let _ = GetClientRect(main_hwnd, &mut rect);
    let mut origin = POINT {
        x: rect.left,
        y: rect.top,
    };
    let _ = ClientToScreen(main_hwnd, &mut origin);
    let width = (rect.right - rect.left).max(1);
    let height = (rect.bottom - rect.top).max(1);
    (origin.x, origin.y, width, height)
}

/// Creates a dedicated borderless Win32 backdrop window positioned directly behind `main_hwnd`.
///
/// On Windows, WebView2 runs in a child HWND that occludes sibling child HWNDs inside the same
/// parent window even when `transparent: true` is set. Hosting `libmpv` (`wid`) in a synced,
/// non-activating `WS_POPUP | WS_EX_TOOLWINDOW` window placed immediately below `main_hwnd` in
/// Z-order lets `libmpv` render hardware-accelerated video cleanly through the transparent WebView2
/// layer while the Tauri UI captures all mouse, keyboard, and drag-and-drop input.
pub fn create_host_window(main_hwnd: isize) -> Result<isize, String> {
    if main_hwnd == 0 {
        return Err("Main HWND is null".to_string());
    }

    let main = main_hwnd as HWND;
    let class_name = to_wide("LumenMpvHostWindow");

    unsafe {
        let hinstance = GetModuleHandleW(null());

        REGISTER_CLASS.call_once(|| {
            let wc = WNDCLASSEXW {
                cbSize: std::mem::size_of::<WNDCLASSEXW>() as u32,
                style: CS_HREDRAW | CS_VREDRAW,
                lpfnWndProc: Some(host_wnd_proc),
                cbClsExtra: 0,
                cbWndExtra: 0,
                hInstance: hinstance,
                hIcon: null_mut(),
                hCursor: null_mut(),
                hbrBackground: GetStockObject(BLACK_BRUSH) as HBRUSH,
                lpszMenuName: null(),
                lpszClassName: class_name.as_ptr(),
                hIconSm: null_mut(),
            };
            RegisterClassExW(&wc);
        });

        let (x, y, width, height) = client_screen_rect(main);
        let window_title = to_wide("LumenVideoSurface");

        let host_hwnd = CreateWindowExW(
            WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
            class_name.as_ptr(),
            window_title.as_ptr(),
            WS_POPUP | WS_CLIPCHILDREN,
            x,
            y,
            width,
            height,
            null_mut(),
            null_mut(),
            hinstance,
            null::<c_void>(),
        );

        if host_hwnd.is_null() {
            return Err("Failed to create Win32 backdrop window for libmpv".to_string());
        }

        let host_isize = host_hwnd as isize;
        sync_host_window(main_hwnd, host_isize);
        Ok(host_isize)
    }
}

/// Synchronizes the video backdrop window's bounds and Z-order directly behind `main_hwnd`.
pub fn sync_host_window(main_hwnd: isize, host_hwnd: isize) {
    if main_hwnd == 0 || host_hwnd == 0 {
        return;
    }

    let main = main_hwnd as HWND;
    let host = host_hwnd as HWND;

    unsafe {
        if IsIconic(main) != 0 || IsWindowVisible(main) == 0 {
            ShowWindow(host, SW_HIDE);
            return;
        }

        let (x, y, width, height) = client_screen_rect(main);
        SetWindowPos(
            host,
            main,
            x,
            y,
            width,
            height,
            SWP_NOACTIVATE | SWP_SHOWWINDOW,
        );
    }
}

/// Destroys the Win32 video backdrop window on app shutdown.
pub fn destroy_host_window(host_hwnd: isize) {
    if host_hwnd != 0 {
        unsafe {
            let _ = DestroyWindow(host_hwnd as HWND);
        }
    }
}
