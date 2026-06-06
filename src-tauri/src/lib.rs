mod cleaner;
mod models;
mod scanner;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use models::*;

/// Shared cancellation flag so the UI can abort a long-running scan.
#[derive(Default)]
struct ScanState {
    cancel: Arc<AtomicBool>,
}

#[tauri::command]
async fn start_scan(
    app: tauri::AppHandle,
    state: tauri::State<'_, ScanState>,
) -> Result<ScanResult, String> {
    let cancel = state.cancel.clone();
    cancel.store(false, Ordering::Relaxed);
    let app = app.clone();
    // Run the (blocking) filesystem walk off the async runtime so the UI thread
    // and event loop stay responsive.
    tauri::async_runtime::spawn_blocking(move || scanner::scan_all(&app, cancel))
        .await
        .map_err(|e| format!("扫描任务失败: {e}"))?
}

#[tauri::command]
async fn scan_large_files(
    dir: String,
    threshold_mb: u64,
    state: tauri::State<'_, ScanState>,
) -> Result<Vec<LargeFile>, String> {
    let cancel = state.cancel.clone();
    cancel.store(false, Ordering::Relaxed);
    tauri::async_runtime::spawn_blocking(move || {
        scanner::scan_large_files(&dir, threshold_mb, cancel)
    })
    .await
    .map_err(|e| format!("扫描任务失败: {e}"))?
}

#[tauri::command]
fn cancel_scan(state: tauri::State<'_, ScanState>) {
    state.cancel.store(true, Ordering::Relaxed);
}

#[tauri::command]
async fn clean_selected(paths: Vec<String>) -> Result<CleanResult, String> {
    tauri::async_runtime::spawn_blocking(move || cleaner::clean_selected(paths))
        .await
        .map_err(|e| format!("清理任务失败: {e}"))
}

#[tauri::command]
async fn delete_files(paths: Vec<String>) -> Result<CleanResult, String> {
    tauri::async_runtime::spawn_blocking(move || cleaner::delete_files(paths))
        .await
        .map_err(|e| format!("删除任务失败: {e}"))
}

#[tauri::command]
fn get_disk_info() -> Result<DiskInfo, String> {
    #[allow(non_snake_case)]
    #[derive(serde::Deserialize)]
    struct Query {
        Size: Option<u64>,
        FreeSpace: Option<u64>,
    }

    let output = std::process::Command::new("powershell")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Get-CimInstance Win32_LogicalDisk -Filter \"DeviceID='C:'\" | Select-Object Size,FreeSpace | ConvertTo-Json",
        ])
        .output()
        .map_err(|e| format!("获取磁盘信息失败: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let q: Query = serde_json::from_str(stdout.trim())
        .map_err(|e| format!("解析磁盘信息失败: {e}"))?;

    let total = q.Size.unwrap_or(0);
    let free = q.FreeSpace.unwrap_or(0);
    Ok(DiskInfo {
        total,
        free,
        used: total.saturating_sub(free),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ScanState::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            start_scan,
            scan_large_files,
            cancel_scan,
            clean_selected,
            delete_files,
            get_disk_info,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
