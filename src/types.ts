export interface ScanItem {
  path: string;
  size: number;
  is_dir: boolean;
}

export interface ScanCategory {
  id: string;
  name: string;
  description: string;
  group: string;
  size: number;
  file_count: number;
  items: ScanItem[];
  safe_to_clean: boolean;
}

export interface ScanResult {
  categories: ScanCategory[];
  total_size: number;
  total_files: number;
}

export interface LargeFile {
  path: string;
  size: number;
  modified: number;
  extension: string;
}

export interface CleanResult {
  cleaned_size: number;
  cleaned_files: number;
  errors: string[];
}

export interface ScanProgress {
  category_name: string;
  status: string;
  current_size: number;
  index: number;
  total: number;
}

export interface DiskInfo {
  total: number;
  free: number;
  used: number;
}

export type AppView = "overview" | "large-files";
export type AppState =
  | "idle"
  | "scanning"
  | "scanned"
  | "cleaning"
  | "cleaned";
