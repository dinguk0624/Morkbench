use serde::Serialize;
use std::{
    fs,
    io::{BufRead, BufReader},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, Manager, State, path::BaseDirectory};

#[derive(Default)]
pub struct TrainingProcess {
    child: Arc<Mutex<Option<Child>>>,
    stop_requested: Arc<AtomicBool>,
}

impl Drop for TrainingProcess {
    fn drop(&mut self) {
        self.stop_requested.store(true, Ordering::SeqCst);
        if let Ok(mut child) = self.child.lock() {
            if let Some(child) = child.as_mut() {
                let _ = child.kill();
            }
        }
    }
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct TrainingFinished {
    successful: bool,
    stopped: bool,
    exit_code: Option<i32>,
}

#[tauri::command]
pub fn start_local_finetuning(
    app: AppHandle,
    process: State<'_, TrainingProcess>,
    model_id: String,
    dataset_path: String,
    confirmed_model_download: bool,
) -> Result<String, String> {
    let model_id = model_id.trim();
    if model_id.is_empty() || model_id.len() > 200 || model_id.chars().any(char::is_control) {
        return Err("Geçerli bir model adı veya Hugging Face model kimliği gir.".into());
    }
    if !confirmed_model_download {
        return Err("Model dosyalarının indirilmesi için açık onay gerekli.".into());
    }
    let dataset_path = PathBuf::from(dataset_path);
    validate_dataset(&dataset_path)?;
    let script_path = training_script(&app)?;
    let output_path = training_output_dir(&app)?;
    fs::create_dir_all(&output_path).map_err(|error| error.to_string())?;

    let mut child_state = process.child.lock().map_err(|error| error.to_string())?;
    if let Some(child) = child_state.as_mut() {
        if child
            .try_wait()
            .map_err(|error| format!("Eğitim süreci kontrol edilemedi: {error}"))?
            .is_none()
        {
            return Err("Bir eğitim işi zaten çalışıyor.".into());
        }
        *child_state = None;
    }

    let python = if cfg!(windows) { "python" } else { "python3" };
    let mut child = Command::new(python)
        .arg("-u")
        .arg(&script_path)
        .arg("--model")
        .arg(model_id)
        .arg("--dataset")
        .arg(&dataset_path)
        .arg("--output")
        .arg(&output_path)
        .env("PYTHONUNBUFFERED", "1")
        .env("HF_HUB_DISABLE_TELEMETRY", "1")
        .env("DO_NOT_TRACK", "1")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|error| {
            format!(
                "Python çalıştırılamadı ({python}): {error}. Python 3 ve eğitim paketleri gerekli."
            )
        })?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    process.stop_requested.store(false, Ordering::SeqCst);
    *child_state = Some(child);
    drop(child_state);

    if let Some(stdout) = stdout {
        emit_lines(app.clone(), stdout);
    }
    if let Some(stderr) = stderr {
        emit_lines(app.clone(), stderr);
    }
    watch_process(
        app,
        process.inner().child.clone(),
        process.inner().stop_requested.clone(),
    );
    Ok(output_path.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn stop_local_finetuning(process: State<'_, TrainingProcess>) -> Result<(), String> {
    let mut child = process.child.lock().map_err(|error| error.to_string())?;
    let Some(child) = child.as_mut() else {
        return Err("Çalışan eğitim işi yok.".into());
    };
    process.stop_requested.store(true, Ordering::SeqCst);
    child
        .kill()
        .map_err(|error| format!("Eğitim durdurulamadı: {error}"))
}

fn validate_dataset(path: &Path) -> Result<(), String> {
    let metadata =
        fs::metadata(path).map_err(|error| format!("Veri dosyası okunamadı: {error}"))?;
    let extension = path
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default();
    if !metadata.is_file() || extension != "jsonl" {
        return Err("Fine-tuning için bir .jsonl veri dosyası seç.".into());
    }
    if metadata.len() == 0 || metadata.len() > 100 * 1024 * 1024 {
        return Err("JSONL veri dosyası boş veya 100 MiB sınırını aşıyor.".into());
    }
    Ok(())
}

fn training_script(app: &AppHandle) -> Result<PathBuf, String> {
    let bundled = app
        .path()
        .resolve("resources/train_lora.py", BaseDirectory::Resource);
    if let Ok(path) = bundled {
        if path.is_file() {
            return Ok(path);
        }
    }
    let development = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/train_lora.py");
    development
        .is_file()
        .then_some(development)
        .ok_or_else(|| "Dahili fine-tuning çalıştırıcısı bulunamadı.".into())
}

fn training_output_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();
    app.path()
        .app_data_dir()
        .map(|path| path.join("training").join(format!("lora-{timestamp}")))
        .map_err(|error| error.to_string())
}

fn emit_lines<R: std::io::Read + Send + 'static>(app: AppHandle, stream: R) {
    thread::spawn(move || {
        for line in BufReader::new(stream).lines() {
            match line {
                Ok(line) => {
                    let _ = app.emit("training-log", line);
                }
                Err(error) => {
                    let _ = app.emit("training-log", format!("Output read error: {error}"));
                    break;
                }
            }
        }
    });
}

fn watch_process(
    app: AppHandle,
    child_state: Arc<Mutex<Option<Child>>>,
    stop_requested: Arc<AtomicBool>,
) {
    thread::spawn(move || {
        loop {
            let result = {
                let mut child = match child_state.lock() {
                    Ok(child) => child,
                    Err(_) => return,
                };
                let Some(process) = child.as_mut() else {
                    return;
                };
                process.try_wait()
            };
            match result {
                Ok(Some(status)) => {
                    if let Ok(mut child) = child_state.lock() {
                        *child = None;
                    }
                    let _ = app.emit(
                        "training-finished",
                        TrainingFinished {
                            successful: status.success(),
                            stopped: stop_requested.load(Ordering::SeqCst),
                            exit_code: status.code(),
                        },
                    );
                    break;
                }
                Ok(None) => thread::sleep(Duration::from_millis(500)),
                Err(error) => {
                    let _ = app.emit("training-log", format!("Process status error: {error}"));
                    break;
                }
            }
        }
    });
}
