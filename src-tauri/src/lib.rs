use serde::Serialize;
use std::process::Command;

mod rag;
mod trainers;
mod training;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HardwareProfile {
    operating_system: String,
    architecture: String,
    cpu_threads: usize,
    total_memory_gib: Option<f64>,
    available_memory_gib: Option<f64>,
    gpus: Vec<GpuInfo>,
    gpu_scan_note: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GpuInfo {
    name: String,
    total_memory_gib: Option<f64>,
    available_memory_gib: Option<f64>,
}

#[tauri::command]
fn scan_hardware() -> HardwareProfile {
    let (total_memory, available_memory) = system_memory();
    let (gpus, gpu_scan_note) = scan_gpus();

    HardwareProfile {
        operating_system: std::env::consts::OS.to_string(),
        architecture: std::env::consts::ARCH.to_string(),
        cpu_threads: std::thread::available_parallelism()
            .map(|threads| threads.get())
            .unwrap_or(1),
        total_memory_gib: total_memory.map(bytes_to_gib),
        available_memory_gib: available_memory.map(bytes_to_gib),
        gpus,
        gpu_scan_note,
    }
}

#[cfg(target_os = "linux")]
fn system_memory() -> (Option<u64>, Option<u64>) {
    let Ok(contents) = std::fs::read_to_string("/proc/meminfo") else {
        return (None, None);
    };

    let mut total = None;
    let mut available = None;
    for line in contents.lines() {
        let Some((key, value)) = line.split_once(':') else {
            continue;
        };
        let Some(kibibytes) = value
            .split_whitespace()
            .next()
            .and_then(|v| v.parse::<u64>().ok())
        else {
            continue;
        };
        match key {
            "MemTotal" => total = kibibytes.checked_mul(1024),
            "MemAvailable" => available = kibibytes.checked_mul(1024),
            _ => {}
        }
    }

    (total, available)
}

#[cfg(target_os = "macos")]
fn system_memory() -> (Option<u64>, Option<u64>) {
    let total = run_command("sysctl", &["-n", "hw.memsize"])
        .and_then(|output| output.trim().parse::<u64>().ok());
    (total, None)
}

#[cfg(target_os = "windows")]
fn system_memory() -> (Option<u64>, Option<u64>) {
    let script = "$os = Get-CimInstance Win32_OperatingSystem; \"{0},{1}\" -f $os.TotalVisibleMemorySize, $os.FreePhysicalMemory";
    let values = run_command(
        "powershell.exe",
        &["-NoProfile", "-NonInteractive", "-Command", script],
    )
    .and_then(|output| {
        let (total, available) = output.trim().split_once(',')?;
        let total = total.trim().parse::<u64>().ok()?.checked_mul(1024)?;
        let available = available.trim().parse::<u64>().ok()?.checked_mul(1024)?;
        Some((Some(total), Some(available)))
    });

    values.unwrap_or((None, None))
}

#[cfg(not(any(target_os = "linux", target_os = "macos", target_os = "windows")))]
fn system_memory() -> (Option<u64>, Option<u64>) {
    (None, None)
}

fn nvidia_gpus() -> (Vec<GpuInfo>, String) {
    let Some(output) = run_command(
        "nvidia-smi",
        &[
            "--query-gpu=name,memory.total,memory.free",
            "--format=csv,noheader,nounits",
        ],
    ) else {
        return (
            Vec::new(),
            "NVIDIA GPU bilgisi nvidia-smi üzerinden alınamadı.".to_string(),
        );
    };

    let gpus = output
        .lines()
        .filter_map(|line| {
            let mut fields = line.splitn(3, ',').map(str::trim);
            let name = fields.next()?.to_string();
            let total_memory_gib = fields
                .next()
                .and_then(|value| value.parse::<f64>().ok())
                .map(|mib| mib / 1024.0);
            let available_memory_gib = fields
                .next()
                .and_then(|value| value.parse::<f64>().ok())
                .map(|mib| mib / 1024.0);
            Some(GpuInfo {
                name,
                total_memory_gib,
                available_memory_gib,
            })
        })
        .collect::<Vec<_>>();

    if gpus.is_empty() {
        (
            gpus,
            "NVIDIA GPU bulundu ancak bellek bilgisi okunamadı. GPU desteği için kesin öneri verilemiyor."
                .to_string(),
        )
    } else {
        (
            gpus,
            "NVIDIA GPU bilgisi nvidia-smi üzerinden alındı.".to_string(),
        )
    }
}

fn scan_gpus() -> (Vec<GpuInfo>, String) {
    let (nvidia, nvidia_note) = nvidia_gpus();
    if !nvidia.is_empty() {
        return (nvidia, nvidia_note);
    }

    #[cfg(target_os = "windows")]
    {
        let (gpus, note) = windows_gpus();
        if !gpus.is_empty() {
            return (gpus, note);
        }
    }
    #[cfg(target_os = "macos")]
    {
        let (gpus, note) = macos_gpus();
        if !gpus.is_empty() {
            return (gpus, note);
        }
    }
    #[cfg(target_os = "linux")]
    {
        let gpus = linux_display_devices();
        if !gpus.is_empty() {
            return (
                gpus,
                "GPU adları lspci üzerinden alındı; ayrılmış VRAM bilgisi alınamadı.".into(),
            );
        }
    }

    (
        Vec::new(),
        "Desteklenen GPU kaynaklarından bilgi alınamadı; donanım olmayabilir veya sürücü aracı eksik olabilir."
            .into(),
    )
}

#[cfg(target_os = "windows")]
fn windows_gpus() -> (Vec<GpuInfo>, String) {
    let script = "$g = Get-CimInstance Win32_VideoController | ForEach-Object { @{ name = $_.Name; memory = $_.AdapterRAM } }; ConvertTo-Json -Compress -InputObject @($g)";
    let Some(output) = run_command(
        "powershell.exe",
        &["-NoProfile", "-NonInteractive", "-Command", script],
    ) else {
        return (Vec::new(), "Windows GPU bilgisi alınamadı.".into());
    };
    let Ok(value) = serde_json::from_str::<serde_json::Value>(&output) else {
        return (Vec::new(), "Windows GPU yanıtı çözümlenemedi.".into());
    };
    let entries = value.as_array().cloned().unwrap_or_else(|| vec![value]);
    let gpus = entries
        .iter()
        .filter_map(|entry| {
            let name = entry["name"].as_str()?.trim();
            if name.is_empty() {
                return None;
            }
            let total_memory_gib = entry["memory"]
                .as_u64()
                .filter(|bytes| *bytes > 0)
                .map(bytes_to_gib);
            Some(GpuInfo {
                name: name.to_string(),
                total_memory_gib,
                available_memory_gib: None,
            })
        })
        .collect::<Vec<_>>();
    (
        gpus,
        "GPU adı Windows WMI üzerinden alındı; boş VRAM bilgisi mevcut değil.".into(),
    )
}

#[cfg(target_os = "macos")]
fn macos_gpus() -> (Vec<GpuInfo>, String) {
    let Some(output) = run_command("system_profiler", &["SPDisplaysDataType", "-json"]) else {
        return (Vec::new(), "macOS GPU bilgisi alınamadı.".into());
    };
    let Ok(value) = serde_json::from_str::<serde_json::Value>(&output) else {
        return (Vec::new(), "macOS GPU yanıtı çözümlenemedi.".into());
    };
    let gpus = value["SPDisplaysDataType"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|entry| {
            let name = [
                entry["sppci_model"].as_str(),
                entry["spdisplays_vendor"].as_str(),
            ]
            .into_iter()
            .flatten()
            .find(|value| !value.trim().is_empty())?;
            let total_memory_gib = entry["spdisplays_vram"]
                .as_str()
                .and_then(parse_display_memory_gib);
            Some(GpuInfo {
                name: name.to_string(),
                total_memory_gib,
                available_memory_gib: None,
            })
        })
        .collect::<Vec<_>>();
    (
        gpus,
        "GPU adı system_profiler üzerinden alındı; Apple Silicon GPU belleği sistem RAM'iyle ortaktır.".into(),
    )
}

#[cfg(target_os = "linux")]
fn linux_display_devices() -> Vec<GpuInfo> {
    let Some(output) = run_command("lspci", &[]) else {
        return Vec::new();
    };
    parse_lspci_output(&output)
}

fn parse_lspci_output(output: &str) -> Vec<GpuInfo> {
    output
        .lines()
        .filter(|line| {
            let lower = line.to_ascii_lowercase();
            lower.contains("vga compatible controller")
                || lower.contains("3d controller")
                || lower.contains("display controller")
        })
        .filter_map(|line| {
            let name = line.rsplit_once(": ")?.1.trim();
            (!name.is_empty()).then(|| GpuInfo {
                name: name.to_string(),
                total_memory_gib: None,
                available_memory_gib: None,
            })
        })
        .collect()
}

#[cfg(target_os = "macos")]
fn parse_display_memory_gib(value: &str) -> Option<f64> {
    let lower = value.to_ascii_lowercase();
    let amount = lower
        .split_whitespace()
        .next()
        .and_then(|part| part.parse::<f64>().ok())?;
    if lower.contains("gib") {
        Some(amount)
    } else if lower.contains("gb") {
        Some(amount * 1_000_000_000.0 / 1_073_741_824.0)
    } else if lower.contains("mb") {
        Some(amount / 1024.0)
    } else {
        None
    }
}

fn run_command(program: &str, args: &[&str]) -> Option<String> {
    let output = Command::new(program).args(args).output().ok()?;
    output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).into_owned())
}

fn bytes_to_gib(bytes: u64) -> f64 {
    bytes as f64 / 1_073_741_824.0
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(training::TrainingProcess::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            scan_hardware,
            rag::index_documents,
            rag::list_documents,
            rag::remove_document,
            rag::ask_knowledge_base,
            trainers::review_trainer,
            trainers::download_trainer,
            training::start_local_finetuning,
            training::stop_local_finetuning
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::{bytes_to_gib, parse_lspci_output, scan_hardware};

    #[test]
    fn converts_bytes_to_gibibytes() {
        assert_eq!(bytes_to_gib(1_073_741_824), 1.0);
    }

    #[test]
    fn scan_reports_platform_and_available_cpu_threads() {
        let profile = scan_hardware();
        assert_eq!(profile.operating_system, std::env::consts::OS);
        assert!(profile.cpu_threads > 0);
    }

    #[test]
    fn parses_linux_display_device_names_without_claiming_vram() {
        let gpus = parse_lspci_output(
            "00:02.0 VGA compatible controller: Intel Corporation UHD Graphics\n\
             01:00.0 3D controller: Advanced Micro Devices, Inc. Radeon RX",
        );
        assert_eq!(gpus.len(), 2);
        assert_eq!(gpus[0].name, "Intel Corporation UHD Graphics");
        assert_eq!(gpus[1].name, "Advanced Micro Devices, Inc. Radeon RX");
        assert!(gpus.iter().all(|gpu| gpu.total_memory_gib.is_none()));
    }
}
