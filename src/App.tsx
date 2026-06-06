import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Sidebar } from "./components/Sidebar";
import { Overview } from "./components/Overview";
import { LargeFiles } from "./components/LargeFiles";
import type {
  AppView,
  AppState,
  ScanResult,
  ScanProgress,
  CleanResult,
  DiskInfo,
} from "./types";
import "./App.css";

function App() {
  const [view, setView] = useState<AppView>("overview");
  const [appState, setAppState] = useState<AppState>("idle");
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [cleanResult, setCleanResult] = useState<CleanResult | null>(null);
  const [diskInfo, setDiskInfo] = useState<DiskInfo | null>(null);

  const refreshDisk = useCallback(() => {
    invoke<DiskInfo>("get_disk_info").then(setDiskInfo).catch(() => {});
  }, []);

  useEffect(() => {
    const unlisten = listen<ScanProgress>("scan-progress", (e) =>
      setProgress(e.payload)
    );
    refreshDisk();
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [refreshDisk]);

  const handleScan = useCallback(async () => {
    setAppState("scanning");
    setCleanResult(null);
    setScanResult(null);
    setProgress(null);
    try {
      const result = await invoke<ScanResult>("start_scan");
      setScanResult(result);
      setSelectedIds(
        new Set(result.categories.filter((c) => c.safe_to_clean).map((c) => c.id))
      );
      setAppState("scanned");
    } catch (e) {
      console.error(e);
      setAppState("idle");
    }
  }, []);

  const handleClean = useCallback(async () => {
    if (!scanResult) return;
    setAppState("cleaning");
    const paths = scanResult.categories
      .filter((c) => selectedIds.has(c.id))
      .flatMap((c) => c.items.map((i) => i.path));
    try {
      const result = await invoke<CleanResult>("clean_selected", { paths });
      setCleanResult(result);
      setAppState("cleaned");
      refreshDisk();
    } catch (e) {
      console.error(e);
      setAppState("scanned");
    }
  }, [scanResult, selectedIds, refreshDisk]);

  const toggleCategory = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const selectedSize = useMemo(
    () =>
      scanResult?.categories
        .filter((c) => selectedIds.has(c.id))
        .reduce((s, c) => s + c.size, 0) ?? 0,
    [scanResult, selectedIds]
  );

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-950 text-white">
      <Sidebar view={view} onViewChange={setView} />
      <main className="flex-1 overflow-hidden">
        {view === "overview" ? (
          <Overview
            appState={appState}
            scanResult={scanResult}
            progress={progress}
            selectedIds={selectedIds}
            selectedSize={selectedSize}
            cleanResult={cleanResult}
            diskInfo={diskInfo}
            onScan={handleScan}
            onClean={handleClean}
            onToggle={toggleCategory}
          />
        ) : (
          <LargeFiles />
        )}
      </main>
    </div>
  );
}

export default App;
