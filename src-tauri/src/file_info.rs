use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
pub struct FileInfo {
    pub path: String,
    pub name: String,
    pub extension: String,
    pub size: u64,
    pub category: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct CompressionResult {
    pub original_size: u64,
    pub compressed_size: u64,
    pub reduction_percent: f32,
    pub output_path: String,
}

fn detect_category(ext: &str) -> String {
    match ext.to_lowercase().as_str() {
        "pdf" => "pdf".to_string(),
        "jpg" | "jpeg" | "png" | "webp" => "image".to_string(),
        "docx" | "pptx" | "xlsx" => "office".to_string(),
        "txt" | "csv" => "text".to_string(),
        _ => "unknown".to_string(),
    }
}

#[tauri::command]
pub fn get_file_info(path: String) -> Result<FileInfo, String> {
    let file_path = Path::new(&path);

    if !file_path.exists() {
        return Err("Arquivo não encontrado".to_string());
    }

    let metadata = file_path
        .metadata()
        .map_err(|e| format!("Erro ao ler metadados: {}", e))?;

    let name = file_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();

    let extension = file_path
        .extension()
        .map(|e| e.to_string_lossy().to_string())
        .unwrap_or_default();

    let category = detect_category(&extension);

    Ok(FileInfo {
        path: path,
        name,
        extension,
        size: metadata.len(),
        category,
    })
}
