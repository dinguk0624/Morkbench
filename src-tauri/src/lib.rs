use serde::Serialize;
use std::process::Command;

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
    let (gpus, gpu_scan_note) = nvidia_gpus();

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
        Some((
            total.trim().parse::<u64>().ok()?.checked_mul(1024)?,
            available.trim().parse::<u64>().ok()?.checked_mul(1024)?,
        ))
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
            "NVIDIA GPU bilgisi alınamadı. Bu, NVIDIA GPU olmadığı anlamına gelmez; AMD, Intel ve Apple GPU algılama henüz eklenmedi."
                .to_string(),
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
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![scan_hardware])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::{bytes_to_gib, scan_hardware};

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
}
