import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  FolderSearch,
  Loader2,
  Trash2,
  FileText,
  Check,
  AlertTriangle,
} from "lucide-react";
import type { LargeFile, CleanResult } from "../types";
import { formatBytes, formatDate } from "../utils";

const THRESHOLDS = [
  { label: "≥ 50 MB", value: 50 },
  { label: "≥ 100 MB", value: 100 },
  { label: "≥ 500 MB", value: 500 },
  { label: "≥ 1 GB", value: 1024 },
];

export function LargeFiles() {
  const [dir, setDir] = useState("");
  const [threshold, setThreshold] = useState(100);
  const [scanning, setScanning] = useState(false);
  const [files, setFiles] = useState<LargeFile[]>([]);
  const [scanned, setScanned] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<CleanResult | null>(null);

  const pickFolder = async () => {
    const picked = await open({ directory: true, title: "选择要扫描的目录" });
    if (typeof picked === "string") setDir(picked);
  };

  const handleScan = async () => {
    if (!dir) return;
    setScanning(true);
    setScanned(false);
    setFiles([]);
    setSelected(new Set());
    setResult(null);
    try {
      const res = await invoke<LargeFile[]>("scan_large_files", {
        dir,
        threshold_mb: threshold,
      });
      setFiles(res);
      setScanned(true);
    } catch (e) {
      console.error(e);
    }
    setScanning(false);
  };

  const toggle = (path: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(path) ? next.delete(path) : next.add(path);
      return next;
    });
  };

  const handleDelete = async () => {
    if (selected.size === 0) return;
    setDeleting(true);
    try {
      const res = await invoke<CleanResult>("delete_files", {
        paths: Array.from(selected),
      });
      setResult(res);
      const failed = new Set(
        res.errors.map((e) => e.split(":")[0].trim())
      );
      setFiles((prev) => prev.filter((f) => !selected.has(f.path) || failed.has(f.path)));
      setSelected(new Set());
    } catch (e) {
      console.error(e);
    }
    setDeleting(false);
  };

  const selectedSize = files
    .filter((f) => selected.has(f.path))
    .reduce((s, f) => s + f.size, 0);
  const totalSize = files.reduce((s, f) => s + f.size, 0);

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col">
      <div className="px-8 pt-12">
        <h2 className="mb-2 text-[22px] font-bold tracking-tight">大文件扫描</h2>
        <p className="mb-7 text-[13.5px] leading-relaxed text-zinc-500">
          扫描指定目录中体积较大的文件。这些文件无法自动判断是否为垃圾，
          交由你直观查看并决定是否删除。
        </p>

        <div className="mb-3 flex gap-2.5">
          <button
            onClick={pickFolder}
            className="flex flex-1 items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-[13px] transition-colors hover:bg-zinc-800"
          >
            <FolderSearch size={16} className="flex-shrink-0 text-zinc-500" />
            <span className={`truncate ${dir ? "text-zinc-100" : "text-zinc-500"}`}>
              {dir || "选择要扫描的目录…"}
            </span>
          </button>
          <select
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-3 text-[13px] text-zinc-100 outline-none transition-colors hover:bg-zinc-800"
          >
            {THRESHOLDS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <button
            onClick={handleScan}
            disabled={!dir || scanning}
            className={`rounded-xl px-6 py-3 text-[13px] font-semibold transition-all ${
              dir && !scanning
                ? "bg-white text-black hover:bg-zinc-200 active:scale-[0.98]"
                : "cursor-not-allowed bg-zinc-800 text-zinc-500"
            }`}
          >
            {scanning ? <Loader2 size={16} className="animate-spin" /> : "扫描"}
          </button>
        </div>

        {result && (
          <div className="mb-3 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-4 py-2.5 text-[12.5px] text-emerald-400">
            <Check size={14} />
            已释放 {formatBytes(result.cleaned_size)}
            {result.errors.length > 0 && (
              <span className="text-amber-400">
                · {result.errors.length} 项删除失败
              </span>
            )}
          </div>
        )}

        {files.length > 0 && (
          <div className="mb-2 px-1 text-[12px] text-zinc-500">
            发现 {files.length} 个大文件 · 合计 {formatBytes(totalSize)}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-8 pb-4">
        {scanning && (
          <div className="flex flex-col items-center justify-center py-24 text-zinc-500">
            <Loader2 size={28} className="mb-3 animate-spin" />
            <p className="text-[13px]">正在扫描，请稍候…</p>
          </div>
        )}

        {!scanning && scanned && files.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-zinc-600">
            <FileText size={30} className="mb-3 opacity-50" />
            <p className="text-[13px]">未发现超过该阈值的文件</p>
          </div>
        )}

        {!scanning && !scanned && (
          <div className="flex flex-col items-center justify-center py-24 text-zinc-600">
            <AlertTriangle size={26} className="mb-3 opacity-40" />
            <p className="text-[13px]">选择目录后开始扫描</p>
          </div>
        )}

        <div className="space-y-1.5">
          {files.map((file) => {
            const checked = selected.has(file.path);
            return (
              <button
                key={file.path}
                onClick={() => toggle(file.path)}
                className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-all ${
                  checked
                    ? "border-zinc-700 bg-zinc-800/70"
                    : "border-transparent bg-zinc-900/40 hover:bg-zinc-800/40"
                }`}
              >
                <div
                  className={`flex h-[16px] w-[16px] flex-shrink-0 items-center justify-center rounded border transition-all ${
                    checked ? "border-white bg-white" : "border-zinc-600"
                  }`}
                >
                  {checked && <Check size={11} strokeWidth={3} className="text-black" />}
                </div>
                <FileText size={15} className="flex-shrink-0 text-zinc-600" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] text-zinc-200">{file.path}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-600">
                    {file.extension && <span className="uppercase">.{file.extension}</span>}
                    {file.modified > 0 && (
                      <span className="ml-2">修改于 {formatDate(file.modified)}</span>
                    )}
                  </div>
                </div>
                <span className="flex-shrink-0 font-mono text-[12.5px] font-semibold text-zinc-300">
                  {formatBytes(file.size)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selected.size > 0 && (
        <div className="border-t border-zinc-800/80 bg-zinc-950 px-8 py-5">
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/25 bg-red-500/10 py-3.5 text-[14px] font-semibold text-red-400 transition-colors hover:bg-red-500/20"
          >
            {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
            删除 {selected.size} 个文件 · {formatBytes(selectedSize)}
          </button>
        </div>
      )}
    </div>
  );
}
