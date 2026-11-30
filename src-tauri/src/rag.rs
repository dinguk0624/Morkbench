use reqwest::{Url, header};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    hash::{Hash, Hasher},
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};

const MAX_FILE_BYTES: u64 = 25 * 1024 * 1024;
const MAX_INDEX_BYTES: u64 = 100 * 1024 * 1024;
const CHUNK_WORDS: usize = 220;
const CHUNK_OVERLAP: usize = 40;

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Chunk {
    id: String,
    source: String,
    number: usize,
    text: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentSummary {
    id: String,
    name: String,
    chunks: usize,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AskRequest {
    query: String,
    provider: String,
    endpoint: String,
    model: String,
    api_key: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Answer {
    text: String,
    sources: Vec<Source>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    name: String,
    excerpt: String,
}

#[tauri::command]
pub fn index_documents(app: AppHandle, paths: Vec<String>) -> Result<Vec<DocumentSummary>, String> {
    if paths.is_empty() {
        return Err("Önce en az bir .txt veya .md dosyası seç.".into());
    }

    let mut chunks = read_index(&app)?;
    let mut added = Vec::new();
    for path in paths {
        let file_path = PathBuf::from(&path)
            .canonicalize()
            .map_err(|error| error.to_string())?;
        let id = document_id(&file_path);
        let extension = file_path
            .extension()
            .and_then(|value| value.to_str())
            .unwrap_or_default()
            .to_ascii_lowercase();
        if !matches!(extension.as_str(), "txt" | "md") {
            return Err(format!(
                "Desteklenmeyen dosya türü: {}",
                file_path.display()
            ));
        }
        let metadata = fs::metadata(&file_path).map_err(|error| error.to_string())?;
        if metadata.len() > MAX_FILE_BYTES {
            return Err(format!(
                "{} dosyası 25 MiB sınırını aşıyor.",
                file_path.display()
            ));
        }
        let text = fs::read_to_string(&file_path)
            .map_err(|error| format!("{} okunamadı: {error}", file_path.display()))?;
        if text.trim().is_empty() {
            return Err(format!("{} boş metin içeriyor.", file_path.display()));
        }
        let name = file_path
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("document")
            .to_string();
        chunks.retain(|chunk| chunk.id != id);
        let document_chunks = split_into_chunks(&id, &name, &text);
        added.push(DocumentSummary {
            id,
            name,
            chunks: document_chunks.len(),
        });
        chunks.extend(document_chunks);
    }

    let serialized = serde_json::to_vec(&chunks).map_err(|error| error.to_string())?;
    if serialized.len() as u64 > MAX_INDEX_BYTES {
        return Err("Yerel bilgi tabanı 100 MiB sınırını aşıyor.".into());
    }
    let index_path = index_path(&app)?;
    if let Some(parent) = index_path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::write(index_path, serialized).map_err(|error| error.to_string())?;
    Ok(added)
}

#[tauri::command]
pub fn list_documents(app: AppHandle) -> Result<Vec<DocumentSummary>, String> {
    let chunks = read_index(&app)?;
    let mut documents = std::collections::BTreeMap::<String, (String, usize)>::new();
    for chunk in chunks {
        let document = documents
            .entry(chunk.id)
            .or_insert_with(|| (chunk.source, 0));
        document.1 += 1;
    }
    Ok(documents
        .into_iter()
        .map(|(id, (name, chunks))| DocumentSummary { id, name, chunks })
        .collect())
}

#[tauri::command]
pub fn remove_document(app: AppHandle, id: String) -> Result<(), String> {
    let mut chunks = read_index(&app)?;
    chunks.retain(|chunk| chunk.id != id);
    write_index(&app, &chunks)
}

#[tauri::command]
pub async fn ask_knowledge_base(app: AppHandle, request: AskRequest) -> Result<Answer, String> {
    let question = request.query.trim();
    if question.is_empty() || question.len() > 4000 {
        return Err("Sorunu boş bırakma ve 4.000 karakterin altında tut.".into());
    }
    let chunks = read_index(&app)?;
    let terms = tokenize(question);
    if terms.is_empty() {
        return Err("Arama için anlamlı bir soru gir.".into());
    }
    let matches = ranked_chunks(&chunks, &terms);
    if matches.is_empty() {
        return Err("Bilgi tabanında bu soruyla eşleşen bir bölüm bulunamadı.".into());
    }

    let sources = matches
        .iter()
        .map(|(_, chunk)| Source {
            name: format!("{} · bölüm {}", chunk.source, chunk.number),
            excerpt: truncate(&chunk.text, 360),
        })
        .collect::<Vec<_>>();
    let context = matches
        .iter()
        .enumerate()
        .map(|(index, (_, chunk))| format!("[{}] {}\n{}", index + 1, chunk.source, chunk.text))
        .collect::<Vec<_>>()
        .join("\n\n");
    let prompt = format!(
        "Yalnızca aşağıdaki kaynak parçalarını kullanarak soruyu yanıtla. Kaynaklarda cevap yoksa bunu açıkça söyle. Önemli iddiaların sonuna [1] biçiminde kaynak numarası ekle.\n\nKaynaklar:\n{context}\n\nSoru: {question}"
    );

    let text = match request.provider.as_str() {
        "ollama" => ask_ollama(&request.endpoint, &request.model, &prompt).await?,
        "openai-compatible" => {
            ask_openai_compatible(
                &request.endpoint,
                &request.model,
                request.api_key.as_deref().unwrap_or_default(),
                &prompt,
            )
            .await?
        }
        _ => return Err("Desteklenmeyen model sağlayıcısı.".into()),
    };
    Ok(Answer { text, sources })
}

fn split_into_chunks(id: &str, source: &str, text: &str) -> Vec<Chunk> {
    let words = text.split_whitespace().collect::<Vec<_>>();
    let mut chunks = Vec::new();
    let mut start = 0;
    while start < words.len() {
        let end = (start + CHUNK_WORDS).min(words.len());
        chunks.push(Chunk {
            id: id.to_string(),
            source: source.to_string(),
            number: chunks.len() + 1,
            text: words[start..end].join(" "),
        });
        if end == words.len() {
            break;
        }
        start = end.saturating_sub(CHUNK_OVERLAP);
    }
    chunks
}

fn document_id(path: &Path) -> String {
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    path.hash(&mut hasher);
    format!("{:016x}", hasher.finish())
}

fn tokenize(text: &str) -> Vec<String> {
    text.split(|character: char| !character.is_alphanumeric())
        .filter(|word| word.chars().count() > 1)
        .map(str::to_lowercase)
        .collect()
}

fn ranked_chunks<'a>(chunks: &'a [Chunk], terms: &[String]) -> Vec<(usize, &'a Chunk)> {
    let mut matches = chunks
        .iter()
        .map(|chunk| {
            let body = tokenize(&chunk.text);
            let score = terms.iter().filter(|term| body.contains(*term)).count();
            (score, chunk)
        })
        .filter(|(score, _)| *score > 0)
        .collect::<Vec<_>>();
    matches.sort_by(|left, right| right.0.cmp(&left.0));
    matches.truncate(4);
    matches
}

async fn ask_ollama(endpoint: &str, model: &str, prompt: &str) -> Result<String, String> {
    let endpoint = endpoint.trim_end_matches('/');
    let url = validated_url(
        &if endpoint.ends_with("/api/chat") {
            endpoint.to_string()
        } else {
            format!("{endpoint}/api/chat")
        },
        true,
    )?;
    let response = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(90))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|error| error.to_string())?
        .post(url)
        .json(&serde_json::json!({
            "model": model,
            "stream": false,
            "messages": [{"role": "user", "content": prompt}]
        }))
        .send()
        .await
        .map_err(|error| format!("Ollama'ya bağlanılamadı: {error}"))?
        .error_for_status()
        .map_err(|error| format!("Ollama isteği başarısız: {error}"))?
        .json::<serde_json::Value>()
        .await
        .map_err(|error| format!("Ollama yanıtı okunamadı: {error}"))?;
    response["message"]["content"]
        .as_str()
        .map(str::to_string)
        .ok_or_else(|| "Ollama yanıtında cevap metni yok.".into())
}

async fn ask_openai_compatible(
    endpoint: &str,
    model: &str,
    api_key: &str,
    prompt: &str,
) -> Result<String, String> {
    if api_key.trim().is_empty() {
        return Err("Bulut sağlayıcısı için API anahtarı gerekli.".into());
    }
    let base = endpoint.trim_end_matches('/');
    let path = if base.ends_with("/v1") {
        "/chat/completions"
    } else {
        "/v1/chat/completions"
    };
    let url = validated_url(&format!("{base}{path}"), false)?;
    let response = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(90))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|error| error.to_string())?
        .post(url)
        .header(header::AUTHORIZATION, format!("Bearer {}", api_key.trim()))
        .json(&serde_json::json!({
            "model": model,
            "messages": [{"role": "user", "content": prompt}]
        }))
        .send()
        .await
        .map_err(|error| format!("API sağlayıcısına bağlanılamadı: {error}"))?
        .error_for_status()
        .map_err(|error| format!("API sağlayıcısı isteği başarısız: {error}"))?
        .json::<serde_json::Value>()
        .await
        .map_err(|error| format!("API yanıtı okunamadı: {error}"))?;
    response["choices"][0]["message"]["content"]
        .as_str()
        .map(str::to_string)
        .ok_or_else(|| "API yanıtında cevap metni yok.".into())
}

fn validated_url(value: &str, local_only: bool) -> Result<Url, String> {
    let url = Url::parse(value).map_err(|_| "Geçerli bir API URL'si gir.".to_string())?;
    let host = url.host_str().unwrap_or_default();
    let local_host = matches!(host, "localhost" | "127.0.0.1" | "::1");
    if !url.username().is_empty() || url.password().is_some() || url.query().is_some() {
        return Err("API adresinde kullanıcı bilgisi veya sorgu parametresi kullanma.".into());
    }
    if url.scheme() != "https" && !(url.scheme() == "http" && local_host) {
        return Err(
            "HTTP yalnızca localhost için kabul edilir; uzak sağlayıcı HTTPS kullanmalı.".into(),
        );
    }
    if local_only && !local_host {
        return Err(
            "Ollama bağlantısı yalnızca bu bilgisayardaki localhost adresine yapılabilir.".into(),
        );
    }
    Ok(url)
}

fn truncate(text: &str, max_chars: usize) -> String {
    let mut result = text.chars().take(max_chars).collect::<String>();
    if text.chars().count() > max_chars {
        result.push('…');
    }
    result
}

fn index_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|path| path.join("knowledge-index.json"))
        .map_err(|error| error.to_string())
}

fn read_index(app: &AppHandle) -> Result<Vec<Chunk>, String> {
    let path = index_path(app)?;
    match fs::read(path) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|error| error.to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(Vec::new()),
        Err(error) => Err(error.to_string()),
    }
}

fn write_index(app: &AppHandle, chunks: &[Chunk]) -> Result<(), String> {
    let path = index_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let serialized = serde_json::to_vec(chunks).map_err(|error| error.to_string())?;
    if serialized.len() as u64 > MAX_INDEX_BYTES {
        return Err("Yerel bilgi tabanı 100 MiB sınırını aşıyor.".into());
    }
    fs::write(path, serialized).map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::{Chunk, ranked_chunks, split_into_chunks, tokenize, validated_url};

    #[test]
    fn chunks_long_documents_with_overlap() {
        let text = (0..500).map(|_| "kelime").collect::<Vec<_>>().join(" ");
        let chunks = split_into_chunks("id", "notlar.md", &text);
        assert_eq!(chunks.len(), 3);
        assert_eq!(chunks[0].text.split_whitespace().count(), 220);
        assert_eq!(
            chunks[0].text.split_whitespace().nth(180),
            chunks[1].text.split_whitespace().next()
        );
    }

    #[test]
    fn tokenizer_is_case_insensitive_and_ignores_single_characters() {
        assert_eq!(
            tokenize("RAG için A iyi yöntem"),
            ["rag", "için", "iyi", "yöntem"]
        );
    }

    #[test]
    fn rejects_non_local_http_and_remote_ollama_urls() {
        assert!(validated_url("http://example.com", false).is_err());
        assert!(validated_url("https://example.com", true).is_err());
        assert!(validated_url("http://127.0.0.1:11434/api/chat", true).is_ok());
    }

    #[test]
    fn retrieval_ranks_matching_passages_and_ignores_unrelated_ones() {
        let chunks = vec![
            Chunk {
                id: "1".into(),
                source: "first.md".into(),
                number: 1,
                text: "The sky is blue.".into(),
            },
            Chunk {
                id: "2".into(),
                source: "second.md".into(),
                number: 1,
                text: "Rust ownership prevents memory errors.".into(),
            },
        ];
        let ranked = ranked_chunks(&chunks, &tokenize("rust ownership"));
        assert_eq!(ranked.len(), 1);
        assert_eq!(ranked[0].1.source, "second.md");
    }
}
