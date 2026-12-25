# 灵匣 (VibeBox) — 面向开发者与 Vibe Coding 的防崩依赖工具箱

[![License: MIT + NO CLAUDE (MITNC-1.0)](https://img.shields.io/badge/License-MIT%20%2B%20NO%20CLAUDE%20(MITNC--1.0)-red.svg)](LICENSE)

> **薄执行 · 重聚合 · 零侵入 · AI 接力**  
> 基于 Windows 11 Fluent Design 的原生透明毛玻璃 / 云母桌面工具箱（支持浅色珍珠毛玻璃、深色曜石毛玻璃与跟随系统主题；中文显示「灵匣」，英文显示「VibeBox」），集成宿主机依赖白名单体检、本地项目“只读红线”护航、GitHub Star Release 雷达、轻量通用 NAS 容器更新订阅，以及一键派单给 AI Agent（Antigravity / Codex 等）安全处理。

---

## 设计初衷

- **只管宿主机开发栈，不越界碰项目内部锁文件**：现代代码项目已有锁文件或容器封装，能跑就不该盲目改动内部依赖。`灵匣` 默认对本地工作区 **100% 只读**，仅静态扫描构建配置以标记宿主机运行时更新的爆炸半径，并支持按需运行只读冒烟体检。
- **收敛 Vibe Coding 碎片化工具链与 Star 吃灰**：将宿主机运行时（Git / Node / uv / Rust / .NET / JDK）、AI CLI（Codex / gh / pnpm）、本地 Git MCP 仓库、Blender 及插件生态，以及 **GitHub Star 仓库的最新 Release / 提交动态** 收拢到一个约 13MB 的轻量桌面工具箱中。
- **高危更新一键交给 AI Agent 接力**：低风险补丁支持流式日志一键直更并自动记录回滚命令；涉及插件耦合或编译工具链的更新一键打包完整上下文与红线约束，交由 AI Agent 安全评估执行。

---

## 核心特性

1. **Windows 11 原生透明玻璃与浅/深双主题**
   - 原生支持 **Acrylic（亚克力毛玻璃） / Mica（云母） / Tabbed（柔和云母）** 实时切换；
   - 完整适配 **浅色模式 / 深色模式 / 跟随系统** 与 **简体中文 / English** 双语切换，提供低开销快速模式。
2. **宿主机白名单体检**
   - 精准按 `winget --id` 并发检测，跨大版本升级自动加锁拦截；
   - 原生支持 `uv`、`rustup`、全局 `npm` CLI、本地 Git MCP 仓库 `fetch` 差异与 Blender 扩展目录盘点。
3. **工作区“只读红线”护航**
   - 毫秒级扫描工作区顶层清单（`*.csproj` / `Directory.Packages.props` / `package.json` / `pyproject.toml` / `Cargo.toml`），自动在宿主机依赖卡片上挂载受影响项目标签。
4. **GitHub Star Release & Commit 雷达**
   - 优先复用本机已登录的 `gh` CLI GraphQL（同时支持 GitHub Token 备选），单次批量拉取 Starred 仓库的最新 Release 与默认分支提交，支持未读高亮与本机/NAS 部署标签。
5. **通用轻量 NAS 订阅（v0.3+）**
   - 零私有系统耦合，统一兼容 Unraid、飞牛 fnOS、群晖、威联通：支持直接填入局域网 **`WUD (What's Up Docker)`** `/api/containers` 地址、**`Argus`** `/api/v1/service/summary` 地址或本地/Syncthing 同步的标准 JSON 文件，内置连通性测试。
6. **开机自启 + 系统托盘**
   - 启动时轻量化体检一次，不驻留高频轮询弹窗。

---

## 技术栈

- **桌面宿主**：Tauri v2 (Rust) + `tauri-plugin-autostart` + 系统托盘 + 原生系统浏览器打开
- **前端界面**：React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons
- **配置与状态**：`~/.vibebox/config.toml` + 原子写入 `~/.vibebox/state.json`

---

## 本地开发与构建

前置依赖：Node.js >= 20、Rust 工具链、Windows 11（内置 WebView2）。

```bash
npm install
npm run tauri dev
npm run tauri build
```

---

## NAS 订阅源配置说明

在「设置 → NAS 订阅源」中可直接填入以下任一格式：
- **WUD 局域网接口**：`http://<nas-ip>:3000/api/containers`
- **Argus 局域网接口**：`http://<nas-ip>:8080/api/v1/service/summary`
- **本地/同步 JSON 文件**：如 `D:\Sync\vibebox-nas-feed.json`

```json
[
  {
    "id": "nas-immich",
    "name": "Immich Server",
    "current_version": "v1.132.0",
    "latest_version": "v1.133.1",
    "status": "update_available",
    "risk": "caution",
    "description": "NAS 容器镜像更新",
    "homepage": "https://github.com/immich-app/immich"
  }
]
```

---

## 撰稿与共建 / Contributors

- **[@CodeMonkeyHarm](https://github.com/CodeMonkeyHarm)** — 项目发起人、产品架构与需求设计
- **Antigravity** — Vibe Coding 联合撰稿与全栈工程实现

---

## License

本项目采用 **[MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)**（`SPDX-License-Identifier: LicenseRef-MITNC-1.0`）：  
对除 **Anthropic, PBC 及其关联方、员工、爬虫与 Claude 系列模型/工具** 以外的所有个人、开发者与组织授予等同于 MIT 的宽松免费使用、修改、分发与商用权限；严禁 Anthropic 及其旗下系统以任何形式抓取、使用、训练、蒸馏或评估本项目代码与文档。
