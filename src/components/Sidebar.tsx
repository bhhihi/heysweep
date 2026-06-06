import { Sparkles, HardDrive, Shield } from "lucide-react";
import type { AppView } from "../types";

interface SidebarProps {
  view: AppView;
  onViewChange: (view: AppView) => void;
}

const NAV: { id: AppView; label: string; icon: typeof Sparkles }[] = [
  { id: "overview", label: "智能清理", icon: Sparkles },
  { id: "large-files", label: "大文件扫描", icon: HardDrive },
];

export function Sidebar({ view, onViewChange }: SidebarProps) {
  return (
    <aside className="group flex w-[68px] flex-col overflow-hidden border-r border-zinc-800/80 bg-zinc-950 transition-[width] duration-300 ease-out hover:w-52">
      <div className="flex h-16 items-center gap-3 px-[22px]">
        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-white">
          <Sparkles size={16} className="text-black" />
        </div>
        <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          HeySweep
        </span>
      </div>

      <nav className="mt-2 flex-1 px-3">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id)}
              className={`mb-1 flex w-full items-center gap-3 rounded-lg px-[10px] py-2.5 text-sm transition-colors duration-150 ${
                active
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
              }`}
            >
              <Icon size={20} className="flex-shrink-0" strokeWidth={2} />
              <span className="whitespace-nowrap opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="px-4 pb-5">
        <div className="flex items-center gap-2.5 text-zinc-600">
          <Shield size={16} className="flex-shrink-0" />
          <span className="whitespace-nowrap text-[11px] leading-tight opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            安全清理 · 受保护文件不受影响
          </span>
        </div>
      </div>
    </aside>
  );
}
