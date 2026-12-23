use std::env;
use std::fs;
use std::path::{Path, PathBuf};

fn find_target_profile_dir(out_dir: &Path) -> Option<PathBuf> {
    // OUT_DIR looks like: .../target/<profile>/build/<crate>-<hash>/out
    let mut cur = Some(out_dir);
    while let Some(dir) = cur {
        if dir.file_name().and_then(|n| n.to_str()) == Some("build") {
            return dir.parent().map(Path::to_path_buf);
        }
        cur = dir.parent();
    }
    None
}

fn main() {
    println!("cargo:rerun-if-changed=binaries/libmpv-2.dll");

    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap_or_default());
    let dll_src = manifest_dir.join("binaries").join("libmpv-2.dll");

    if dll_src.is_file() {
        if let Ok(out_dir) = env::var("OUT_DIR") {
            if let Some(profile_dir) = find_target_profile_dir(Path::new(&out_dir)) {
                let dll_dst = profile_dir.join("libmpv-2.dll");
                if let Err(err) = fs::copy(&dll_src, &dll_dst) {
                    println!(
                        "cargo:warning=Failed to copy libmpv-2.dll to {}: {}",
                        dll_dst.display(),
                        err
                    );
                }
            }
        }
    } else {
        println!(
            "cargo:warning=libmpv-2.dll not found at {}. Run `npm run setup:mpv` before launching.",
            dll_src.display()
        );
    }

    tauri_build::build();
}
