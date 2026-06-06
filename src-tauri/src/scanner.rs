use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::SystemTime;

use tauri::Emitter;
use walkdir::WalkDir;

use crate::models::*;

/// Internal description of a junk category, resolved against the current
/// machine's environment.
struct CategoryDef {
    id: &'static str,
    name: &'static str,
    description: &'static str,
    group: &'static str,
    paths: Vec<PathBuf>,
    safe: bool,
}

fn env_path(name: &str) -> Option<PathBuf> {
    std::env::var(name).ok().map(PathBuf::from)
}

fn local_app_data() -> PathBuf {
    env_path("LOCALAPPDATA").unwrap_or_else(|| PathBuf::from("C:\\Users\\Default\\AppData\\Local"))
}

/// Chromium-based browsers keep per-profile cache directories under
/// `<base>\User Data\<Profile>\(Cache|Code Cache|GPUCache)`.
fn chromium_cache_dirs(base: &Path) -> Vec<PathBuf> {
    let user_data = base.join("User Data");
    let mut out = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&user_data) {
        for entry in entries.flatten() {
            let profile = entry.path();
            if !profile.is_dir() {
                continue;
            }
            let name = profile
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default();
            if name == "Default" || name.starts_with("Profile") || name == "Guest Profile" {
                for sub in ["Cache", "Code Cache", "GPUCache", "DawnGraphiteCache", "DawnWebGPUCache"] {
                    let p = profile.join(sub);
                    if p.exists() {
                        out.push(p);
                    }
                }
            }
        }
    }
    out
}

fn firefox_cache_dirs(lad: &Path) -> Vec<PathBuf> {
    let profiles = lad.join("Mozilla\\Firefox\\Profiles");
    let mut out = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&profiles) {
        for entry in entries.flatten() {
            let cache2 = entry.path().join("cache2");
            if cache2.exists() {
                out.push(cache2);
            }
        }
    }
    out
}

#[allow(clippy::vec_init_then_push)]
fn build_categories() -> Vec<CategoryDef> {
    let lad = local_app_data();
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("C:\\Users\\Default"));
    let temp = env_path("TEMP").unwrap_or_else(|| lad.join("Temp"));

    let mut cats: Vec<CategoryDef> = Vec::new();

    // ---------------------------------------------------------------- system
    cats.push(CategoryDef {
        id: "user_temp",
        name: "用户临时文件",
        description: "应用运行时产生的临时文件",
        group: "system",
        paths: vec![temp],
        safe: true,
    });
    cats.push(CategoryDef {
        id: "windows_temp",
        name: "系统临时文件",
        description: "Windows 系统临时目录",
        group: "system",
        paths: vec![PathBuf::from("C:\\Windows\\Temp")],
        safe: true,
    });
    cats.push(CategoryDef {
        id: "windows_update",
        name: "Windows 更新缓存",
        description: "已下载的系统更新安装包（需管理员权限）",
        group: "system",
        paths: vec![PathBuf::from("C:\\Windows\\SoftwareDistribution\\Download")],
        safe: true,
    });
    cats.push(CategoryDef {
        id: "delivery_optimization",
        name: "更新分发缓存",
        description: "Windows 传递优化缓存文件",
        group: "system",
        paths: vec![PathBuf::from("C:\\Windows\\SoftwareDistribution\\DeliveryOptimization")],
        safe: true,
    });
    cats.push(CategoryDef {
        id: "thumbnail_cache",
        name: "缩略图缓存",
        description: "资源管理器缩略图与图标缓存",
        group: "system",
        paths: vec![lad.join("Microsoft\\Windows\\Explorer")],
        safe: true,
    });
    cats.push(CategoryDef {
        id: "windows_logs",
        name: "系统日志",
        description: "Windows 运行日志文件",
        group: "system",
        paths: vec![PathBuf::from("C:\\Windows\\Logs")],
        safe: true,
    });
    cats.push(CategoryDef {
        id: "crash_dumps",
        name: "崩溃转储",
        description: "应用程序崩溃产生的转储文件",
        group: "system",
        paths: vec![lad.join("CrashDumps")],
        safe: true,
    });

    // ----------------------------------------------------------- application
    let chrome = chromium_cache_dirs(&lad.join("Google\\Chrome"));
    if !chrome.is_empty() {
        cats.push(CategoryDef {
            id: "chrome_cache",
            name: "Chrome 缓存",
            description: "Google Chrome 浏览器缓存",
            group: "application",
            paths: chrome,
            safe: true,
        });
    }
    let edge = chromium_cache_dirs(&lad.join("Microsoft\\Edge"));
    if !edge.is_empty() {
        cats.push(CategoryDef {
            id: "edge_cache",
            name: "Edge 缓存",
            description: "Microsoft Edge 浏览器缓存",
            group: "application",
            paths: edge,
            safe: true,
        });
    }
    let brave = chromium_cache_dirs(&lad.join("BraveSoftware\\Brave-Browser"));
    if !brave.is_empty() {
        cats.push(CategoryDef {
            id: "brave_cache",
            name: "Brave 缓存",
            description: "Brave 浏览器缓存",
            group: "application",
            paths: brave,
            safe: true,
        });
    }
    let firefox = firefox_cache_dirs(&lad);
    if !firefox.is_empty() {
        cats.push(CategoryDef {
            id: "firefox_cache",
            name: "Firefox 缓存",
            description: "Mozilla Firefox 浏览器缓存",
            group: "application",
            paths: firefox,
            safe: true,
        });
    }

    // ------------------------------------------------------------- developer
    let dev: &[(&'static str, &'static str, &'static str, PathBuf)] = &[
        (
            "npm_cache",
            "npm 缓存",
            "Node.js 包管理器下载缓存",
            lad.join("npm-cache"),
        ),
        (
            "yarn_cache",
            "Yarn 缓存",
            "Yarn 包管理器缓存",
            lad.join("Yarn\\Cache"),
        ),
        (
            "pnpm_store",
            "pnpm 存储",
            "pnpm 全局存储缓存",
            lad.join("pnpm\\store"),
        ),
        (
            "pip_cache",
            "pip 缓存",
            "Python 包管理器下载缓存",
            lad.join("pip\\Cache"),
        ),
        (
            "cargo_cache",
            "Cargo 缓存",
            "Rust 包注册表下载缓存",
            home.join(".cargo\\registry\\cache"),
        ),
        (
            "gradle_cache",
            "Gradle 缓存",
            "Java / Android 构建缓存",
            home.join(".gradle\\caches"),
        ),
        (
            "nuget_cache",
            "NuGet 缓存",
            ".NET 包管理器缓存",
            home.join(".nuget\\packages"),
        ),
        (
            "go_cache",
            "Go 构建缓存",
            "Go 编译器构建缓存",
            lad.join("go-build"),
        ),
        (
            "vscode_cache",
            "VS Code 缓存",
            "Visual Studio Code 缓存数据",
            env_path("APPDATA")
                .unwrap_or_else(|| lad.clone())
                .join("Code\\Cache"),
        ),
    ];
    for (id, name, desc, path) in dev {
        if path.exists() {
            cats.push(CategoryDef {
                id,
                name,
                description: desc,
                group: "developer",
                paths: vec![path.clone()],
                safe: false, // dev caches re-download on demand but cost time; opt-in
            });
        }
    }

    cats
}

/// Sum the size and file count of a directory tree. Symlinks are not followed
/// to avoid cycles and accidental traversal outside the intended root.
fn dir_size(path: &Path, cancel: &AtomicBool) -> (u64, u64) {
    let mut size = 0u64;
    let mut count = 0u64;
    for entry in WalkDir::new(path)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if cancel.load(Ordering::Relaxed) {
            break;
        }
        if entry.file_type().is_file() {
            if let Ok(meta) = entry.metadata() {
                size += meta.len();
                count += 1;
            }
        }
    }
    (size, count)
}

pub fn scan_all(app: &tauri::AppHandle, cancel: Arc<AtomicBool>) -> Result<ScanResult, String> {
    let defs = build_categories();
    let total = defs.len();
    let mut categories = Vec::new();

    for (index, def) in defs.iter().enumerate() {
        if cancel.load(Ordering::Relaxed) {
            break;
        }

        let _ = app.emit(
            "scan-progress",
            ScanProgress {
                category_name: def.name.to_string(),
                status: "scanning".into(),
                current_size: 0,
                index,
                total,
            },
        );

        let mut cat_size = 0u64;
        let mut cat_count = 0u64;
        let mut items = Vec::new();

        for path in &def.paths {
            if !path.exists() {
                continue;
            }
            if path.is_file() {
                if let Ok(meta) = path.metadata() {
                    cat_size += meta.len();
                    cat_count += 1;
                    items.push(ScanItem {
                        path: path.to_string_lossy().to_string(),
                        size: meta.len(),
                        is_dir: false,
                    });
                }
            } else {
                let (s, c) = dir_size(path, &cancel);
                cat_size += s;
                cat_count += c;
                items.push(ScanItem {
                    path: path.to_string_lossy().to_string(),
                    size: s,
                    is_dir: true,
                });
            }
        }

        let _ = app.emit(
            "scan-progress",
            ScanProgress {
                category_name: def.name.to_string(),
                status: "done".into(),
                current_size: cat_size,
                index,
                total,
            },
        );

        if cat_size > 0 {
            categories.push(ScanCategory {
                id: def.id.to_string(),
                name: def.name.to_string(),
                description: def.description.to_string(),
                group: def.group.to_string(),
                size: cat_size,
                file_count: cat_count,
                items,
                safe_to_clean: def.safe,
            });
        }
    }

    let total_size = categories.iter().map(|c| c.size).sum();
    let total_files = categories.iter().map(|c| c.file_count).sum();

    Ok(ScanResult {
        categories,
        total_size,
        total_files,
    })
}

pub fn scan_large_files(
    dir: &str,
    threshold_mb: u64,
    cancel: Arc<AtomicBool>,
) -> Result<Vec<LargeFile>, String> {
    let root = Path::new(dir);
    if !root.exists() {
        return Err(format!("目录不存在: {}", dir));
    }
    let threshold = threshold_mb.saturating_mul(1024 * 1024);
    let mut files = Vec::new();

    for entry in WalkDir::new(root)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if cancel.load(Ordering::Relaxed) {
            break;
        }
        if !entry.file_type().is_file() {
            continue;
        }
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        if meta.len() < threshold {
            continue;
        }
        let modified = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let extension = entry
            .path()
            .extension()
            .map(|e| e.to_string_lossy().to_string())
            .unwrap_or_default();
        files.push(LargeFile {
            path: entry.path().to_string_lossy().to_string(),
            size: meta.len(),
            modified,
            extension,
        });
    }

    files.sort_by_key(|f| std::cmp::Reverse(f.size));
    files.truncate(200);
    Ok(files)
}
