use crate::models::{AppConfig, RiskLevel, WorkspaceProject};
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fs;
use std::path::{Path, PathBuf};

const IGNORED_DIRS: &[&str] = &[
    "node_modules",
    ".git",
    ".venv",
    "venv",
    "target",
    "dist",
    "build",
    "archive",
    "backups",
    "__pycache__",
];

const NATIVE_DOTNET_PACKAGES: &[&str] = &["OnnxRuntime", "OpenCvSharp4", "CsWin32"];

const IMPLICIT_PYTHON_LIBS: &[&str] = &[
    "cv2",
    "numpy",
    "PIL",
    "torch",
    "scipy",
    "onnxruntime",
    "mediapipe",
    "psd_tools",
    "matplotlib",
];

/// Strictly READ-ONLY scan of all configured workspace roots.
pub async fn scan_workspaces(cfg: &AppConfig) -> Vec<WorkspaceProject> {
    let roots = cfg.workspace_roots.clone();
    let smoke_overrides = cfg.project_smoke_overrides.clone();

    tokio::task::spawn_blocking(move || scan_workspaces_sync(&roots, &smoke_overrides))
        .await
        .unwrap_or_default()
}

fn scan_workspaces_sync(
    roots: &[String],
    smoke_overrides: &HashMap<String, String>,
) -> Vec<WorkspaceProject> {
    let mut projects = Vec::new();
    let mut used_ids: BTreeSet<String> = BTreeSet::new();

    for root in roots {
        let root_path = Path::new(root);
        if !root_path.is_dir() {
            continue;
        }

        let entries = match fs::read_dir(root_path) {
            Ok(rd) => rd,
            Err(_) => continue,
        };

        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }

            let name = entry.file_name().to_string_lossy().to_string();
            if should_ignore_dir(&name) {
                continue;
            }

            if let Some(mut proj) = analyze_project_dir(&path, &name, root, smoke_overrides) {
                let base_id = proj.id.clone();
                let mut candidate_id = base_id.clone();
                let mut suffix = 2usize;
                while !used_ids.insert(candidate_id.clone()) {
                    candidate_id = format!("{base_id}-{suffix}");
                    suffix += 1;
                }
                proj.id = candidate_id;
                projects.push(proj);
            }
        }
    }

    projects.sort_by(|a, b| {
        risk_rank(&b.risk)
            .cmp(&risk_rank(&a.risk))
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });

    projects
}

fn should_ignore_dir(name: &str) -> bool {
    if name.starts_with('.') {
        return true;
    }
    let lower = name.to_ascii_lowercase();
    IGNORED_DIRS.iter().any(|ignored| *ignored == lower)
}

fn risk_rank(risk: &RiskLevel) -> u8 {
    match risk {
        RiskLevel::Safe => 0,
        RiskLevel::Caution => 1,
        RiskLevel::Locked => 2,
    }
}

fn escalate_risk(current: &mut RiskLevel, incoming: RiskLevel) {
    if risk_rank(&incoming) > risk_rank(current) {
        *current = incoming;
    }
}

fn push_unique(list: &mut Vec<String>, item: impl Into<String>) {
    let s = item.into();
    if !list.iter().any(|existing| existing == &s) {
        list.push(s);
    }
}

fn slugify(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    for ch in name.chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
        } else if ch == '-' || ch == '_' || ch == ' ' || ch == '.' {
            if !out.ends_with('-') {
                out.push('-');
            }
        }
    }
    let trimmed = out.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "project".to_string()
    } else {
        trimmed
    }
}

fn analyze_project_dir(
    dir: &Path,
    name: &str,
    workspace_root: &str,
    smoke_overrides: &HashMap<String, String>,
) -> Option<WorkspaceProject> {
    let is_git_repo = dir.join(".git").exists();

    let mut stack: Vec<String> = Vec::new();
    let mut constraints: Vec<String> = Vec::new();
    let mut linked_runtime_ids: Vec<String> = Vec::new();
    let mut risk = RiskLevel::Safe;
    let mut inferred_smoke: Option<String> = None;

    let has_lockfile = [
        "package-lock.json",
        "pnpm-lock.yaml",
        "yarn.lock",
        "bun.lockb",
        "bun.lock",
        "uv.lock",
        "poetry.lock",
        "Cargo.lock",
        "packages.lock.json",
        "Directory.Packages.props",
    ]
    .iter()
    .any(|f| dir.join(f).is_file())
        || dir.join("src-tauri").join("Cargo.lock").is_file();

    // 1. Detect .NET / C# projects
    let dotnet_detected = analyze_dotnet(
        dir,
        &mut stack,
        &mut constraints,
        &mut linked_runtime_ids,
        &mut risk,
        &mut inferred_smoke,
    );

    // 2. Detect Node.js / JS / TS / Electron projects
    let node_detected = analyze_node(
        dir,
        &mut stack,
        &mut constraints,
        &mut linked_runtime_ids,
        &mut risk,
        &mut inferred_smoke,
    );

    // 3. Detect Python projects (including loose *.py script directories)
    let python_detected = analyze_python(
        dir,
        &mut stack,
        &mut constraints,
        &mut linked_runtime_ids,
        &mut risk,
    );

    // 4. Detect Rust / Tauri projects
    let rust_detected = analyze_rust(
        dir,
        &mut stack,
        &mut constraints,
        &mut linked_runtime_ids,
        &mut inferred_smoke,
    );

    // 5. Link Blender core if project explicitly touches blender_mcp / blender scripts
    if name.to_ascii_lowercase().contains("blender")
        || dir.join("blender_mcp.py").is_file()
        || dir.join("addon.py").is_file()
    {
        push_unique(&mut linked_runtime_ids, "blender-core");
    }

    // Skip non-project utility folders that have no recognized stack and are not git repos
    if !dotnet_detected && !node_detected && !python_detected && !rust_detected && !is_git_repo {
        return None;
    }

    if is_git_repo {
        push_unique(&mut linked_runtime_ids, "git-core");
    }

    let smoke_cmd = smoke_overrides
        .get(name)
        .cloned()
        .or(inferred_smoke);

    Some(WorkspaceProject {
        id: format!("proj-{}", slugify(name)),
        name: name.to_string(),
        path: dir.to_string_lossy().to_string(),
        workspace_root: workspace_root.to_string(),
        stack,
        risk,
        constraints,
        linked_runtime_ids,
        smoke_cmd,
        has_lockfile,
        is_git_repo,
    })
}

fn analyze_dotnet(
    dir: &Path,
    stack: &mut Vec<String>,
    constraints: &mut Vec<String>,
    linked_runtime_ids: &mut Vec<String>,
    risk: &mut RiskLevel,
    inferred_smoke: &mut Option<String>,
) -> bool {
    let mut sln_files: Vec<PathBuf> = Vec::new();
    let mut csproj_files: Vec<PathBuf> = Vec::new();

    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file() {
                if let Some(ext) = p.extension().and_then(|e| e.to_str()) {
                    if ext.eq_ignore_ascii_case("sln") {
                        sln_files.push(p);
                    } else if ext.eq_ignore_ascii_case("csproj") {
                        csproj_files.push(p);
                    }
                }
            }
        }
    }

    let src_dir = dir.join("src");
    if src_dir.is_dir() {
        collect_csproj_shallow(&src_dir, 2, &mut csproj_files);
    }

    let build_props = dir.join("Directory.Build.props");
    let packages_props = dir.join("Directory.Packages.props");

    if sln_files.is_empty()
        && csproj_files.is_empty()
        && !build_props.is_file()
        && !packages_props.is_file()
    {
        return false;
    }

    push_unique(stack, "C# / .NET");
    push_unique(linked_runtime_ids, "dotnet-sdk-10");
    push_unique(linked_runtime_ids, "vs-build-tools");

    if inferred_smoke.is_none() {
        if let Some(sln) = sln_files.first().and_then(|p| p.file_name()) {
            *inferred_smoke = Some(format!(
                "dotnet build {} --no-restore",
                sln.to_string_lossy()
            ));
        }
    }

    let mut frameworks: BTreeSet<String> = BTreeSet::new();
    let mut xml_paths: Vec<PathBuf> = csproj_files.clone();
    if build_props.is_file() {
        xml_paths.push(build_props);
    }

    for xml_path in &xml_paths {
        if let Ok(content) = fs::read_to_string(xml_path) {
            for tfm in extract_xml_tag_values(&content, "TargetFramework") {
                if !tfm.contains("$(") && !tfm.is_empty() {
                    frameworks.insert(tfm);
                }
            }
            for tfms in extract_xml_tag_values(&content, "TargetFrameworks") {
                for part in tfms.split(';') {
                    let trimmed = part.trim();
                    if !trimmed.is_empty() && !trimmed.contains("$(") {
                        frameworks.insert(trimmed.to_string());
                    }
                }
            }
        }
    }

    if frameworks.len() > 1 {
        let has_net8 = frameworks.iter().any(|f| f.starts_with("net8"));
        let has_net472 = frameworks.iter().any(|f| f.eq_ignore_ascii_case("net472"));
        if has_net8 && has_net472 {
            push_unique(constraints, "双框架混合编译 (net8.0 + net472)");
        } else {
            let joined: Vec<String> = frameworks.iter().cloned().collect();
            push_unique(
                constraints,
                format!("双框架混合编译 ({})", joined.join(" + ")),
            );
        }
        escalate_risk(risk, RiskLevel::Locked);
    } else if let Some(single) = frameworks.iter().next() {
        push_unique(stack, single.clone());
    }

    // Check Directory.Packages.props and csproj files for native-bound packages.
    let mut native_hits: Vec<&str> = Vec::new();
    let mut pkg_scan_files = Vec::new();
    if packages_props.is_file() {
        pkg_scan_files.push(packages_props);
    }
    pkg_scan_files.extend(csproj_files);

    for path in pkg_scan_files {
        if let Ok(content) = fs::read_to_string(&path) {
            for pkg in NATIVE_DOTNET_PACKAGES {
                if content.contains(pkg) && !native_hits.contains(pkg) {
                    native_hits.push(pkg);
                }
            }
        }
    }

    if !native_hits.is_empty() {
        push_unique(
            constraints,
            "含强绑定原生库 (OnnxRuntime/OpenCvSharp/CsWin32)",
        );
        escalate_risk(risk, RiskLevel::Caution);
    }

    true
}

fn collect_csproj_shallow(dir: &Path, depth: usize, out: &mut Vec<PathBuf>) {
    if depth == 0 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("csproj"))
                .unwrap_or(false)
            {
                out.push(path);
            }
        } else if path.is_dir() {
            let name = entry.file_name().to_string_lossy().to_string();
            if !should_ignore_dir(&name) && name != "bin" && name != "obj" {
                collect_csproj_shallow(&path, depth - 1, out);
            }
        }
    }
}

fn extract_xml_tag_values(xml: &str, tag: &str) -> Vec<String> {
    let open = format!("<{tag}");
    let close = format!("</{tag}>");
    let mut values = Vec::new();
    let mut rest = xml;

    while let Some(start) = rest.find(&open) {
        let after_open = &rest[start + open.len()..];
        let Some(gt_idx) = after_open.find('>') else {
            break;
        };
        // Ensure `<TargetFramework>` doesn't accidentally match `<TargetFrameworks>`.
        let attr_part = &after_open[..gt_idx];
        if !attr_part.is_empty() && !attr_part.starts_with(char::is_whitespace) {
            rest = &after_open[gt_idx + 1..];
            continue;
        }
        let body_start = &after_open[gt_idx + 1..];
        if let Some(end_idx) = body_start.find(&close) {
            let val = body_start[..end_idx].trim();
            if !val.is_empty() {
                values.push(val.to_string());
            }
            rest = &body_start[end_idx + close.len()..];
        } else {
            break;
        }
    }

    values
}

fn analyze_node(
    dir: &Path,
    stack: &mut Vec<String>,
    constraints: &mut Vec<String>,
    linked_runtime_ids: &mut Vec<String>,
    risk: &mut RiskLevel,
    inferred_smoke: &mut Option<String>,
) -> bool {
    let pkg_path = dir.join("package.json");
    if !pkg_path.is_file() {
        return false;
    }

    push_unique(stack, "Node.js");
    push_unique(linked_runtime_ids, "nodejs-24");

    if dir.join("pnpm-lock.yaml").is_file() {
        push_unique(linked_runtime_ids, "npm-pnpm");
    }

    let Ok(content) = fs::read_to_string(&pkg_path) else {
        return true;
    };
    let Ok(json) = serde_json::from_str::<Value>(&content) else {
        return true;
    };

    let mut all_deps: BTreeMap<String, String> = BTreeMap::new();
    for section in ["dependencies", "optionalDependencies", "devDependencies"] {
        if let Some(obj) = json.get(section).and_then(|v| v.as_object()) {
            for (k, v) in obj {
                if let Some(ver) = v.as_str() {
                    all_deps.insert(k.clone(), ver.to_string());
                }
            }
        }
    }

    if all_deps.contains_key("vite") {
        push_unique(stack, "Vite");
    }
    if all_deps.contains_key("react") {
        push_unique(stack, "React");
    }
    if all_deps.contains_key("typescript") {
        push_unique(stack, "TypeScript");
    }
    if all_deps.contains_key("@tauri-apps/api") || all_deps.contains_key("@tauri-apps/cli") {
        push_unique(stack, "Tauri");
    }

    if let Some(ver) = all_deps.get("electron") {
        push_unique(stack, "Electron");
        push_unique(constraints, format!("Electron 宿主机版本强绑定 (electron@{ver})"));
        escalate_risk(risk, RiskLevel::Locked);
    }

    if let Some(ver) = all_deps.get("koffi") {
        push_unique(
            constraints,
            format!("含原生 FFI 扩展 koffi@{ver}（对 Node ABI 敏感）"),
        );
        escalate_risk(risk, RiskLevel::Locked);
    }

    let mediapipe_pkgs: Vec<String> = all_deps
        .iter()
        .filter(|(k, _)| k.starts_with("@mediapipe/"))
        .map(|(k, v)| format!("{k}@{v}"))
        .collect();
    if !mediapipe_pkgs.is_empty() {
        push_unique(
            constraints,
            format!("含 MediaPipe 推理依赖 ({})", mediapipe_pkgs.join(", ")),
        );
        escalate_risk(risk, RiskLevel::Locked);
    }

    let rc_pkgs: Vec<String> = all_deps
        .iter()
        .filter(|(_, v)| v.to_ascii_lowercase().contains("-rc"))
        .map(|(k, v)| format!("{k}@{v}"))
        .collect();
    if !rc_pkgs.is_empty() {
        push_unique(
            constraints,
            format!("存在 RC 预发布依赖 ({})", rc_pkgs.join(", ")),
        );
        escalate_risk(risk, RiskLevel::Locked);
    }

    if let Some(engines) = json.get("engines").and_then(|v| v.as_object()) {
        for (engine_name, spec) in engines {
            if let Some(spec_str) = spec.as_str() {
                push_unique(
                    constraints,
                    format!("engines.{engine_name} 约束: {spec_str}"),
                );
            }
        }
    }

    if inferred_smoke.is_none() {
        if let Some(scripts) = json.get("scripts").and_then(|v| v.as_object()) {
            let has_build = scripts.contains_key("build");
            let has_test = scripts.contains_key("test");
            if has_build && has_test {
                *inferred_smoke = Some("cmd /c npm run build && cmd /c npm test".to_string());
            } else if has_build {
                *inferred_smoke = Some("cmd /c npm run build".to_string());
            }
        }
    }

    true
}

fn analyze_python(
    dir: &Path,
    stack: &mut Vec<String>,
    constraints: &mut Vec<String>,
    linked_runtime_ids: &mut Vec<String>,
    risk: &mut RiskLevel,
) -> bool {
    let pyproject = dir.join("pyproject.toml");
    let py_version = dir.join(".python-version");
    let uv_lock = dir.join("uv.lock");
    let requirements = dir.join("requirements.txt");
    let setup_py = dir.join("setup.py");

    let has_manifest =
        pyproject.is_file() || uv_lock.is_file() || requirements.is_file() || setup_py.is_file();

    let mut loose_py_files: Vec<PathBuf> = Vec::new();
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file()
                && p.extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.eq_ignore_ascii_case("py"))
                    .unwrap_or(false)
            {
                loose_py_files.push(p);
            }
        }
    }

    if !has_manifest && !py_version.is_file() && loose_py_files.is_empty() {
        return false;
    }

    push_unique(stack, "Python");
    push_unique(linked_runtime_ids, "uv-manager");

    if py_version.is_file() {
        if let Ok(ver) = fs::read_to_string(&py_version) {
            let trimmed = ver.trim();
            if !trimmed.is_empty() {
                push_unique(constraints, format!("锁定 Python 版本 (.python-version: {trimmed})"));
            }
        }
    }

    if pyproject.is_file() {
        if let Ok(content) = fs::read_to_string(&pyproject) {
            let upper_bound_hits: Vec<String> = content
                .lines()
                .filter(|line| {
                    let trimmed = line.trim();
                    !trimmed.starts_with('#') && (trimmed.contains("<2") || trimmed.contains("< 2"))
                })
                .map(|line| line.trim().trim_matches([',', '"', '\'']).to_string())
                .take(4)
                .collect();

            if !upper_bound_hits.is_empty() {
                push_unique(
                    constraints,
                    format!("存在 <2 版本上限约束 ({})", upper_bound_hits.join("; ")),
                );
                escalate_risk(risk, RiskLevel::Caution);
            }
        }
    }

    if requirements.is_file() {
        if let Ok(content) = fs::read_to_string(&requirements) {
            let upper_bound_hits: Vec<String> = content
                .lines()
                .filter(|line| {
                    let trimmed = line.trim();
                    !trimmed.starts_with('#') && (trimmed.contains("<2") || trimmed.contains("< 2"))
                })
                .map(|line| line.trim().to_string())
                .take(4)
                .collect();

            if !upper_bound_hits.is_empty() {
                push_unique(
                    constraints,
                    format!(
                        "requirements.txt 存在 <2 上限约束 ({})",
                        upper_bound_hits.join("; ")
                    ),
                );
                escalate_risk(risk, RiskLevel::Caution);
            }
        }
    }

    if !has_manifest && !loose_py_files.is_empty() {
        let mut detected_imports: BTreeSet<&str> = BTreeSet::new();
        for py_file in loose_py_files.iter().take(20) {
            if let Ok(content) = fs::read_to_string(py_file) {
                for line in content.lines().take(200) {
                    let trimmed = line.trim();
                    if !(trimmed.starts_with("import ") || trimmed.starts_with("from ")) {
                        continue;
                    }
                    for lib in IMPLICIT_PYTHON_LIBS {
                        if trimmed.contains(lib) {
                            detected_imports.insert(lib);
                        }
                    }
                }
            }
        }

        if detected_imports.is_empty() {
            push_unique(
                constraints,
                "无依赖清单 (pyproject.toml / requirements.txt)，存在隐式全局 Python 脚本依赖",
            );
        } else {
            let libs: Vec<&str> = detected_imports.into_iter().collect();
            push_unique(
                constraints,
                format!(
                    "无依赖清单，检测到隐式全局 Python 依赖 ({})",
                    libs.join(", ")
                ),
            );
        }
        escalate_risk(risk, RiskLevel::Caution);
    }

    true
}

fn analyze_rust(
    dir: &Path,
    stack: &mut Vec<String>,
    constraints: &mut Vec<String>,
    linked_runtime_ids: &mut Vec<String>,
    inferred_smoke: &mut Option<String>,
) -> bool {
    let root_cargo = dir.join("Cargo.toml");
    let tauri_cargo = dir.join("src-tauri").join("Cargo.toml");

    if !root_cargo.is_file() && !tauri_cargo.is_file() {
        return false;
    }

    push_unique(stack, "Rust");
    push_unique(linked_runtime_ids, "rust-stable");
    push_unique(linked_runtime_ids, "vs-build-tools");

    if tauri_cargo.is_file() {
        push_unique(stack, "Tauri");
        push_unique(constraints, "Tauri 混合架构（依赖 Rust + MSVC + WebView2）");
    }

    if inferred_smoke.is_none() && root_cargo.is_file() {
        *inferred_smoke = Some("cargo check".to_string());
    }

    true
}
