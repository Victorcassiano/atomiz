use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompressionRecord {
    pub timestamp: i64,
    pub input_path: String,
    pub output_path: String,
    pub original_size: u64,
    pub compressed_size: u64,
    pub reduction_percent: f32,
    pub level: String,
    pub category: String,
}

/// Diretório de dados do app — funciona em Program Files e outros locais read-only
fn history_dir() -> PathBuf {
    // Usar XDG_DATA_HOME / LOCALAPPDATA / APPDATA (padrão do SO)
    if let Ok(dir) = std::env::var("LOCALAPPDATA") {
        return PathBuf::from(dir).join("Atomiz").join("data");
    }
    if let Ok(dir) = std::env::var("XDG_DATA_HOME") {
        return PathBuf::from(dir).join("atomiz");
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home).join(".local").join("share").join("atomiz");
    }
    // Fallback: diretório ao lado do exe (último recurso)
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("."));
    exe.parent()
        .unwrap_or(Path::new("."))
        .join("atomiz-data")
}

fn history_path() -> Result<PathBuf, String> {
    let dir = history_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Erro ao criar diretório: {}", e))?;
    Ok(dir.join("history.json"))
}

/// Escrita atômica: escreve em .tmp e renomeia (previne race condition)
pub fn save_history_record(record: CompressionRecord) -> Result<(), String> {
    let path = history_path()?;
    let mut records = load_records_from_path(&path);
    records.push(record);
    if records.len() > 200 {
        records = records.split_off(records.len() - 200);
    }
    let json = serde_json::to_string_pretty(&records)
        .map_err(|e| format!("Erro ao serializar histórico: {}", e))?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, &json).map_err(|e| format!("Erro ao salvar histórico: {}", e))?;
    fs::rename(&tmp_path, &path).map_err(|e| format!("Erro ao mover histórico: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn get_history() -> Result<Vec<CompressionRecord>, String> {
    let path = history_path()?;
    Ok(load_records_from_path(&path))
}

#[tauri::command]
pub fn clear_history() -> Result<(), String> {
    let path = history_path()?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Erro ao limpar histórico: {}", e))?;
    }
    Ok(())
}

fn load_records_from_path(path: &PathBuf) -> Vec<CompressionRecord> {
    if !path.exists() {
        return Vec::new();
    }
    fs::read_to_string(path)
        .ok()
        .and_then(|data| serde_json::from_str(&data).ok())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::sync::Mutex;

    // LOCALAPPDATA/XDG_DATA_HOME/HOME são variáveis de ambiente globais ao
    // processo, e history_path() as lê a cada chamada. Serializa TODAS as
    // operações de histórico para evitar race condition entre testes paralelos.
    static HISTORY_TEST_MUTEX: Mutex<()> = Mutex::new(());
    static NEXT_TEST_ID: AtomicU64 = AtomicU64::new(0);

    /// Trava o mutex, aponta LOCALAPPDATA para um diretório temporário único e
    /// retorna o caminho do arquivo de histórico mais o guard (deve ser mantido
    /// vivo durante todo o teste para não haver sobrescrita de env var).
    fn setup_history() -> (PathBuf, std::sync::MutexGuard<'static, ()>) {
        let guard = HISTORY_TEST_MUTEX.lock().unwrap();
        let id = NEXT_TEST_ID.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!("atomiz_ht_{id}"));
        std::env::set_var("LOCALAPPDATA", &dir);
        let _ = std::env::remove_var("XDG_DATA_HOME");
        let _ = std::env::remove_var("HOME");
        let path = dir.join("Atomiz").join("data").join("history.json");
        let _ = fs::remove_file(&path);
        (path, guard)
    }

    #[test]
    fn test_save_and_get_history() {
        let (path, _guard) = setup_history();

        let record = CompressionRecord {
            timestamp: 1_234_567_890,
            input_path: "C:/input.webp".to_string(),
            output_path: "C:/output.jpg".to_string(),
            original_size: 1000,
            compressed_size: 500,
            reduction_percent: 50.0,
            level: "balanced".to_string(),
            category: "image".to_string(),
        };

        assert!(save_history_record(record.clone()).is_ok());

        let history = get_history().unwrap();
        assert_eq!(history.len(), 1);
        assert_eq!(history[0].input_path, "C:/input.webp");
        assert_eq!(history[0].output_path, "C:/output.jpg");
        assert_eq!(history[0].category, "image");
        assert_eq!(history[0].level, "balanced");

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn test_clear_history() {
        let (path, _guard) = setup_history();

        let record = CompressionRecord {
            timestamp: 1_234_567_890,
            input_path: "C:/input.png".to_string(),
            output_path: "C:/output.jpg".to_string(),
            original_size: 2000,
            compressed_size: 1000,
            reduction_percent: 50.0,
            level: "fast".to_string(),
            category: "image".to_string(),
        };
        assert!(save_history_record(record).is_ok());
        assert!(!get_history().unwrap().is_empty());

        assert!(clear_history().is_ok());
        let history = get_history().unwrap();
        assert!(history.is_empty());

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn test_history_persistence_and_limit_200() {
        let (path, _guard) = setup_history();

        // Salva 205 registros; deve manter apenas os últimos 200 (split_off).
        for i in 0..205u32 {
            let record = CompressionRecord {
                timestamp: i as i64,
                input_path: format!("C:/input_{}.webp", i),
                output_path: format!("C:/output_{}.jpg", i),
                original_size: 1000,
                compressed_size: 500,
                reduction_percent: 50.0,
                level: "balanced".to_string(),
                category: "image".to_string(),
            };
            assert!(save_history_record(record).is_ok());
        }

        let history = get_history().unwrap();
        assert_eq!(history.len(), 200);
        // Os 5 primeiros foram removidos pelo split_off.
        assert_eq!(history[0].input_path, "C:/input_5.webp");
        assert_eq!(history[199].input_path, "C:/input_204.webp");

        let _ = fs::remove_file(&path);
    }
}
