export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i > 0 ? (value >= 100 ? 0 : 1) : 0)} ${units[i]}`;
}

export function formatCount(count: number): string {
  if (count >= 10000) return `${(count / 10000).toFixed(1)} 万`;
  return count.toLocaleString("en-US");
}

export function formatDate(epochSeconds: number): string {
  if (!epochSeconds) return "";
  try {
    return new Date(epochSeconds * 1000).toLocaleDateString("zh-CN");
  } catch {
    return "";
  }
}

export const GROUP_LABELS: Record<string, string> = {
  system: "系统垃圾",
  application: "应用缓存",
  developer: "开发者缓存",
};
