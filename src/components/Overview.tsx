import {
  Sparkles,
  Shield,
  Loader2,
  CheckCircle2,
  Monitor,
  LayoutGrid,
  Code2,
  Check,
} from "lucide-react";
import type {
  AppState,
  ScanResult,
  ScanProgress,
  CleanResult,
  DiskInfo,
  ScanCategory,
} from "../types";
import { formatBytes, formatCount, GROUP_LABELS } from "../utils";

interface OverviewProps {
  appState: AppState;
  scanResult: ScanResult | null;
  progress: ScanProgress | null;
  selectedIds: Set<string>;
  selectedSize: number;
  cleanResult: CleanResult | null;
  diskInfo: DiskInfo | null;
  onScan: () => void;
  onClean: () => void;
  onToggle: (id: string) => void;
}

const GROUP_ICONS: Record<string, typeof Monitor> = {
  system: Monitor,
  application: LayoutGrid,
  developer: Code2,
};

function DiskBar({ diskInfo }: { diskInfo: DiskInfo | null }) {
  if (!diskInfo || diskInfo.total === 0) return null;
  const usedPct = (diskInfo.used / diskInfo.total) * 100;
  return (
    <div className="mx-auto mb-10 w-full max-w-sm">
      <div className="mb-2 flex justify-between text-[11px] text-zinc-500">
        <span>C: 已用 {formatBytes(diskInfo.used)}</span>
        <span>可用 {formatBytes(diskInfo.free)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-zinc-300 transition-[width] duration-700 ease-out"
          style={{ width: `${usedPct}%` }}
        />
      </div>
    </div>
  );
}

function Checkbox({ checked }: { checked: boolean }) {
  return (
    <div
      className={`flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[5px] border transition-all duration-150 ${
        checked ? "border-white bg-white" : "border-zinc-600 bg-transparent"
      }`}
    >
      {checked && <Check size={12} strokeWidth={3} className="text-black" />}
    </div>
  );
}

function CategoryRow({
  category,
  selected,
  onToggle,
}: {
  category: ScanCategory;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-all duration-150 ${
        selected
          ? "border-zinc-700 bg-zinc-800/70"
          : "border-transparent bg-zinc-900/40 hover:bg-zinc-800/40"
      }`}
    >
      <Checkbox checked={selected} />
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium text-zinc-100">{category.name}</div>
        <div className="mt-0.5 truncate text-xs text-zinc-500">{category.description}</div>
      </div>
      <div className="text-right">
        <div className="font-mono text-[13.5px] font-semibold text-zinc-100">
          {formatBytes(category.size)}
        </div>
        <div className="text-[11px] text-zinc-500">
          {formatCount(category.file_count)} 项
        </div>
      </div>
    </button>
  );
}

export function Overview(props: OverviewProps) {
  const {
    appState,
    scanResult,
    progress,
    selectedIds,
    selectedSize,
    cleanResult,
    diskInfo,
    onScan,
    onClean,
    onToggle,
  } = props;

  // ---------------------------------------------------------------- idle
  if (appState === "idle") {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto mb-7 flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-900 ring-1 ring-zinc-800">
            <Sparkles size={28} className="text-white" />
          </div>
          <h1 className="mb-3 text-[28px] font-bold tracking-tight">让你的电脑焕然一新</h1>
          <p className="mb-9 text-[14px] leading-relaxed text-zinc-500">
            智能识别系统垃圾、应用缓存与开发者依赖缓存，
            <br />
            安全清理，一键释放磁盘空间。
          </p>
          <DiskBar diskInfo={diskInfo} />
          <button
            onClick={onScan}
            className="rounded-xl bg-white px-9 py-3.5 text-[14px] font-semibold tracking-wide text-black transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98]"
          >
            开始智能扫描
          </button>
          <div className="mt-6 flex items-center justify-center gap-2 text-[12px] text-zinc-600">
            <Shield size={13} />
            <span>全程本地运行，受保护文件不会被触碰</span>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------- scanning
  if (appState === "scanning") {
    const pct = progress && progress.total > 0
      ? Math.round(((progress.index + 1) / progress.total) * 100)
      : 0;
    return (
      <div className="flex h-full flex-col items-center justify-center px-8">
        <div className="w-full max-w-md text-center">
          <Loader2 size={40} className="mx-auto mb-7 animate-spin text-white" />
          <h2 className="mb-2 text-[19px] font-semibold">正在扫描你的电脑</h2>
          <p className="h-5 text-[13px] text-zinc-500">
            {progress ? (
              <>
                <span className="text-zinc-300">{progress.category_name}</span>
                {progress.status === "done" && progress.current_size > 0 && (
                  <span className="ml-2 font-mono">
                    {formatBytes(progress.current_size)}
                  </span>
                )}
              </>
            ) : (
              "准备中…"
            )}
          </p>
          <div className="mx-auto mt-8 h-1 w-full max-w-sm overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-white transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(pct, 6)}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------- cleaned
  if (appState === "cleaned" && cleanResult) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto mb-7 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10">
            <CheckCircle2 size={36} className="text-emerald-400" />
          </div>
          <h2 className="mb-1 text-[20px] font-semibold">清理完成</h2>
          <p className="mb-1 font-mono text-[40px] font-bold leading-tight">
            {formatBytes(cleanResult.cleaned_size)}
          </p>
          <p className="mb-1.5 text-[13px] text-zinc-500">已为你释放空间</p>
          <p className="mb-9 text-[12px] text-zinc-600">
            共清理 {formatCount(cleanResult.cleaned_files)} 个文件
            {cleanResult.errors.length > 0 && (
              <span className="text-amber-500">
                {" "}
                · {cleanResult.errors.length} 项被占用已跳过
              </span>
            )}
          </p>
          <DiskBar diskInfo={diskInfo} />
          <button
            onClick={onScan}
            className="rounded-xl bg-zinc-800 px-8 py-3 text-[13px] font-medium text-white transition-colors hover:bg-zinc-700"
          >
            重新扫描
          </button>
        </div>
      </div>
    );
  }

  // ----------------------------------------------- scanned / cleaning list
  if (!scanResult) return null;

  if (scanResult.categories.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <CheckCircle2 size={40} className="mb-5 text-emerald-400" />
        <h2 className="mb-2 text-[19px] font-semibold">你的电脑很干净</h2>
        <p className="mb-8 text-[13px] text-zinc-500">没有发现可清理的垃圾文件</p>
        <button
          onClick={onScan}
          className="rounded-xl bg-zinc-800 px-8 py-3 text-[13px] font-medium text-white transition-colors hover:bg-zinc-700"
        >
          重新扫描
        </button>
      </div>
    );
  }

  const groups = ["system", "application", "developer"]
    .map((g) => ({
      group: g,
      label: GROUP_LABELS[g] ?? g,
      Icon: GROUP_ICONS[g] ?? Monitor,
      categories: scanResult.categories.filter((c) => c.group === g),
    }))
    .filter((g) => g.categories.length > 0);

  const cleaning = appState === "cleaning";

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col">
      <div className="flex-1 overflow-y-auto px-8 pt-12">
        <div className="mb-9 text-center">
          <p className="mb-2 text-[13px] text-zinc-500">发现可清理空间</p>
          <p className="mb-2 font-mono text-[52px] font-bold leading-none tracking-tight">
            {formatBytes(scanResult.total_size)}
          </p>
          <p className="text-[13px] text-zinc-500">
            共 {formatCount(scanResult.total_files)} 个文件 ·{" "}
            {scanResult.categories.length} 个类别
          </p>
        </div>

        <DiskBar diskInfo={diskInfo} />

        {groups.map(({ group, label, Icon, categories }) => (
          <div key={group} className="mb-7">
            <div className="mb-2.5 flex items-center gap-2 px-1">
              <Icon size={15} className="text-zinc-500" />
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                {label}
              </h3>
            </div>
            <div className="space-y-1.5">
              {categories.map((cat) => (
                <CategoryRow
                  key={cat.id}
                  category={cat}
                  selected={selectedIds.has(cat.id)}
                  onToggle={() => onToggle(cat.id)}
                />
              ))}
            </div>
          </div>
        ))}
        <div className="h-4" />
      </div>

      <div className="border-t border-zinc-800/80 bg-zinc-950 px-8 py-5">
        <button
          onClick={onClean}
          disabled={selectedSize === 0 || cleaning}
          className={`flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[14px] font-semibold transition-all duration-150 ${
            selectedSize > 0 && !cleaning
              ? "bg-white text-black hover:bg-zinc-200 active:scale-[0.99]"
              : "cursor-not-allowed bg-zinc-800 text-zinc-500"
          }`}
        >
          {cleaning ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              正在清理…
            </>
          ) : selectedSize > 0 ? (
            `清理选中项 · ${formatBytes(selectedSize)}`
          ) : (
            "请选择要清理的项目"
          )}
        </button>
      </div>
    </div>
  );
}
