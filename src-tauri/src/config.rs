use crate::models::{AppConfig, DependencyCategory, RiskLevel, WingetTargetConfig};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

pub fn config_dir() -> PathBuf {
    let base = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join(".vibebox")
}

pub fn config_file_path() -> PathBuf {
    config_dir().join("config.toml")
}

pub fn default_config() -> AppConfig {
    let blender_smoke_cmd = {
        let mut candidates: Vec<PathBuf> = Vec::new();
        for root in [
            Some(PathBuf::from(r"C:\Program Files\Blender Foundation")),
            dirs::data_local_dir().map(|d| d.join("Programs").join("Blender Foundation")),
        ]
        .into_iter()
        .flatten()
        {
            if let Ok(entries) = fs::read_dir(&root) {
                for entry in entries.flatten() {
                    let exe = entry.path().join("blender.exe");
                    if exe.exists() {
                        candidates.push(exe);
                    }
                }
            }
        }
        candidates.sort();
        candidates
            .last()
            .map(|p| format!("\"{}\" --version", p.display()))
    };

    AppConfig {
        workspace_roots: Vec::new(),
        winget_targets: vec![
            WingetTargetConfig {
                id: "git-core".into(),
                name: "Git".into(),
                package_id: "Git.Git".into(),
                category: DependencyCategory::Runtime,
                default_risk: RiskLevel::Safe,
                risk_reason: "底层版本控制补丁升级极稳，升级后校验 git status 即可".into(),
                description: "分布式版本控制系统".into(),
                allow_direct_patch: true,
                backup_hint: Some("建议保留 ~/.gitconfig 备份".into()),
                smoke_cmd: Some("git --version".into()),
                homepage: Some("https://git-scm.com".into()),
            },
            WingetTargetConfig {
                id: "gh-cli".into(),
                name: "GitHub CLI (gh)".into(),
                package_id: "GitHub.cli".into(),
                category: DependencyCategory::AiCli,
                default_risk: RiskLevel::Safe,
                risk_reason: "独立 CLI 工具，补丁与小版本升级向后兼容".into(),
                description: "GitHub 官方命令行与 Star 雷达底层凭证引擎".into(),
                allow_direct_patch: true,
                backup_hint: None,
                smoke_cmd: Some("gh --version && gh auth status".into()),
                homepage: Some("https://cli.github.com".into()),
            },
            WingetTargetConfig {
                id: "nodejs-24".into(),
                name: "Node.js 24 LTS".into(),
                package_id: "OpenJS.NodeJS.24".into(),
                category: DependencyCategory::Runtime,
                default_risk: RiskLevel::Safe,
                risk_reason: "已按 24 LTS 主线锁定包 ID，同大版本补丁安全；严禁跨大版本直接覆盖".into(),
                description: "JavaScript / TypeScript 宿主机运行时 (24 LTS)".into(),
                allow_direct_patch: true,
                backup_hint: Some("升级后自动检查 npm.cmd / pnpm.cmd 与关联项目构建".into()),
                smoke_cmd: Some("node --version && cmd /c npm --version".into()),
                homepage: Some("https://nodejs.org".into()),
            },
            WingetTargetConfig {
                id: "dotnet-sdk-10".into(),
                name: ".NET SDK 10".into(),
                package_id: "Microsoft.DotNet.SDK.10".into(),
                category: DependencyCategory::Runtime,
                default_risk: RiskLevel::Caution,
                risk_reason: "同大版本补丁通常兼容，但涉及多框架编译时建议升级后跑关联项目 dotnet build".into(),
                description: "Microsoft .NET 10 编译工具链".into(),
                allow_direct_patch: true,
                backup_hint: Some("切勿误删旧版 .NET Runtime 或 .NET Framework Targeting Pack".into()),
                smoke_cmd: Some("dotnet --list-sdks".into()),
                homepage: Some("https://dotnet.microsoft.com".into()),
            },
            WingetTargetConfig {
                id: "oracle-jdk-25".into(),
                name: "Oracle JDK 25".into(),
                package_id: "Oracle.JDK.25".into(),
                category: DependencyCategory::Runtime,
                default_risk: RiskLevel::Safe,
                risk_reason: "同主版本安全补丁".into(),
                description: "Java SE Development Kit 25".into(),
                allow_direct_patch: true,
                backup_hint: None,
                smoke_cmd: Some("java -version".into()),
                homepage: Some("https://www.oracle.com/java/".into()),
            },
            WingetTargetConfig {
                id: "vs-build-tools".into(),
                name: "VS Build Tools 2022".into(),
                package_id: "Microsoft.VisualStudio.2022.BuildTools".into(),
                category: DependencyCategory::Runtime,
                default_risk: RiskLevel::Locked,
                risk_reason: "高耗时且可能触发重启并影响 C++/Rust/桌面编译组件，默认加锁禁止一键盲升".into(),
                description: "MSVC C++ / Windows SDK / MSBuild 底层编译工具".into(),
                allow_direct_patch: false,
                backup_hint: Some("建议通过 Visual Studio Installer 在闲时手动更新".into()),
                smoke_cmd: None,
                homepage: Some("https://visualstudio.microsoft.com".into()),
            },
            WingetTargetConfig {
                id: "blender-core".into(),
                name: "Blender".into(),
                package_id: "BlenderFoundation.Blender".into(),
                category: DependencyCategory::Creative,
                default_risk: RiskLevel::Caution,
                risk_reason: "强耦合扩展插件与脚本；同次版本补丁可备份后升，跨次版本建议派单 AI 多版本并存".into(),
                description: "开源 3D 建模、绑定、材质与渲染宿主软件".into(),
                allow_direct_patch: false,
                backup_hint: Some(r"更新前自动备份 %APPDATA%\Blender Foundation\Blender\ 配置与扩展".into()),
                smoke_cmd: blender_smoke_cmd,
                homepage: Some("https://www.blender.org".into()),
            },
        ],
        npm_global_packages: vec!["pnpm".into(), "@openai/codex".into()],
        git_tool_repos: Vec::new(),
        nas_feed_path: None,
        github_token: None,
        ai_handoff_mode: "antigravity".into(),
        autostart_enabled: false,
        project_smoke_overrides: HashMap::new(),
    }
}

pub fn load_config() -> AppConfig {
    let path = config_file_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(cfg) = toml::from_str::<AppConfig>(&content) {
            return cfg;
        }
    }
    let cfg = default_config();
    let _ = save_config(&cfg);
    cfg
}

pub fn save_config(cfg: &AppConfig) -> Result<(), String> {
    let dir = config_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create config dir: {e}"))?;
    let serialized = toml::to_string_pretty(cfg).map_err(|e| format!("TOML serialize error: {e}"))?;
    let path = config_file_path();
    let tmp = path.with_extension("toml.tmp");
    fs::write(&tmp, serialized).map_err(|e| format!("Write temp config failed: {e}"))?;
    fs::rename(&tmp, &path).map_err(|e| format!("Rename config failed: {e}"))?;
    Ok(())
}
