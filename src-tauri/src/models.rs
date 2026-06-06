use serde::{Deserialize, Serialize};

/// A single scannable path inside a category (a file or a directory whose
/// *contents* are considered junk).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanItem {
    pub path: String,
    pub size: u64,
    pub is_dir: bool,
}

/// A logical group of junk (e.g. "Chrome cache", "npm cache").
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanCategory {
    pub id: String,
    pub name: String,
    pub description: String,
    /// One of: "system" | "application" | "developer".
    pub group: String,
    pub size: u64,
    pub file_count: u64,
    pub items: Vec<ScanItem>,
    /// Whether this category is safe enough to be pre-selected.
    pub safe_to_clean: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanResult {
    pub categories: Vec<ScanCategory>,
    pub total_size: u64,
    pub total_files: u64,
}

/// A large file surfaced for manual review (something we cannot safely
/// classify as junk, but is worth showing to the user).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LargeFile {
    pub path: String,
    pub size: u64,
    /// Last-modified time as seconds since the unix epoch (formatted on the UI).
    pub modified: u64,
    pub extension: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CleanResult {
    pub cleaned_size: u64,
    pub cleaned_files: u64,
    pub errors: Vec<String>,
}

/// Streamed to the frontend over the `scan-progress` event during a scan.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanProgress {
    pub category_name: String,
    /// "scanning" while a category is in progress, "done" once finished.
    pub status: String,
    pub current_size: u64,
    pub index: usize,
    pub total: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiskInfo {
    pub total: u64,
    pub free: u64,
    pub used: u64,
}
