use reqwest::header::ACCEPT;
use serde::Serialize;
use std::time::Duration;
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

const MAX_ARCHIVE_BYTES: usize = 100 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrainerReview {
    owner: String,
    repository: String,
    description: Option<String>,
    default_branch: String,
    revision: String,
    license: Option<String>,
    stars: u64,
    dependencies: Vec<String>,
    risky_files: Vec<String>,
    archive_url: String,
}

#[tauri::command]
pub async fn review_trainer(owner: String, repository: String) -> Result<TrainerReview, String> {
    validate_repo_part(&owner)?;
    validate_repo_part(&repository)?;
    let client = github_client()?;
    let api = format!("https://api.github.com/repos/{owner}/{repository}");
    let metadata = client
        .get(&api)
        .send()
        .await
        .map_err(|error| format!("GitHub deposu alınamadı: {error}"))?
        .error_for_status()
        .map_err(|error| format!("GitHub deposu bulunamadı veya erişilemiyor: {error}"))?
        .json::<serde_json::Value>()
        .await
        .map_err(|error| format!("GitHub depo bilgisi okunamadı: {error}"))?;
    let default_branch = metadata["default_branch"]
        .as_str()
        .ok_or("Depoda varsayılan dal bilgisi yok.")?
        .to_string();
    let license = metadata["license"]["spdx_id"]
        .as_str()
        .filter(|value| *value != "NOASSERTION")
        .map(str::to_string);
    let commit = client
        .get(format!("{api}/commits/{default_branch}"))
        .send()
        .await
        .map_err(|error| format!("Depo revizyonu alınamadı: {error}"))?
        .error_for_status()
        .map_err(|error| format!("Depo revizyonu okunamadı: {error}"))?
        .json::<serde_json::Value>()
        .await
        .map_err(|error| format!("Depo revizyonu okunamadı: {error}"))?;
    let revision = commit["sha"]
        .as_str()
        .ok_or("GitHub yanıtında commit SHA'sı yok.")?
        .to_string();
    let tree = client
        .get(format!("{api}/git/trees/{revision}?recursive=1"))
        .send()
        .await
        .map_err(|error| format!("Depo dosya listesi alınamadı: {error}"))?
        .error_for_status()
        .map_err(|error| format!("Depo dosya listesi okunamadı: {error}"))?
        .json::<serde_json::Value>()
        .await
        .map_err(|error| format!("Depo dosya listesi okunamadı: {error}"))?;
    let files = tree["tree"]
        .as_array()
        .ok_or("GitHub yanıtında dosya listesi yok.")?;
    let dependencies = files
        .iter()
        .filter_map(|entry| entry["path"].as_str())
        .filter(|path| {
            matches!(
                PathBuf::from(path)
                    .file_name()
                    .and_then(|name| name.to_str())
                    .unwrap_or_default(),
                "requirements.txt"
                    | "pyproject.toml"
                    | "Cargo.toml"
                    | "package.json"
                    | "environment.yml"
                    | "environment.yaml"
            )
        })
        .take(20)
        .map(str::to_string)
        .collect();
    let risky_files = files
        .iter()
        .filter_map(|entry| entry["path"].as_str())
        .filter(|path| {
            let name = PathBuf::from(path)
                .file_name()
                .and_then(|value| value.to_str())
                .unwrap_or_default()
                .to_ascii_lowercase();
            name.starts_with("install")
                || name.starts_with("setup")
                || name.ends_with(".sh")
                || name.ends_with(".ps1")
                || name.ends_with(".bat")
                || name.ends_with(".cmd")
        })
        .take(20)
        .map(str::to_string)
        .collect();
    let archive_url =
        format!("https://api.github.com/repos/{owner}/{repository}/zipball/{revision}");

    Ok(TrainerReview {
        owner,
        repository,
        description: metadata["description"].as_str().map(str::to_string),
        default_branch,
        revision,
        license,
        stars: metadata["stargazers_count"].as_u64().unwrap_or_default(),
        dependencies,
        risky_files,
        archive_url,
    })
}

#[tauri::command]
pub async fn download_trainer(
    app: AppHandle,
    owner: String,
    repository: String,
    revision: String,
) -> Result<String, String> {
    validate_repo_part(&owner)?;
    validate_repo_part(&repository)?;
    if revision.len() != 40 || !revision.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err("İndirme için 40 karakterli sabit commit SHA'sı gerekli.".into());
    }
    let client = github_client()?;
    let response = client
        .get(format!(
            "https://api.github.com/repos/{owner}/{repository}/zipball/{revision}"
        ))
        .header(ACCEPT, "application/vnd.github+json")
        .send()
        .await
        .map_err(|error| format!("GitHub arşivi indirilemedi: {error}"))?
        .error_for_status()
        .map_err(|error| format!("GitHub arşivi indirilemedi: {error}"))?;
    if response
        .content_length()
        .is_some_and(|length| length > MAX_ARCHIVE_BYTES as u64)
    {
        return Err("Depo arşivi 100 MiB sınırını aşıyor.".into());
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|error| format!("GitHub arşivi okunamadı: {error}"))?;
    if bytes.len() > MAX_ARCHIVE_BYTES {
        return Err("Depo arşivi 100 MiB sınırını aşıyor.".into());
    }
    if !bytes.starts_with(b"PK\x03\x04") {
        return Err("GitHub yanıtı geçerli bir ZIP arşivi değil.".into());
    }
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("trainer-archives");
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let path = folder.join(format!("{owner}-{repository}-{revision}.zip"));
    fs::write(&path, bytes).map_err(|error| error.to_string())?;
    Ok(path.to_string_lossy().into_owned())
}

fn github_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent("Morkbench/0.1 (trainer review)")
        .timeout(Duration::from_secs(180))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            let url = attempt.url();
            let allowed = url.scheme() == "https"
                && matches!(
                    url.host_str(),
                    Some("api.github.com")
                        | Some("github.com")
                        | Some("codeload.github.com")
                        | Some("objects.githubusercontent.com")
                );
            if attempt.previous().len() >= 5 || !allowed {
                attempt.stop()
            } else {
                attempt.follow()
            }
        }))
        .build()
        .map_err(|error| error.to_string())
}

fn validate_repo_part(value: &str) -> Result<(), String> {
    if value.is_empty()
        || value.len() > 100
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.'))
        || value == "."
        || value == ".."
    {
        return Err("Geçersiz GitHub sahip veya depo adı.".into());
    }
    Ok(())
}
