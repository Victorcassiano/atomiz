use image::ImageEncoder;

#[tauri::command]
pub fn read_image_as_thumbnail(path: String, max_size: u32) -> Result<String, String> {
    let img = image::open(&path)
        .map_err(|e| format!("Erro ao abrir imagem: {}", e))?;

    let resized = if img.width() > max_size || img.height() > max_size {
        img.resize(max_size, max_size, image::imageops::FilterType::Triangle)
    } else {
        img
    };

    let mut buf = std::io::Cursor::new(Vec::new());
    let rgb = resized.to_rgb8();
    let encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut buf, 85);
    encoder
        .write_image(&rgb, resized.width(), resized.height(), image::ColorType::Rgb8.into())
        .map_err(|e| format!("Erro ao codificar thumbnail: {}", e))?;

    Ok(base64::Engine::encode(
        &base64::engine::general_purpose::STANDARD,
        buf.into_inner(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    #[derive(Deserialize, Debug)]
    struct ThumbnailArgs {
        path: String,
        max_size: u32,
    }

    #[test]
    fn thumbnail_args_sao_sensiveis_a_caso() {
        // O frontend enviava maxSize (camelCase); o Rust espera max_size (snake_case).
        // serde nao converte caso, entao maxSize (chave ausente max_size) falha.
        let err = serde_json::from_str::<ThumbnailArgs>(r#"{"path":"x.png","maxSize":1200}"#)
            .unwrap_err();
        assert!(
            err.to_string().contains("max_size"),
            "esperava erro sobre max_size, obteve: {err}"
        );

        // O nome correto funciona.
        let ok: ThumbnailArgs =
            serde_json::from_str(r#"{"path":"x.png","max_size":1200}"#).unwrap();
        assert_eq!(ok.max_size, 1200);
    }

    fn write_png(path: &std::path::Path) {
        let img = image::RgbImage::from_pixel(64, 64, image::Rgb([255, 0, 0]));
        image::DynamicImage::ImageRgb8(img)
            .save_with_format(path, image::ImageFormat::Png)
            .unwrap();
    }

    fn write_jpeg(path: &std::path::Path) {
        let img = image::RgbImage::from_pixel(64, 64, image::Rgb([0, 128, 0]));
        image::DynamicImage::ImageRgb8(img)
            .save_with_format(path, image::ImageFormat::Jpeg)
            .unwrap();
    }

    #[test]
    fn read_image_as_thumbnail_funciona_png_e_jpeg() {
        let dir = std::env::temp_dir();
        let png_path = dir.join("atomiz_preview_test.png");
        let jpg_path = dir.join("atomiz_preview_test.jpg");
        write_png(&png_path);
        write_jpeg(&jpg_path);

        for path in [&png_path, &jpg_path] {
            let b64 =
                read_image_as_thumbnail(path.to_string_lossy().to_string(), 1200).unwrap();
            let bytes = base64::Engine::decode(
                &base64::engine::general_purpose::STANDARD,
                &b64,
            )
            .unwrap();
            // Deve ser um JPEG valido (marcador SOI 0xFF 0xD8)
            assert!(bytes.len() >= 2, "thumbnail muito curto para ser JPEG");
            assert_eq!(bytes[0], 0xFF, "primeiro byte nao e 0xFF (JPEG SOI)");
            assert_eq!(bytes[1], 0xD8, "segundo byte nao e 0xD8 (JPEG SOI)");
        }

        let _ = std::fs::remove_file(&png_path);
        let _ = std::fs::remove_file(&jpg_path);
    }
}
