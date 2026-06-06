use std::path::{Path, PathBuf};

use walkdir::WalkDir;

use crate::models::*;

/// Whitelist of roots under which junk cleaning is permitted. Any path passed
/// to [`clean_selected`] must live under one of these roots; this prevents a
/// malformed or malicious request from deleting user documents or core OS
/// files even if a path slips through the UI.
fn allowed_roots() -> Vec<PathBuf> {
    let lad = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_default();
    let appdata = std::env::var("APPDATA").map(PathBuf::from).unwrap_or_default();
    let temp = std::env::var("TEMP").map(PathBuf::from).unwrap_or_default();
    let home = dirs::home_dir().unwrap_or_default();

    let mut roots = vec![
        temp,
        PathBuf::from("C:\\Windows\\Temp"),
        PathBuf::from("C:\\Windows\\SoftwareDistribution\\Download"),
        PathBuf::from("C:\\Windows\\SoftwareDistribution\\DeliveryOptimization"),
        PathBuf::from("C:\\Windows\\Logs"),
        lad.join("CrashDumps"),
        lad.join("Microsoft\\Windows\\Explorer"),
        lad.join("Google\\Chrome\\User Data"),
        lad.join("Microsoft\\Edge\\User Data"),
        lad.join("BraveSoftware\\Brave-Browser\\User Data"),
        lad.join("Mozilla\\Firefox\\Profiles"),
        lad.join("npm-cache"),
        lad.join("Yarn\\Cache"),
        lad.join("pnpm\\store"),
        lad.join("pip\\Cache"),
        lad.join("go-build"),
        appdata.join("Code\\Cache"),
        home.join(".cargo\\registry\\cache"),
        home.join(".gradle\\caches"),
        home.join(".nuget\\packages"),
    ];
    roots.retain(|p| !p.as_os_str().is_empty());
    roots
}

fn is_allowed(path: &Path) -> bool {
    let target = path.to_string_lossy().to_lowercase();
    allowed_roots().iter().any(|root| {
        let root = root.to_string_lossy().to_lowercase();
        !root.is_empty() && target.starts_with(&root)
    })
}

fn measure(path: &Path) -> (u64, u64) {
    let mut size = 0;
    let mut count = 0;
    for entry in WalkDir::new(path)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if entry.file_type().is_file() {
            if let Ok(meta) = entry.metadata() {
                size += meta.len();
                count += 1;
            }
        }
    }
    (size, count)
}

/// Delete the *contents* of a directory but keep the directory itself, so the
/// owning application can recreate its cache structure without issues. Files
/// that are locked / in use are skipped and reported instead of aborting.
fn clean_dir_contents(dir: &Path) -> (u64, u64, Vec<String>) {
    let mut size = 0u64;
    let mut count = 0u64;
    let mut errors = Vec::new();

    let entries = match std::fs::read_dir(dir) {
        Ok(e) => e,
        Err(e) => {
            errors.push(format!("{}: {}", dir.display(), e));
            return (size, count, errors);
        }
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let is_dir = path.is_dir();
        if is_dir {
            let (s, c) = measure(&path);
            match std::fs::remove_dir_all(&path) {
                Ok(_) => {
                    size += s;
                    count += c;
                }
                Err(e) => errors.push(format!("{}: {}", path.display(), e)),
            }
        } else if let Ok(meta) = path.metadata() {
            let s = meta.len();
            match std::fs::remove_file(&path) {
                Ok(_) => {
                    size += s;
                    count += 1;
                }
                Err(e) => errors.push(format!("{}: {}", path.display(), e)),
            }
        }
    }

    (size, count, errors)
}

pub fn clean_selected(paths: Vec<String>) -> CleanResult {
    let mut cleaned_size = 0u64;
    let mut cleaned_files = 0u64;
    let mut errors = Vec::new();

    for raw in &paths {
        let path = Path::new(raw);
        if !path.exists() {
            continue;
        }
        if !is_allowed(path) {
            errors.push(format!("已拦截受保护路径: {}", raw));
            continue;
        }

        if path.is_dir() {
            let (s, c, errs) = clean_dir_contents(path);
            cleaned_size += s;
            cleaned_files += c;
            errors.extend(errs);
        } else if let Ok(meta) = path.metadata() {
            let s = meta.len();
            match std::fs::remove_file(path) {
                Ok(_) => {
                    cleaned_size += s;
                    cleaned_files += 1;
                }
                Err(e) => errors.push(format!("{}: {}", raw, e)),
            }
        }
    }

    CleanResult {
        cleaned_size,
        cleaned_files,
        errors,
    }
}

/// Delete user-selected individual files (used by the large-file view). The
/// user explicitly chose these, so no whitelist applies, but we still refuse
/// to delete directories here.
pub fn delete_files(paths: Vec<String>) -> CleanResult {
    let mut cleaned_size = 0u64;
    let mut cleaned_files = 0u64;
    let mut errors = Vec::new();

    for raw in &paths {
        let path = Path::new(raw);
        if !path.exists() {
            continue;
        }
        if !path.is_file() {
            errors.push(format!("{}: 不是文件", raw));
            continue;
        }
        match path.metadata() {
            Ok(meta) => {
                let s = meta.len();
                match std::fs::remove_file(path) {
                    Ok(_) => {
                        cleaned_size += s;
                        cleaned_files += 1;
                    }
                    Err(e) => errors.push(format!("{}: {}", raw, e)),
                }
            }
            Err(e) => errors.push(format!("{}: {}", raw, e)),
        }
    }

    CleanResult {
        cleaned_size,
        cleaned_files,
        errors,
    }
}
