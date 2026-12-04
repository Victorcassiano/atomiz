use flate2::write::GzEncoder;
use flate2::Compression as GzCompression;
use image::codecs::jpeg::JpegEncoder;
use image::ImageEncoder;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::LazyLock;
use tauri::Emitter;
use crate::CancelFlag;
use tauri::Manager;

use crate::file_info::CompressionResult;

const MAX_FILE_SIZE: u64 = 4 * 1024 * 1024 * 1024;

#[derive(Debug, Clone, Deserialize)]
pub struct CustomParams {
    pub quality: u8,
    pub max_dim: u32,
    pub deflate_level: u32,
    pub video_max_dim: Option<u32>,
}

fn resolve_params(level: &str, custom: Option<&CustomParams>) -> (u8, u32, i64) {
    match level {
        "fast" => (85, 2560, 1),
        "balanced" => (70, 1920, 6),
        "maximum" => (30, 1024, 9),
        "custom" => {
            let p = match custom {
                Some(p) => p,
                None => return (70, 1920, 6), // fallback to balanced
            };
            (
                p.quality.clamp(1, 100),
                p.max_dim.clamp(512, 4096),
                p.deflate_level.clamp(1, 9) as i64,
            )
        }
        _ => (70, 1920, 6),
    }
}

// ── Helper: prevenir bloat ──────────────────────────────────────────────────────

fn prevent_bloat(input: &Path, output: &Path, original_size: u64, compressed_size: u64) -> Result<u64, String> {
    if compressed_size >= original_size {
        // Só restaura o arquivo de entrada quando a saída usa o mesmo formato (extensão).
        // Caso contrário (ex. WebP→.jpg, BMP→.jpg, AVI→.mp4, .txt→.gz), copiar os
        // bytes de entrada gravaria um formato com extensão de outro (bug de extensão).
        let same_format = match (
            input.extension().and_then(|e| e.to_str()),
            output.extension().and_then(|e| e.to_str()),
        ) {
            (Some(input_ext), Some(output_ext)) => input_ext.eq_ignore_ascii_case(output_ext),
            _ => false,
        };
        if same_format {
            fs::copy(input, output).map_err(|e| format!("Erro ao copiar arquivo: {}", e))?;
            return Ok(original_size);
        }
        // Formatos diferentes: mantém o arquivo já codificado, cuja extensão bate com
        // o formato real gravado (mesmo que fique maior que o original).
    }
    Ok(compressed_size)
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

    let temp_path = output.with_extension("tmp");
    let is_png = output.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case("png")).unwrap_or(false);

    {
        let output_file = fs::File::create(&temp_path)
            .map_err(|e| format!("Erro ao criar arquivo temporário: {}", e))?;
        if is_png {
            // PNG preserva canal alfa — salvar como PNG
            let png_encoder = image::codecs::png::PngEncoder::new(output_file);
            let rgba = resized.to_rgba8();
            png_encoder
                .write_image(&rgba, resized.width(), resized.height(), image::ColorType::Rgba8.into())
                .map_err(|e| {
                    let _ = fs::remove_file(&temp_path);
                    format!("Erro ao codificar PNG: {}", e)
                })?;
        } else {
            let encoder = JpegEncoder::new_with_quality(output_file, quality);
            let rgb = resized.to_rgb8();
            encoder
                .write_image(&rgb, resized.width(), resized.height(), image::ColorType::Rgb8.into())
                .map_err(|e| {
                    let _ = fs::remove_file(&temp_path);
                    format!("Erro ao codificar imagem: {}", e)
                })?;
        }
    }

    fs::rename(&temp_path, output).map_err(|e| format!("Erro ao mover arquivo: {}", e))?;

    let compressed_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    prevent_bloat(input, output, original_size, compressed_size)
}

// ── Compressão de PDF ──────────────────────────────────────────────────────────

/// Extrai uma imagem de um stream XObject de PDF.
///
/// Suporta dois caminhos:
/// - **DCTDecode** (JPEG): os bytes em `stream.content` já são JPEG válido — retorna direto.
/// - **FlateDecode** (pixels brutos): decodifica o flate e constrói a imagem manualmente
///   usando Width, Height, BitsPerComponent e ColorSpace do dicionário do stream.
///
/// Outros filtros (JBIG2Decode, JPXDecode, CCITTFaxDecode) não são suportados.
fn extract_pdf_image(
    stream: &lopdf::Stream,
) -> Result<image::DynamicImage, String> {
    let filters = stream.filters().map_err(|e| format!("filtro não encontrado: {}", e))?;
    let first_filter = filters.first().ok_or("stream sem filtro")?;

    // Resolver nome do espaço de cor (suporta DeviceRGB, DeviceGray, ICCBased array)
    let cs_name = resolve_color_space_name(stream)?;

    // Rejeitar CMYK explicitamente (cores seriam corrompidas silenciosamente)
    if cs_name == "DeviceCMYK" {
        return Err("imagem CMYK não suportada — conversão de cores não implementada".into());
    }

    match *first_filter {
        // ── DCTDecode (JPEG): bytes já são JPEG válido ─────────────────────
        b"DCTDecode" => {
            image::load_from_memory(&stream.content)
                .map_err(|e| format!("falha ao decodificar JPEG: {}", e))
        }

        // ── FlateDecode: pixels brutos, construir imagem do zero ──────────
        b"FlateDecode" => {
            let decoded = stream.decompressed_content()
                .map_err(|e| format!("falha ao descomprimir FlateDecode: {}", e))?;

            let width = stream.dict.get(b"Width")
                .and_then(|w| w.as_i64())
                .unwrap_or(0) as u32;
            let height = stream.dict.get(b"Height")
                .and_then(|h| h.as_i64())
                .unwrap_or(0) as u32;
            let bpc = stream.dict.get(b"BitsPerComponent")
                .and_then(|b| b.as_i64())
                .unwrap_or(8) as u8;

            if width == 0 || height == 0 {
                return Err("dimensões inválidas (0x0)".into());
            }

            match cs_name.as_str() {
                "DeviceRGB" | "ICCBased" => {
                    let bpp = if bpc == 16 { 6 } else { 3 };
                    let expected = (width as usize) * (height as usize) * bpp;
                    if decoded.len() < expected {
                        return Err(format!(
                            "dados insuficientes: esperado {} bytes, obtido {}",
                            expected, decoded.len()
                        ));
                    }
                    // Downsample 16-bit para 8-bit se necessário
                    let raw = if bpc == 16 {
                        decoded.chunks_exact(2).map(|c| c[0]).collect::<Vec<u8>>()
                    } else {
                        decoded
                    };
                    image::RgbImage::from_raw(width, height, raw)
                        .map(image::DynamicImage::ImageRgb8)
                        .ok_or_else(|| "falha ao construir imagem RGB".into())
                }
                "DeviceGray" => {
                    let bpp = if bpc == 16 { 2 } else { 1 };
                    let expected = (width as usize) * (height as usize) * bpp;
                    if decoded.len() < expected {
                        return Err(format!(
                            "dados insuficientes: esperado {} bytes, obtido {}",
                            expected, decoded.len()
                        ));
                    }
                    let raw = if bpc == 16 {
                        decoded.chunks_exact(2).map(|c| c[0]).collect::<Vec<u8>>()
                    } else {
                        decoded
                    };
                    image::GrayImage::from_raw(width, height, raw)
                        .map(image::DynamicImage::ImageLuma8)
                        .ok_or_else(|| "falha ao construir imagem Gray".into())
                }
                other => {
                    Err(format!("espaço de cor não suportado: {}", other))
                }
            }
        }

        other => {
            Err(format!("filtro de imagem não suportado: {}", String::from_utf8_lossy(other)))
        }
    }
}

/// Resolve o nome do espaço de cor de um stream PDF.
/// Lida com Name direto, Array ICCBased, DeviceN, Separation.
fn resolve_color_space_name(stream: &lopdf::Stream) -> Result<String, String> {
    match stream.dict.get(b"ColorSpace") {
        Ok(lopdf::Object::Name(name)) => {
            Ok(String::from_utf8_lossy(name).to_string())
        }
        Ok(lopdf::Object::Array(arr)) => {
            if let Some(lopdf::Object::Name(name)) = arr.first() {
                let cs = String::from_utf8_lossy(name).to_string();
                if cs == "ICCBased" {
                    return Ok("ICCBased".into());
                }
                if cs == "DeviceN" || cs == "Separation" {
                    return Ok("DeviceCMYK".into());
                }
                Ok(cs)
            } else {
                Err("ColorSpace Array sem nome válido".into())
            }
        }
        _ => Err("ColorSpace não encontrado".into()),
    }
}

fn compress_pdf(input: &Path, output: &Path, level: &str, custom: Option<&CustomParams>, app: &tauri::AppHandle) -> Result<u64, String> {
    let (quality, max_dim, _) = resolve_params(level, custom);

    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    if let Err(e) = app.emit("compression-progress", serde_json::json!({
        "stage": "loading", "percent": 5.0,
        "message": "Abrindo arquivo..."
    })) { eprintln!("[compress] Progress emit failed: {}", e); }

    let mut doc = lopdf::Document::load(input)
        .map_err(|e| format!("Erro ao abrir PDF: {}", e))?;

    eprintln!("[PDF] Objetos: {}", doc.objects.len());

    // ── 1. Remover metadados (Info dict + XMP) ──────────────────────────────
    doc.trailer.remove(b"Info");
    if let Ok(catalog) = doc.catalog_mut() {
        catalog.remove(b"Metadata");
    }

    // ── 2. Coletar IDs de imagens XObject ───────────────────────────────────
    let image_ids: Vec<lopdf::ObjectId> = doc.objects.iter()
        .filter_map(|(id, obj)| {
            if let lopdf::Object::Stream(stream) = obj {
                let is_image = stream.dict.get(b"Subtype")
                    .and_then(|s| s.as_name())
                    .map(|n| n == b"Image")
                    .unwrap_or(false);
                if is_image { Some(*id) } else { None }
            } else {
                None
            }
        })
        .collect();

    let total = image_ids.len();
    let mut processed = 0u32;
    let mut replaced = 0u32;
    let mut failed = 0u32;
    let mut skipped_bigger = 0u32;

    if let Err(e) = app.emit("compression-progress", serde_json::json!({
        "stage": "images", "percent": 10.0,
        "message": format!("Encontradas {} imagens. Otimizando...", total)
    })) { eprintln!("[compress] Progress emit failed: {}", e); }

    // ── 3. Processar cada imagem ────────────────────────────────────────────
    for (i, obj_id) in image_ids.iter().enumerate() {
        let stream = match doc.objects.get_mut(obj_id) {
            Some(lopdf::Object::Stream(s)) => s,
            _ => continue,
        };

        let original_stream_size = stream.content.len();

        // Extrair imagem via função dedicada (lida com DCTDecode e FlateDecode)
        let img = match extract_pdf_image(stream) {
            Ok(img) => img,
            Err(e) => {
                eprintln!("[PDF] Imagem {:?}: {}", obj_id, e);
                failed += 1;
                continue;
            }
        };

        processed += 1;

        // Redimensionar se exceder max_dim
        let mut resized = img;
        if resized.width() > max_dim || resized.height() > max_dim {
            resized = resized.resize(max_dim, max_dim, image::imageops::FilterType::Triangle);
        }

        // Re-encode como JPEG
        let mut jpeg_buf = Vec::new();
        let encoder = JpegEncoder::new_with_quality(&mut jpeg_buf, quality);
        let rgb = resized.to_rgb8();
        if encoder.write_image(&rgb, resized.width(), resized.height(), image::ColorType::Rgb8.into()).is_err() {
            continue;
        }

        // Só substituir se o novo JPEG for menor que o stream original
        if jpeg_buf.len() >= original_stream_size {
            skipped_bigger += 1;
            continue;
        }

        // Substituir conteúdo do stream
        stream.set_content(jpeg_buf);
        stream.dict.set(b"Filter", lopdf::Object::Name(b"DCTDecode".to_vec()));
        stream.dict.set(b"Width", lopdf::Object::Integer(resized.width() as i64));
        stream.dict.set(b"Height", lopdf::Object::Integer(resized.height() as i64));
        stream.dict.set(b"ColorSpace", lopdf::Object::Name(b"DeviceRGB".to_vec()));
        stream.dict.set(b"BitsPerComponent", lopdf::Object::Integer(8));
        replaced += 1;

        // Emitir progresso a cada 50 imagens
        if (i + 1) % 50 == 0 || i + 1 == total {
            let pct = 10.0 + (i as f64 / total as f64) * 45.0;
            if let Err(e) = app.emit("compression-progress", serde_json::json!({
                "stage": "images", "percent": pct,
                "message": format!("Otimizando imagem {} de {}...", i + 1, total)
            })) { eprintln!("[compress] Progress emit failed: {}", e); }
        }
    }

    eprintln!(
        "[PDF] Imagens: {} total, {} decodificadas, {} substituídas, {} falha, {} maiores",
        total, processed, replaced, failed, skipped_bigger
    );

    // ── 4. Remover objetos não referenciados ────────────────────────────────
    if let Err(e) = app.emit("compression-progress", serde_json::json!({
        "stage": "cleanup", "percent": 60.0,
        "message": "Limpando arquivo..."
    })) { eprintln!("[compress] Progress emit failed: {}", e); }
    let pruned = doc.prune_objects();
    eprintln!("[PDF] Órfãos removidos: {}", pruned.len());
    doc.renumber_objects();

    // ── 5. Comprimir streams descompactados ─────────────────────────────────
    if let Err(e) = app.emit("compression-progress", serde_json::json!({
        "stage": "compress", "percent": 70.0,
        "message": "Compactando dados..."
    })) { eprintln!("[compress] Progress emit failed: {}", e); }
    doc.compress();

    // ── 6. Salvar com object streams + xref streams ────────────────────────
    if let Err(e) = app.emit("compression-progress", serde_json::json!({
        "stage": "saving", "percent": 80.0,
        "message": "Salvando arquivo final..."
    })) { eprintln!("[compress] Progress emit failed: {}", e); }

    let save_options = lopdf::SaveOptions::builder()
        .use_object_streams(true)
        .use_xref_streams(true)
        .compression_level(6)
        .build();

    let temp_path = output.with_extension("tmp");
    let output_file = fs::File::create(&temp_path)
        .map_err(|e| format!("Erro ao criar arquivo temporário: {}", e))?;
    let mut writer = std::io::BufWriter::new(output_file);
    doc.save_with_options(&mut writer, save_options)
        .map_err(|e| {
            let _ = fs::remove_file(&temp_path);
            format!("Erro ao salvar PDF: {}", e)
        })?;
    drop(writer);

    fs::rename(&temp_path, output).map_err(|e| format!("Erro ao mover arquivo: {}", e))?;

    let saved_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let reduction = if original_size > 0 {
        ((original_size as f64 - saved_size as f64) / original_size as f64) * 100.0
    } else {
        0.0
    };

    eprintln!(
        "[PDF] {:.1} MB → {:.1} MB ({:.1}%)",
        original_size as f64 / 1_048_576.0,
        saved_size as f64 / 1_048_576.0,
        reduction,
    );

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

    // Escrever em temp file, renomear só no sucesso
    let temp_path = output.with_extension("tmp");
    let output_file = fs::File::create(&temp_path)
        .map_err(|e| format!("Erro ao criar arquivo temporário: {}", e))?;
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
                        let rgb = resized.to_rgb8();
                        let encoder = JpegEncoder::new_with_quality(&mut buf, quality);
                        if encoder
                            .write_image(
                                &rgb,
                                resized.width(),
                                resized.height(),
                                image::ColorType::Rgb8.into(),
                            )
                            .is_ok()
                        {
                            // Only use compressed if it's actually smaller
                            if buf.len() < data.len() {
                                // Manter nome original para não quebrar referências XML no Office
                                writer
                                    .start_file(entry_name.clone(), options)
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

    writer.finish().map_err(|e| {
        let _ = fs::remove_file(&temp_path);
        e.to_string()
    })?;

    fs::rename(&temp_path, output).map_err(|e| format!("Erro ao mover arquivo: {}", e))?;

    let compressed_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    prevent_bloat(input, output, original_size, compressed_size)
}

// ── Compressão de vídeo (FFmpeg) ────────────────────────────────────────────────

static DURATION_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"Duration:\s*(\d{2}):(\d{2}):(\d{2})\.(\d{2,3})").expect("valid regex")
});
static TIME_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"time=(\d{2}):(\d{2}):(\d{2})\.(\d{2,3})").expect("valid regex")
});

fn compress_video(
    input: &Path,
    output: &Path,
    level: &str,
    custom: Option<&CustomParams>,
    app: &tauri::AppHandle,
) -> Result<u64, String> {
    // Localizar ffmpeg bundled (multiplataforma)
    let ffmpeg_name = if cfg!(target_os = "windows") {
        "ffmpeg.exe"
    } else {
        "ffmpeg"
    };

    // 1. Tentar resource_dir (funciona em produção / tauri build)
    let mut ffmpeg_path = app
        .path()
        .resource_dir()
        .map_err(|e| format!("Erro ao localizar recursos: {}", e))?
        .join("resources")
        .join("ffmpeg")
        .join(ffmpeg_name);

    // 2. Se não encontrou, tentar relativo à source (funciona em tauri dev)
    if !ffmpeg_path.exists() {
        ffmpeg_path = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("resources")
            .join("ffmpeg")
            .join(ffmpeg_name);
    }

    if !ffmpeg_path.exists() {
        let msg = if cfg!(target_os = "windows") {
            "FFmpeg não encontrado. Coloque ffmpeg.exe em src-tauri/resources/ffmpeg/"
        } else {
            "FFmpeg não encontrado. Coloque ffmpeg em src-tauri/resources/ffmpeg/"
        };
        return Err(msg.to_string());
    }

    // No Linux/macOS, garantir permissão de execução
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let perms = fs::metadata(&ffmpeg_path)
            .map_err(|e| format!("Erro ao ler permissões do FFmpeg: {}", e))?
            .permissions();
        if perms.mode() & 0o111 == 0 {
            fs::set_permissions(&ffmpeg_path, fs::Permissions::from_mode(0o755))
                .map_err(|e| format!("Erro ao definir permissão de execução: {}", e))?;
        }
    }

    // ── 1. Obter duração total do vídeo ────────────────────────────────────
    if let Err(e) = app.emit(
        "compression-progress",
        serde_json::json!({
            "stage": "video",
            "percent": 5.0,
            "message": "Analisando vídeo..."
        }),
    ) { eprintln!("[compress] Progress emit failed: {}", e); }

    let mut total_secs: f64 = 0.0;

    let mut probe = Command::new(&ffmpeg_path)
        .args(["-i", input.to_str().ok_or("Caminho não é UTF-8 válido")?])
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Erro ao executar FFmpeg: {}", e))?;

    if let Some(ref mut stderr) = probe.stderr {
        let reader = BufReader::new(stderr);
        for line in reader.lines().map_while(Result::ok) {
            if let Some(caps) = DURATION_RE.captures(&line) {
                let h: f64 = caps[1].parse().unwrap_or(0.0);
                let m: f64 = caps[2].parse().unwrap_or(0.0);
                let s: f64 = caps[3].parse().unwrap_or(0.0);
                let frac_str = &caps[4];
                let frac: f64 = frac_str.parse().unwrap_or(0.0);
                let frac_secs = if frac_str.len() == 3 { frac / 1000.0 } else { frac / 100.0 };
                total_secs = h * 3600.0 + m * 60.0 + s + frac_secs;
                break;
            }
        }
    }
    // Reap o processo de probe para evitar zombie
    let _ = probe.wait();

    eprintln!("[Video] Duração: {:.1}s", total_secs);

    // ── 2. Configurar parâmetros conforme nível ───────────────────────────
    let (preset, crf, audio_bitrate, mut codec) = match level {
        "fast" => ("ultrafast", "28".to_string(), "128k", "libx264"),
        "balanced" => ("medium", "23".to_string(), "192k", "libx264"),
        "maximum" => ("slow", "28".to_string(), "96k", "libx265"),
        "custom" => {
            let p = custom.ok_or("Parâmetros customizados necessários")?;
            let q = p.quality.clamp(1, 100);
            // Mapear quality para CRF: q100→crf0, q1→crf51
            let crf_val = ((100 - q) as f64 * 51.0 / 99.0).round() as u32;
            let preset = match q {
                80..=100 => "ultrafast",
                50..=79 => "medium",
                _ => "slow",
            };
            (preset, crf_val.to_string(), "192k", "libx264")
        }
        _ => ("medium", "23".to_string(), "192k", "libx264"),
    };

    // Fallback: se libx265 não estiver disponível, usar libx264
    if codec == "libx265" {
        if let Ok(out) = std::process::Command::new(&ffmpeg_path).args(["-encoders"]).output() {
            let stdout = String::from_utf8_lossy(&out.stdout);
            if !stdout.contains("libx265") {
                codec = "libx264";
            }
        }
    }

    // ── 3. Montar comando FFmpeg ───────────────────────────────────────────

    if let Err(e) = app.emit(
        "compression-progress",
        serde_json::json!({
            "stage": "video",
            "percent": 10.0,
            "message": "Comprimindo vídeo..."
        }),
    ) { eprintln!("[compress] Progress emit failed: {}", e); }

    let mut args: Vec<String> = vec![
        "-i".into(),
        input.to_str().ok_or("Caminho não é UTF-8 válido")?.into(),
        "-c:v".into(),
        codec.into(),
        "-preset".into(),
        preset.into(),
        "-crf".into(),
        crf.into(),
        "-c:a".into(),
        "aac".into(),
        "-b:a".into(),
        audio_bitrate.into(),
    ];

    // Adicionar filtro de escala se video_max_dim estiver definido
    if let Some(custom) = custom {
        if let Some(max_dim) = custom.video_max_dim {
            let vf = format!(
                "scale=min(iw\\,{}):min(ih\\,{}):force_original_aspect_ratio=decrease",
                max_dim, max_dim
            );
            args.push("-vf".into());
            args.push(vf);
        }
    }

    args.push("-y".into());
    // Forçar muxer MP4 explicitamente (extensão .tmp é desconhecida pelo FFmpeg)
    args.push("-f".into());
    args.push("mp4".into());
    // Temp deve terminar em .mp4 para o FFmpeg reconhecer o formato
    let temp_path = output.with_extension("tmp.mp4");
    args.push(temp_path.to_str().ok_or("Caminho não é UTF-8 válido")?.into());

    eprintln!("[Video] ffmpeg {}", args.join(" "));

    // ── 4. Executar FFmpeg e parsear progresso ─────────────────────────────
    let mut cmd = Command::new(&ffmpeg_path)
        .args(&args)
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Erro ao executar FFmpeg: {}", e))?;

    let mut ffmpeg_errors: Vec<String> = Vec::new();

    if let Some(stderr) = cmd.stderr.take() {
        let reader = BufReader::new(stderr);
        let mut last_pct = 0.0f64;

        for line in reader.lines().map_while(Result::ok) {
            // Guardar linhas de erro para diagnóstico
            let lower = line.to_lowercase();
            if lower.contains("error") || lower.contains("invalid") || lower.contains("failed")
                || lower.contains("unable") || lower.contains("unknown") || lower.contains("not found")
            {
                ffmpeg_errors.push(line.clone());
                if ffmpeg_errors.len() > 10 {
                    ffmpeg_errors.remove(0);
                }
            }

            if let Some(caps) = TIME_RE.captures(&line) {
                let h: f64 = caps[1].parse().unwrap_or(0.0);
                let m: f64 = caps[2].parse().unwrap_or(0.0);
                let s: f64 = caps[3].parse().unwrap_or(0.0);
                let frac_str = &caps[4];
                let frac: f64 = frac_str.parse().unwrap_or(0.0);
                let frac_secs = if frac_str.len() == 3 { frac / 1000.0 } else { frac / 100.0 };
                let current_secs = h * 3600.0 + m * 60.0 + s + frac_secs;

                if total_secs > 0.0 {
                    let pct = (current_secs / total_secs * 80.0).min(80.0) + 10.0;
                    // Emitir no máximo a cada 2% para evitar flood
                    if pct - last_pct >= 2.0 || pct >= 90.0 {
                        last_pct = pct;
                        if let Err(e) = app.emit(
                            "compression-progress",
                            serde_json::json!({
                                "stage": "video",
                                "percent": pct,
                                "message": format!("Comprimindo vídeo: {:.1}%", pct - 10.0)
                            }),
                        ) {
                            eprintln!("[compress] Progress emit failed: {}", e);
                        }
                    }
                }
            }
        }
    }

    let status = cmd
        .wait()
        .map_err(|e| format!("FFmpeg falhou: {}", e))?;

    if !status.success() {
        let _ = fs::remove_file(&temp_path);
        let detail = if ffmpeg_errors.is_empty() {
            String::new()
        } else {
            format!("\n\nDetalhes do FFmpeg:\n{}", ffmpeg_errors.join("\n"))
        };
        return Err(format!(
            "FFmpeg retornou código de erro {}.{detail}\nVerifique se o arquivo de vídeo é válido e se o FFmpeg suporta o codec do arquivo.",
            status.code().unwrap_or(-1)
        ));
    }

    fs::rename(&temp_path, output).map_err(|e| format!("Erro ao mover arquivo: {}", e))?;

    let compressed_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    prevent_bloat(input, output, original_size, compressed_size)
}

// ── Compressão genérica (deflate) ──────────────────────────────────────────────

fn compress_generic(input: &Path, output: &Path, level: &str, custom: Option<&CustomParams>) -> Result<u64, String> {
    let (_, _, deflate_val) = resolve_params(level, custom);

    let deflate_level = match deflate_val {
        1 => GzCompression::fast(),
        2..=4 => GzCompression::new(5),
        5..=7 => GzCompression::default(),
        8..=9 => GzCompression::best(),
        _ => GzCompression::default(),
    };

    let input_file = fs::File::open(input).map_err(|e| format!("Erro ao abrir arquivo: {}", e))?;
    let temp_path = output.with_extension("tmp");
    let output_file = fs::File::create(&temp_path)
        .map_err(|e| format!("Erro ao criar arquivo temporário: {}", e))?;
    let mut encoder = GzEncoder::new(output_file, deflate_level);
    let mut reader = BufReader::new(input_file);
    std::io::copy(&mut reader, &mut encoder)
        .map_err(|e| {
            let _ = fs::remove_file(&temp_path);
            format!("Erro ao comprimir: {}", e)
        })?;
    encoder
        .finish()
        .map_err(|e| {
            let _ = fs::remove_file(&temp_path);
            format!("Erro ao finalizar compressão: {}", e)
        })?;

    fs::rename(&temp_path, output).map_err(|e| format!("Erro ao mover arquivo: {}", e))?;

    let compressed_size = fs::metadata(output).map_err(|e| e.to_string())?.len();
    let original_size = fs::metadata(input).map_err(|e| e.to_string())?.len();

    prevent_bloat(input, output, original_size, compressed_size)
}

// ── Batch Processing ──────────────────────────────────────────────────────────

#[derive(Debug, Clone, Deserialize)]
pub struct BatchFileInput {
    pub input_path: String,
    pub output_path: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct BatchFileResult {
    pub index: usize,
    pub result: Result<CompressionResult, String>,
}

#[tauri::command]
pub async fn compress_batch(
    app: tauri::AppHandle,
    files: Vec<BatchFileInput>,
    level: String,
    custom_params: Option<CustomParams>,
) -> Result<Vec<BatchFileResult>, String> {
    if files.is_empty() {
        return Err("Nenhum arquivo para comprimir".to_string());
    }

    let total = files.len();
    let mut results: Vec<BatchFileResult> = Vec::with_capacity(total);

    for (i, file) in files.iter().enumerate() {
        let input_path_obj = std::path::PathBuf::from(&file.input_path);
        let output_path_obj = std::path::PathBuf::from(&file.output_path);

        if !input_path_obj.exists() {
            results.push(BatchFileResult {
                index: i,
                result: Err("Arquivo de origem não encontrado".to_string()),
            });
            continue;
        }

        if let (Ok(input_canon), Ok(output_canon)) =
            (input_path_obj.canonicalize(), output_path_obj.canonicalize())
        {
            if input_canon == output_canon {
                results.push(BatchFileResult {
                    index: i,
                    result: Err("O arquivo de saída não pode ser o mesmo de entrada".to_string()),
                });
                continue;
            }
        }

        let original_size = match input_path_obj.metadata() {
            Ok(m) => m.len(),
            Err(e) => {
                results.push(BatchFileResult {
                    index: i,
                    result: Err(e.to_string()),
                });
                continue;
            }
        };

        if original_size > MAX_FILE_SIZE {
            results.push(BatchFileResult {
                index: i,
                result: Err("Arquivo muito grande (máximo 4GB)".to_string()),
            });
            continue;
        }

        let _ = app.emit("batch-progress", serde_json::json!({
            "type": "file_start",
            "file_index": i,
            "total": total,
            "message": format!("Processando arquivo {} de {}...", i + 1, total),
        }));

        // Verificar cancelamento
        let cancel_state = app.state::<CancelFlag>();
        if cancel_state.0.load(std::sync::atomic::Ordering::SeqCst) {
            results.push(BatchFileResult {
                index: i,
                result: Err("Cancelado pelo usuário".to_string()),
            });
            continue;
        }

        let file_info = super::file_info::get_file_info(file.input_path.clone())?;
        let category = file_info.category.clone();
        let category_for_history = category.clone();

        let app_clone = app.clone();
        let level_clone = level.clone();
        let input_clone = file.input_path.clone();
        let output_clone = file.output_path.clone();
        let custom_clone = custom_params.clone();

        let result = tokio::task::spawn_blocking(move || {
            let input = std::path::Path::new(&input_clone);
            let output = std::path::Path::new(&output_clone);
            let custom_ref = custom_clone.as_ref();

            match category.as_str() {
                "image" => compress_image(input, output, &level_clone, custom_ref),
                "pdf" => compress_pdf(input, output, &level_clone, custom_ref, &app_clone),
                "office" => compress_office(input, output, &level_clone, custom_ref),
                "text" => compress_generic(input, output, &level_clone, custom_ref),
                "video" => compress_video(input, output, &level_clone, custom_ref, &app_clone),
                _ => Err("Tipo de arquivo não suportado".to_string()),
            }
        })
        .await
        .map_err(|e| format!("Erro na task: {}", e))?;

        let batch_result = match result {
            Ok(compressed_size) => {
                let reduction = if original_size > 0 {
                    ((original_size as f32 - compressed_size as f32) / original_size as f32) * 100.0
                } else {
                    0.0
                };

                // Salvar no histórico
                let record = crate::history::CompressionRecord {
                    timestamp: std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH)
                        .unwrap_or_default()
                        .as_secs() as i64,
                    input_path: file.input_path.clone(),
                    output_path: file.output_path.clone(),
                    original_size,
                    compressed_size,
                    reduction_percent: reduction,
                    level: level.clone(),
                    category: category_for_history,
                };
                if let Err(e) = crate::history::save_history_record(record) {
                    eprintln!("[history] Falha ao salvar registro: {}", e);
                }

                BatchFileResult {
                    index: i,
                    result: Ok(CompressionResult {
                        original_size,
                        compressed_size,
                        reduction_percent: reduction,
                        output_path: file.output_path.clone(),
                        original_path: file.input_path.clone(),
                    }),
                }
            }
            Err(e) => BatchFileResult {
                index: i,
                result: Err(e),
            },
        };

        // Emitir resultado por arquivo (para atualização de UI em tempo real)
        match &batch_result.result {
            Ok(res) => {
                let _ = app.emit("batch-progress", serde_json::json!({
                    "type": "file_done",
                    "file_index": i,
                    "total": total,
                    "result": res,
                }));
            }
            Err(err_msg) => {
                let _ = app.emit("batch-progress", serde_json::json!({
                    "type": "file_error",
                    "file_index": i,
                    "total": total,
                    "error": err_msg,
                }));
            }
        }

        results.push(batch_result);
    }

    let _ = app.emit("batch-progress", serde_json::json!({
        "type": "batch_done",
        "total": total,
        "message": "Concluído!",
    }));

    Ok(results)
}

// ── Testes de unidade (funções puras, sem dependência do Tauri) ───────────────

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::File;
    use std::io::Write;
    use std::sync::atomic::{AtomicU64, Ordering};

    static COUNTER: AtomicU64 = AtomicU64::new(0);

    fn temp_path(suffix: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir();
        let id = std::process::id();
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        dir.join(format!("atomiz_test_{id}_{n}_{suffix}.bin"))
    }

    fn write_temp_file(content: &[u8]) -> std::path::PathBuf {
        let path = temp_path("in");
        let mut f = File::create(&path).expect("criar arquivo de teste");
        f.write_all(content).expect("escrever arquivo de teste");
        path
    }

    #[test]
    fn resolve_params_retorna_valores_por_nivel() {
        assert_eq!(resolve_params("fast", None), (85, 2560, 1));
        assert_eq!(resolve_params("balanced", None), (70, 1920, 6));
        assert_eq!(resolve_params("maximum", None), (30, 1024, 9));
        // Nivel desconhecido cai para balanced
        assert_eq!(resolve_params("inexistente", None), (70, 1920, 6));
    }

    #[test]
    fn resolve_params_custom_aplica_limites_e_fallback() {
        let custom = CustomParams { quality: 70, max_dim: 1920, deflate_level: 6, video_max_dim: None };
        assert_eq!(resolve_params("custom", Some(&custom)), (70, 1920, 6));

        // quality fora de range e clampado (1..=100)
        let custom_alto = CustomParams { quality: 200, max_dim: 1920, deflate_level: 6, video_max_dim: None };
        assert_eq!(resolve_params("custom", Some(&custom_alto)).0, 100);
        let custom_baixo = CustomParams { quality: 0, max_dim: 1920, deflate_level: 6, video_max_dim: None };
        assert_eq!(resolve_params("custom", Some(&custom_baixo)).0, 1);

        // max_dim fora de range e clampado (512..=4096)
        let custom_dim_alto = CustomParams { quality: 70, max_dim: 9000, deflate_level: 6, video_max_dim: None };
        assert_eq!(resolve_params("custom", Some(&custom_dim_alto)).1, 4096);
        let custom_dim_baixo = CustomParams { quality: 70, max_dim: 100, deflate_level: 6, video_max_dim: None };
        assert_eq!(resolve_params("custom", Some(&custom_dim_baixo)).1, 512);

        // deflate_level fora de range e clampado (1..=9)
        let custom_deflate_alto = CustomParams { quality: 70, max_dim: 1920, deflate_level: 50, video_max_dim: None };
        assert_eq!(resolve_params("custom", Some(&custom_deflate_alto)).2, 9);
        let custom_deflate_baixo = CustomParams { quality: 70, max_dim: 1920, deflate_level: 0, video_max_dim: None };
        assert_eq!(resolve_params("custom", Some(&custom_deflate_baixo)).2, 1);

        // Sem custom cai para balanced
        assert_eq!(resolve_params("custom", None), (70, 1920, 6));
    }

    #[test]
    fn prevent_bloat_copia_entrada_quando_comprimido_maior_ou_igual() {
        let input = write_temp_file(b"conteudo de teste para arquivo de entrada");
        let output = temp_path("out_copia");
        let original_size = input.metadata().unwrap().len();

        // compressed_size >= original_size -> copia input para output e retorna original_size
        let resultado = prevent_bloat(&input, &output, original_size, original_size + 100);
        assert!(resultado.is_ok());
        assert_eq!(resultado.unwrap(), original_size);
        assert!(output.exists());
        let copia = std::fs::read(&output).unwrap();
        assert_eq!(copia, std::fs::read(&input).unwrap());

        let _ = std::fs::remove_file(&output);
        let _ = std::fs::remove_file(&input);
    }

    #[test]
    fn prevent_bloat_retorna_tamanho_comprimido_quando_menor_que_original() {
        let input = write_temp_file(b"conteudo de teste para arquivo de entrada");
        let output = temp_path("out_menor");
        let original_size = input.metadata().unwrap().len();

        // compressed_size < original_size -> nao copia, retorna compressed_size
        let resultado = prevent_bloat(&input, &output, original_size, original_size - 10);
        assert!(resultado.is_ok());
        assert_eq!(resultado.unwrap(), original_size - 10);
        // Nao deve ter criado o arquivo de output (nao houve copia)
        assert!(!output.exists());

        let _ = std::fs::remove_file(&input);
    }

    // ── Teste E2E: extensão de saída bate com o formato real gravado ────────

    fn temp_with_ext(suffix: &str, ext: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir();
        let id = std::process::id();
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        dir.join(format!("atomiz_test_{id}_{n}_{suffix}.{ext}"))
    }

    #[test]
    fn compress_image_webp_to_jpg_extension_matches_encoded_format() {
        // Cria um arquivo WebP válido (100x100 vermelho) como entrada.
        let img = image::RgbImage::from_pixel(100, 100, image::Rgb([255, 0, 0]));
        let dynamic = image::DynamicImage::ImageRgb8(img);
        let input = temp_with_ext("in", "webp");
        dynamic
            .save_with_format(&input, image::ImageFormat::WebP)
            .expect("salvar WebP de teste");

        // Saída com extensão .jpg (diferente da entrada .webp).
        let output = temp_with_ext("out", "jpg");
        let _ = std::fs::remove_file(&output);

        let result = compress_image(&input, &output, "balanced", None);
        assert!(
            result.is_ok(),
            "compress_image falhou: {:?}",
            result.err()
        );

        // A extensão do arquivo gravado deve bater com o formato real (JPEG).
        assert_eq!(
            output.extension().and_then(|e| e.to_str()),
            Some("jpg"),
            "saída deve ter extensão .jpg"
        );

        // Os dois primeiros bytes do arquivo de saída devem ser o marcador SOI do JPEG.
        let bytes = std::fs::read(&output).expect("ler arquivo de saída");
        assert!(bytes.len() >= 2, "saída muito pequena para ser JPEG");
        assert_eq!(bytes[0], 0xFF, "primeiro byte não é 0xFF (JPEG SOI)");
        assert_eq!(bytes[1], 0xD8, "segundo byte não é 0xD8 (JPEG SOI)");

        let _ = std::fs::remove_file(&input);
        let _ = std::fs::remove_file(&output);
    }
}
