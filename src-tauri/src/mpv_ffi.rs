use std::ffi::{c_char, c_double, c_int, c_void, CStr, CString};
use std::path::PathBuf;

use libloading::Library;

/// Opaque handle to a libmpv client instance.
#[repr(C)]
pub struct MpvHandle {
    _private: [u8; 0],
}

pub type MpvFormat = c_int;
#[allow(dead_code)]
pub const MPV_FORMAT_NONE: MpvFormat = 0;
pub const MPV_FORMAT_STRING: MpvFormat = 1;
pub const MPV_FORMAT_FLAG: MpvFormat = 3;
pub const MPV_FORMAT_INT64: MpvFormat = 4;
pub const MPV_FORMAT_DOUBLE: MpvFormat = 5;

pub type MpvEventId = c_int;
pub const MPV_EVENT_NONE: MpvEventId = 0;
pub const MPV_EVENT_SHUTDOWN: MpvEventId = 1;
pub const MPV_EVENT_START_FILE: MpvEventId = 6;
pub const MPV_EVENT_END_FILE: MpvEventId = 7;
pub const MPV_EVENT_FILE_LOADED: MpvEventId = 8;
pub const MPV_EVENT_PROPERTY_CHANGE: MpvEventId = 22;

pub const MPV_END_FILE_REASON_EOF: c_int = 0;
pub const MPV_END_FILE_REASON_ERROR: c_int = 4;

#[repr(C)]
pub struct MpvEvent {
    pub event_id: MpvEventId,
    pub error: c_int,
    pub reply_userdata: u64,
    pub data: *mut c_void,
}

#[repr(C)]
pub struct MpvEventProperty {
    pub name: *const c_char,
    pub format: MpvFormat,
    pub data: *mut c_void,
}

#[repr(C)]
pub struct MpvEventEndFile {
    pub reason: c_int,
    pub error: c_int,
    pub playlist_entry_id: i64,
    pub playlist_insert_id: i64,
    pub playlist_insert_num_entries: c_int,
}

type FnClientApiVersion = unsafe extern "C" fn() -> u64;
type FnErrorString = unsafe extern "C" fn(error: c_int) -> *const c_char;
type FnFree = unsafe extern "C" fn(data: *mut c_void);
type FnCreate = unsafe extern "C" fn() -> *mut MpvHandle;
type FnInitialize = unsafe extern "C" fn(ctx: *mut MpvHandle) -> c_int;
type FnTerminateDestroy = unsafe extern "C" fn(ctx: *mut MpvHandle);
type FnSetOption = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    name: *const c_char,
    format: MpvFormat,
    data: *mut c_void,
) -> c_int;
type FnSetOptionString = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    name: *const c_char,
    data: *const c_char,
) -> c_int;
type FnCommand =
    unsafe extern "C" fn(ctx: *mut MpvHandle, args: *mut *const c_char) -> c_int;
type FnSetProperty = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    name: *const c_char,
    format: MpvFormat,
    data: *mut c_void,
) -> c_int;
type FnSetPropertyString = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    name: *const c_char,
    data: *const c_char,
) -> c_int;
type FnGetProperty = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    name: *const c_char,
    format: MpvFormat,
    data: *mut c_void,
) -> c_int;
type FnGetPropertyString =
    unsafe extern "C" fn(ctx: *mut MpvHandle, name: *const c_char) -> *mut c_char;
type FnObserveProperty = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    reply_userdata: u64,
    name: *const c_char,
    format: MpvFormat,
) -> c_int;
type FnWaitEvent =
    unsafe extern "C" fn(ctx: *mut MpvHandle, timeout: c_double) -> *mut MpvEvent;
type FnWakeup = unsafe extern "C" fn(ctx: *mut MpvHandle);

/// Dynamically loaded `libmpv-2.dll` symbol table.
pub struct MpvLib {
    _lib: Library,
    p_client_api_version: FnClientApiVersion,
    p_error_string: FnErrorString,
    p_free: FnFree,
    p_create: FnCreate,
    p_initialize: FnInitialize,
    p_terminate_destroy: FnTerminateDestroy,
    p_set_option: FnSetOption,
    p_set_option_string: FnSetOptionString,
    p_command: FnCommand,
    p_set_property: FnSetProperty,
    p_set_property_string: FnSetPropertyString,
    p_get_property: FnGetProperty,
    p_get_property_string: FnGetPropertyString,
    p_observe_property: FnObserveProperty,
    p_wait_event: FnWaitEvent,
    p_wakeup: FnWakeup,
}

unsafe impl Send for MpvLib {}
unsafe impl Sync for MpvLib {}

fn candidate_dll_paths() -> Vec<PathBuf> {
    let mut paths = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            paths.push(exe_dir.join("libmpv-2.dll"));
            paths.push(exe_dir.join("binaries").join("libmpv-2.dll"));
            paths.push(exe_dir.join("resources").join("libmpv-2.dll"));
            // Handle cargo test binaries inside target/<profile>/deps/
            if let Some(profile_dir) = exe_dir.parent() {
                paths.push(profile_dir.join("libmpv-2.dll"));
            }
        }
    }
    paths.push(
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("binaries")
            .join("libmpv-2.dll"),
    );
    paths.push(PathBuf::from("libmpv-2.dll"));
    paths
}

unsafe fn load_sym<T: Copy>(lib: &Library, name: &[u8]) -> Result<T, String> {
    let sym = lib
        .get::<T>(name)
        .map_err(|e| format!("Failed to resolve symbol {}: {}", String::from_utf8_lossy(name), e))?;
    Ok(*sym)
}

impl MpvLib {
    /// Loads `libmpv-2.dll` from standard bundled/dev/system locations.
    pub fn load() -> Result<Self, String> {
        let mut errors = Vec::new();
        let mut loaded: Option<Library> = None;

        for candidate in candidate_dll_paths() {
            let should_try = candidate == PathBuf::from("libmpv-2.dll") || candidate.is_file();
            if !should_try {
                continue;
            }
            match unsafe { Library::new(&candidate) } {
                Ok(lib) => {
                    loaded = Some(lib);
                    break;
                }
                Err(err) => {
                    errors.push(format!("{}: {}", candidate.display(), err));
                }
            }
        }

        let lib = loaded.ok_or_else(|| {
            if errors.is_empty() {
                "libmpv-2.dll not found. Run `npm run setup:mpv` to download it into src-tauri/binaries/.".to_string()
            } else {
                format!(
                    "Unable to load libmpv-2.dll ({}). Run `npm run setup:mpv` to download it.",
                    errors.join("; ")
                )
            }
        })?;

        unsafe {
            Ok(Self {
                p_client_api_version: load_sym(&lib, b"mpv_client_api_version\0")?,
                p_error_string: load_sym(&lib, b"mpv_error_string\0")?,
                p_free: load_sym(&lib, b"mpv_free\0")?,
                p_create: load_sym(&lib, b"mpv_create\0")?,
                p_initialize: load_sym(&lib, b"mpv_initialize\0")?,
                p_terminate_destroy: load_sym(&lib, b"mpv_terminate_destroy\0")?,
                p_set_option: load_sym(&lib, b"mpv_set_option\0")?,
                p_set_option_string: load_sym(&lib, b"mpv_set_option_string\0")?,
                p_command: load_sym(&lib, b"mpv_command\0")?,
                p_set_property: load_sym(&lib, b"mpv_set_property\0")?,
                p_set_property_string: load_sym(&lib, b"mpv_set_property_string\0")?,
                p_get_property: load_sym(&lib, b"mpv_get_property\0")?,
                p_get_property_string: load_sym(&lib, b"mpv_get_property_string\0")?,
                p_observe_property: load_sym(&lib, b"mpv_observe_property\0")?,
                p_wait_event: load_sym(&lib, b"mpv_wait_event\0")?,
                p_wakeup: load_sym(&lib, b"mpv_wakeup\0")?,
                _lib: lib,
            })
        }
    }

    pub fn client_api_version(&self) -> u64 {
        unsafe { (self.p_client_api_version)() }
    }

    pub fn error_string(&self, err: c_int) -> String {
        unsafe {
            let ptr = (self.p_error_string)(err);
            if ptr.is_null() {
                format!("mpv error {err}")
            } else {
                CStr::from_ptr(ptr).to_string_lossy().into_owned()
            }
        }
    }

    fn check(&self, code: c_int, context: &str) -> Result<(), String> {
        if code < 0 {
            Err(format!("{context}: {}", self.error_string(code)))
        } else {
            Ok(())
        }
    }

    pub fn create(&self) -> Result<*mut MpvHandle, String> {
        let handle = unsafe { (self.p_create)() };
        if handle.is_null() {
            Err("mpv_create returned null".to_string())
        } else {
            Ok(handle)
        }
    }

    pub fn initialize(&self, handle: *mut MpvHandle) -> Result<(), String> {
        let rc = unsafe { (self.p_initialize)(handle) };
        self.check(rc, "mpv_initialize")
    }

    pub fn terminate_destroy(&self, handle: *mut MpvHandle) {
        if !handle.is_null() {
            unsafe { (self.p_terminate_destroy)(handle) };
        }
    }

    pub fn set_option_i64(
        &self,
        handle: *mut MpvHandle,
        name: &str,
        mut value: i64,
    ) -> Result<(), String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let rc = unsafe {
            (self.p_set_option)(
                handle,
                c_name.as_ptr(),
                MPV_FORMAT_INT64,
                (&mut value as *mut i64).cast::<c_void>(),
            )
        };
        self.check(rc, &format!("set_option_i64({name})"))
    }

    pub fn set_option_string(
        &self,
        handle: *mut MpvHandle,
        name: &str,
        value: &str,
    ) -> Result<(), String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let c_val = CString::new(value).map_err(|e| e.to_string())?;
        let rc = unsafe { (self.p_set_option_string)(handle, c_name.as_ptr(), c_val.as_ptr()) };
        self.check(rc, &format!("set_option_string({name})"))
    }

    pub fn command(&self, handle: *mut MpvHandle, args: &[&str]) -> Result<(), String> {
        let c_args: Vec<CString> = args
            .iter()
            .map(|a| CString::new(*a).map_err(|e| e.to_string()))
            .collect::<Result<Vec<_>, _>>()?;
        let mut ptrs: Vec<*const c_char> = c_args.iter().map(|s| s.as_ptr()).collect();
        ptrs.push(std::ptr::null());
        let rc = unsafe { (self.p_command)(handle, ptrs.as_mut_ptr()) };
        self.check(rc, &format!("command({})", args.join(" ")))
    }

    pub fn set_property_f64(
        &self,
        handle: *mut MpvHandle,
        name: &str,
        mut value: f64,
    ) -> Result<(), String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let rc = unsafe {
            (self.p_set_property)(
                handle,
                c_name.as_ptr(),
                MPV_FORMAT_DOUBLE,
                (&mut value as *mut f64).cast::<c_void>(),
            )
        };
        self.check(rc, &format!("set_property_f64({name})"))
    }

    pub fn set_property_bool(
        &self,
        handle: *mut MpvHandle,
        name: &str,
        value: bool,
    ) -> Result<(), String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let mut flag: c_int = if value { 1 } else { 0 };
        let rc = unsafe {
            (self.p_set_property)(
                handle,
                c_name.as_ptr(),
                MPV_FORMAT_FLAG,
                (&mut flag as *mut c_int).cast::<c_void>(),
            )
        };
        self.check(rc, &format!("set_property_bool({name})"))
    }

    pub fn set_property_string(
        &self,
        handle: *mut MpvHandle,
        name: &str,
        value: &str,
    ) -> Result<(), String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let c_val = CString::new(value).map_err(|e| e.to_string())?;
        let rc = unsafe { (self.p_set_property_string)(handle, c_name.as_ptr(), c_val.as_ptr()) };
        self.check(rc, &format!("set_property_string({name})"))
    }

    pub fn get_property_f64(&self, handle: *mut MpvHandle, name: &str) -> Result<f64, String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let mut out: f64 = 0.0;
        let rc = unsafe {
            (self.p_get_property)(
                handle,
                c_name.as_ptr(),
                MPV_FORMAT_DOUBLE,
                (&mut out as *mut f64).cast::<c_void>(),
            )
        };
        self.check(rc, &format!("get_property_f64({name})"))?;
        Ok(out)
    }

    pub fn get_property_bool(&self, handle: *mut MpvHandle, name: &str) -> Result<bool, String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let mut out: c_int = 0;
        let rc = unsafe {
            (self.p_get_property)(
                handle,
                c_name.as_ptr(),
                MPV_FORMAT_FLAG,
                (&mut out as *mut c_int).cast::<c_void>(),
            )
        };
        self.check(rc, &format!("get_property_bool({name})"))?;
        Ok(out != 0)
    }

    pub fn get_property_string(&self, handle: *mut MpvHandle, name: &str) -> Result<String, String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let ptr = unsafe { (self.p_get_property_string)(handle, c_name.as_ptr()) };
        if ptr.is_null() {
            return Err(format!("get_property_string({name}) returned null"));
        }
        let result = unsafe { CStr::from_ptr(ptr).to_string_lossy().into_owned() };
        unsafe { (self.p_free)(ptr.cast::<c_void>()) };
        Ok(result)
    }

    pub fn observe_property(
        &self,
        handle: *mut MpvHandle,
        userdata: u64,
        name: &str,
        format: MpvFormat,
    ) -> Result<(), String> {
        let c_name = CString::new(name).map_err(|e| e.to_string())?;
        let rc = unsafe { (self.p_observe_property)(handle, userdata, c_name.as_ptr(), format) };
        self.check(rc, &format!("observe_property({name})"))
    }

    pub fn wait_event(&self, handle: *mut MpvHandle, timeout_secs: f64) -> *mut MpvEvent {
        unsafe { (self.p_wait_event)(handle, timeout_secs) }
    }

    pub fn wakeup(&self, handle: *mut MpvHandle) {
        if !handle.is_null() {
            unsafe { (self.p_wakeup)(handle) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loads_libmpv_and_creates_handle() {
        let lib = MpvLib::load().expect("libmpv-2.dll should load in test environment");
        let version = lib.client_api_version();
        assert!(version >= (2 << 16), "Expected libmpv API >= 2.0, got {version:#x}");

        let handle = lib.create().expect("mpv_create should succeed");
        lib.set_option_string(handle, "vo", "null").ok();
        lib.set_option_string(handle, "ao", "null").ok();
        lib.initialize(handle).expect("mpv_initialize should succeed");
        lib.terminate_destroy(handle);
    }
}
