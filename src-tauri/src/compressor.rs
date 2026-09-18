use flate2::write::GzEncoder;
use flate2::Compression as GzCompression;
use image::codecs::jpeg::JpegEncoder;
use image::ImageEncoder;
use serde::Deserialize;
use std::fs;
use std::io::{Read, Write};
use std::path::Path;
use tauri::Emitter;

use crate::file_info::CompressionResult;

#[derive(Debug, Clone, Deserialize)]
pub struct CustomParams {
    pub quality: u8,
    pub max_dim: u32,
    pub deflate_level: u32,
}

fn resolve_params(level: &str, custom: Option<&CustomParams>) -> (u8, u32, i64) {
    match level {
        "fast" => (85, 2560, 1),
        "balanced" => (70, 1920, 6),
        "maximum" => (30, 1024, 9),
        "custom" => {
            let p = custom.unwrap();
            (
                p.quality.clamp(1, 100),
                p.max_dim.clamp(512, 4096),
                p.deflate_level.clamp(1, 9) as i64,
            )
        }
        _ => (70, 1924, 6),
    }
}

// ── Compressão de imagens ──────────────────────────────────────────────────────

fn compress_image(input: &Path, output: &Path, level: &str, custom: Option<&CustomParams>) -> Result<u64, String> {
    let img = image::open(input).map_err(|e| format!("Erro ao abrir imagem: {}", e))?;
    let (quality, max_dim, _) = resolve_params(level, custom);

    let mut resized = img;
    let w = resized.width();
    let h = resized.height();
    if w > max_dim || h > max_dim {
        resized = resized.resize(max_dim, max_dim, image::imageops::FilterType::Triangle);
    }

    let output_file =
        fs::File::create(output).map_err(|e| format!("Erro ao criar arquivo: {}", e))?;
    let encoder = JpegEncoder::new_with_quality(output_file, quality);

    let rgba = resized.to_rgba8();
    encoder
        .write_image(&rgba, resized.width(), resized.height(), image::ColorType::Rgba8.into())
        .map_err(|e| format!("Erro ao codificar imagem: {}", e))?;

    let compressed_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    // Prevent bloat: if compressed is bigger, keep original
    if compressed_size >= original_size {
        fs::copy(input, output).map_err(|e| format!("Erro ao copiar arquivo: {}", e))?;
        return Ok(original_size);
    }

    Ok(compressed_size)
}

// ── Compressão de PDF ──────────────────────────────────────────────────────────

fn compress_pdf(input: &Path, output: &Path, _level: &str, _custom: Option<&CustomParams>) -> Result<u64, String> {
    let mut doc = lopdf::Document::load(input)
        .map_err(|e| format!("Erro ao abrir PDF: {}", e.to_string()))?;

    doc.decompress();
    doc.compress();

    doc.save(output)
        .map_err(|e| format!("Erro ao salvar PDF: {}", e.to_string()))?;

    let saved_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    if saved_size >= original_size {
        fs::copy(input, output).map_err(|e| format!("Erro ao copiar arquivo: {}", e))?;
        return Ok(original_size);
    }

    Ok(saved_size)
}

// ── Compressão de documentos Office (DOCX, PPTX, XLSX) ────────────────────────

fn compress_office(input: &Path, output: &Path, level: &str, custom: Option<&CustomParams>) -> Result<u64, String> {
    let (quality, max_dim, deflate_level) = resolve_params(level, custom);

    let input_file =
        fs::File::open(input).map_err(|e| format!("Erro ao abrir arquivo: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(input_file).map_err(|e| format!("Erro ao ler ZIP: {}", e))?;

    let output_file =
        fs::File::create(output).map_err(|e| format!("Erro ao criar arquivo: {}", e))?;
    let mut writer = zip::ZipWriter::new(output_file);
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .compression_level(Some(deflate_level));

    let media_prefixes = ["word/media/", "ppt/media/", "xl/media/"];

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        let entry_name = entry.name().to_string();

        let is_media = media_prefixes.iter().any(|p| entry_name.starts_with(p));

        if is_media {
            let mut data = Vec::new();
            entry
                .read_to_end(&mut data)
                .map_err(|e| e.to_string())?;

            let is_image = data.len() > 4
                && ((data[0] == 0xFF && data[1] == 0xD8)
                    || (data[0] == 0x89 && data[1] == 0x50)
                    || (data[0] == 0x52 && data[1] == 0x49));

            if is_image {
                if let Ok(fmt) = image::guess_format(&data) {
                    if let Ok(decoded) = image::load_from_memory_with_format(&data, fmt) {
                        let mut resized = decoded;
                        let w = resized.width();
                        let h = resized.height();
                        if w > max_dim || h > max_dim {
                            resized = resized.resize(
                                max_dim,
                                max_dim,
                                image::imageops::FilterType::Triangle,
                            );
                        }

                        let mut buf = Vec::new();
                        let rgba = resized.to_rgba8();
                        let encoder = JpegEncoder::new_with_quality(&mut buf, quality);
                        if encoder
                            .write_image(
                                &rgba,
                                resized.width(),
                                resized.height(),
                                image::ColorType::Rgba8.into(),
                            )
                            .is_ok()
                        {
                            // Only use compressed if it's actually smaller
                            if buf.len() < data.len() {
                                let name_lower = entry_name.to_lowercase();
                                let new_name =
                                    if name_lower.ends_with(".png") || name_lower.ends_with(".webp")
                                    {
                                        let base = entry_name
                                            .rsplit_once('.')
                                            .map(|(b, _)| b)
                                            .unwrap_or(&entry_name);
                                        format!("{}.jpg", base)
                                    } else {
                                        entry_name.clone()
                                    };
                                writer
                                    .start_file(new_name, options)
                                    .map_err(|e| e.to_string())?;
                                writer.write_all(&buf).map_err(|e| e.to_string())?;
                                continue;
                            }
                        }
                    }
                }
            }
        }

        writer
            .start_file(entry_name.clone(), options)
            .map_err(|e| e.to_string())?;
        std::io::copy(&mut entry, &mut writer).map_err(|e| e.to_string())?;
    }

    writer.finish().map_err(|e| e.to_string())?;

    let compressed_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    // Prevent bloat
    if compressed_size >= original_size {
        fs::copy(input, output).map_err(|e| format!("Erro ao copiar arquivo: {}", e))?;
        return Ok(original_size);
    }

    Ok(compressed_size)
}

// ── Compressão genérica (deflate) ──────────────────────────────────────────────

fn compress_generic(input: &Path, output: &Path, level: &str, custom: Option<&CustomParams>) -> Result<u64, String> {
    let data = fs::read(input).map_err(|e| format!("Erro ao ler arquivo: {}", e))?;
    let (_, _, deflate_val) = resolve_params(level, custom);

    let deflate_level = match deflate_val {
        1 => GzCompression::fast(),
        2..=4 => GzCompression::new(5),
        5..=7 => GzCompression::default(),
        8..=9 => GzCompression::best(),
        _ => GzCompression::default(),
    };

    let output_file =
        fs::File::create(output).map_err(|e| format!("Erro ao criar arquivo: {}", e))?;
    let mut encoder = GzEncoder::new(output_file, deflate_level);
    encoder
        .write_all(&data)
        .map_err(|e| format!("Erro ao comprimir: {}", e))?;
    encoder
        .finish()
        .map_err(|e| format!("Erro ao finalizar compressão: {}", e))?;

    let compressed_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    // Prevent bloat
    if compressed_size >= original_size {
        fs::copy(input, output).map_err(|e| format!("Erro ao copiar arquivo: {}", e))?;
        return Ok(original_size);
    }

    Ok(compressed_size)
}

// ── Command principal ──────────────────────────────────────────────────────────

#[tauri::command]
pub async fn compress_file(
    app: tauri::AppHandle,
    input_path: String,
    output_path: String,
    level: String,
    custom_params: Option<CustomParams>,
) -> Result<CompressionResult, String> {
    let input = Path::new(&input_path);
    let output = Path::new(&output_path);

    if !input.exists() {
        return Err("Arquivo de origem não encontrado".to_string());
    }

    let original_size = input.metadata().map_err(|e| e.to_string())?.len();

    let _ = app.emit(
        "compression-progress",
        serde_json::json!({
            "stage": "analyzing",
            "percent": 10.0,
            "message": "Analisando arquivo..."
        }),
    );

    let file_info = super::file_info::get_file_info(input_path.clone())?;

    let _ = app.emit(
        "compression-progress",
        serde_json::json!({
            "stage": "compressing",
            "percent": 30.0,
            "message": "Comprimindo arquivo..."
        }),
    );

    let custom_ref = custom_params.as_ref();
    let compressed_size = match file_info.category.as_str() {
        "image" => compress_image(input, output, &level, custom_ref)?,
        "pdf" => compress_pdf(input, output, &level, custom_ref)?,
        "office" => compress_office(input, output, &level, custom_ref)?,
        "text" => compress_generic(input, output, &level, custom_ref)?,
        _ => return Err("Este tipo de arquivo ainda não é suportado".to_string()),
    };

    let _ = app.emit(
        "compression-progress",
        serde_json::json!({
            "stage": "saving",
            "percent": 90.0,
            "message": "Salvando arquivo..."
        }),
    );

    let reduction = if original_size > 0 {
        ((original_size as f32 - compressed_size as f32) / original_size as f32) * 100.0
    } else {
        0.0
    };

    let _ = app.emit(
        "compression-progress",
        serde_json::json!({
            "stage": "done",
            "percent": 100.0,
            "message": "Concluído!"
        }),
    );

    Ok(CompressionResult {
        original_size,
        compressed_size,
        reduction_percent: reduction,
        output_path,
    })
}
