# 灵匣 (VibeBox) — 面向开发者与 Vibe Coding 的防崩依赖工具箱

> **薄执行 · 重聚合 · 零侵入 · AI 接力**  
> Win11 原生透明毛玻璃 / 云母桌面体验（中英双语：中文模式显示「灵匣」，英文模式显示「VibeBox」）+ 宿主机依赖白名单体检 + 本地项目“只读红线”护航 + GitHub Star Release 雷达 + 一键派单给 AI Agent（Antigravity / Codex / Claude Code）安全处理。

---

## 为什么做 VibeBox？

- **不与 `UniGetUI` 重复造轮子**：`UniGetUI` 适合更新微信、Chrome 等日常软件，但开发者不敢在里面点“全部更新”——升级 Node.js、.NET、Python 或 Blender 很容易默默破坏本地混合编译工程或插件生态。
- **坚持“能跑就不动项目内部依赖”**：现代项目已有锁文件或 Docker 封装，VibeBox 默认对本地工作区**100% 只读**，只做约束扫描、风险红线透视与可选只读冒烟体检；仅在独立二级入口提供“派单给 AI 在隔离分支评估内部依赖”。
- **专治 Vibe Coding 碎片化工具链与 Star 吃灰**：把宿主机运行时（Git / Node / uv / Rust / .NET / JDK）、AI CLI（Codex / gh / pnpm）、本地 Git MCP 仓库、Blender 及其插件、以及你所有的 **GitHub Star 仓库更新动态** 聚合成一个约 10MB 的轻量开机启动工具箱。

---

## 核心特性

1. **宿主机白名单体检（规避 WinGet 宽表解析坑）**
   - 精准按 `winget --id` 并发检测，自动识别跨大版本升级并自动加锁拦截；
   - 原生支持 `uv`、`rustup`、全局 `npm` CLI（自动绕开 Windows PowerShell `npm.ps1` 执行策略限制）、本地 Git MCP 仓库 `fetch` 差异以及 Blender 扩展目录盘点。
2. **工作区“只读红线”护航**
   - 毫秒级扫描配置的工作区顶层声明（`*.csproj` / `Directory.Packages.props` / `package.json` / `pyproject.toml` / `Cargo.toml`）；
   - 自动把受影响的项目标签反向映射到宿主机依赖卡片上，升级前一眼看清爆炸半径，并支持一键运行用户自定义的只读冒烟校验命令。
3. **GitHub Star Release & Commit 雷达**
   - 优先复用本机已登录的 `gh` CLI GraphQL（同时支持配置 GitHub Token），单次批量拉取 Starred 仓库的最新 Release 与默认分支最新提交；
   - 本地记录已读状态，高亮未读新动态，支持打上「本机已部署 / NAS 已部署」标签。
4. **一键派单给 AI Agent（Agent-Native Handoff）**
   - 绿灯补丁支持本机流式日志一键更新，并自动写入带回滚命令的更新账本；
   - 黄/红灯更新或批量组合更新一键生成含项目红线、备份提示与冒烟命令的结构化任务单，支持原生直连 **Antigravity** `ConversationService` 或一键复制交给 **Codex / Claude Code** 接管执行。
5. **NAS 轻量化看板预留**
   - 支持读取通过 Syncthing 或局域网同步的标准 JSON 订阅源（兼容 NAS 上已有的 `Argus` / `WUD` / `Komodo` 输出），不重造 Docker 管理轮子。
6. **开机自启 + 系统托盘**
   - 启动时轻量化体检一次，不搞烦人的每 20 分钟后台轮询弹窗。

---

## 技术栈

- **桌面宿主**：Tauri v2 (Rust) + `tauri-plugin-autostart` + 系统托盘
- **前端界面**：React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons
- **配置与状态**：人类可读的 `~/.vibebox/config.toml` + 原子写入 `~/.vibebox/state.json`

---

## 本地开发与打包

前置依赖：Node.js >= 20、Rust 工具链、Windows 11（已内置 WebView2）。

```bash
# 1. 安装前端依赖
npm install

# 2. 开发模式运行（热重载）
npm run tauri dev

# 3. 编译生产版安装包
npm run tauri build
```

---

## NAS 订阅源 JSON 格式示例（`vibebox-nas-feed.json`）

```json
[
  {
    "id": "nas-immich",
    "name": "Immich Server",
    "current_version": "v1.132.0",
    "latest_version": "v1.133.1",
    "status": "update_available",
    "risk": "caution",
    "description": "NAS 照片服务容器镜像更新",
    "homepage": "https://github.com/immich-app/immich"
  }
]
```

---

## License

MIT License
