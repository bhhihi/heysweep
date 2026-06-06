# HeySweep

> 黑白极简风格的 Windows 智能清理工具 — 安全扫描并清除系统垃圾、应用缓存与开发者依赖缓存。

HeySweep 使用 **Tauri 2 (Rust) + React + TypeScript + Tailwind CSS** 构建，前端体积小、原生性能好，全程本地运行，不上传任何数据。

## 功能

- **智能扫描** — 一键识别系统临时文件、Windows 更新缓存、缩略图/日志、崩溃转储等系统垃圾。
- **应用缓存** — 自动发现 Chrome / Edge / Brave / Firefox 等浏览器的多用户配置缓存。
- **开发者优化** — 针对开发者识别 npm / yarn / pnpm / pip / Cargo / Gradle / NuGet / Go 等包管理与构建缓存。
- **大文件扫描** — 对无法自动判断的大文件，列出清单交由用户直观查看并选择性删除。
- **安全第一** — 清理仅作用于白名单目录；删除缓存目录时保留目录本身，被占用文件自动跳过。
- **高性能** — 文件遍历在后台线程执行（`spawn_blocking`），通过事件流式上报进度，界面不卡死，扫描可取消。

## 架构

```
src/                     # React 前端
  components/
    Sidebar.tsx          # 侧边导航
    Overview.tsx         # 智能清理主界面（扫描 / 结果 / 清理完成）
    LargeFiles.tsx       # 大文件扫描
  App.tsx                # 应用状态与命令调用
  types.ts / utils.ts

src-tauri/src/           # Rust 后端
  models.rs              # 前后端共享数据结构
  scanner.rs            # 扫描引擎（分类定义、目录遍历、大文件）
  cleaner.rs            # 删除引擎（白名单校验、保留目录）
  lib.rs                # Tauri 命令与应用入口
```

### Tauri 命令

| 命令 | 说明 |
| --- | --- |
| `start_scan` | 扫描所有垃圾分类，通过 `scan-progress` 事件上报进度 |
| `scan_large_files` | 扫描指定目录下超过阈值的大文件 |
| `cancel_scan` | 取消正在进行的扫描 |
| `clean_selected` | 清理选中分类（白名单校验） |
| `delete_files` | 删除用户选中的大文件 |
| `get_disk_info` | 获取 C: 盘容量信息 |

## 开发

前置要求：Node.js 20+、Rust (MSVC toolchain)、WebView2 Runtime、VS C++ Build Tools。

```bash
npm install
npm run tauri dev      # 开发模式（热重载）
npm run tauri build    # 打包 .exe / .msi
```

## 安全说明

清理操作受 `cleaner.rs` 中的白名单保护：只有位于已知缓存根目录下的路径才会被删除，系统核心目录、用户文档/桌面/下载等永远不会被触碰。大文件删除则完全由用户手动勾选确认。
