mod compressor;
mod file_info;
mod history;
mod image_reader;

use file_info::{get_file_info, get_files_info};
use compressor::compress_batch;
use history::{get_history, clear_history};
use image_reader::read_image_as_thumbnail;
use std::sync::Mutex;
use tauri::{Emitter, Manager};

pub struct PendingFiles(pub std::sync::Mutex<Vec<String>>);
pub struct CancelFlag(pub std::sync::atomic::AtomicBool);

#[tauri::command]
fn open_folder(path: String) -> Result<(), String> {
    let p = std::path::Path::new(&path);
    if !p.exists() {
        return Err("Pasta não encontrada".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer").arg(&path).spawn()
            .map_err(|e| format!("Erro ao abrir pasta: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open").arg(&path).spawn()
            .map_err(|e| format!("Erro ao abrir pasta: {}", e))?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open").arg(&path).spawn()
            .map_err(|e| format!("Erro ao abrir pasta: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
fn get_pending_files(app: tauri::AppHandle) -> Vec<String> {
    let state = app.state::<PendingFiles>();
    let mut files = state.0.lock().map_err(|e| e.into_inner()).expect("mutex envenenado");
    let result = files.clone();
    files.clear();
    result
}

#[tauri::command]
fn check_files_exist(paths: Vec<String>) -> Vec<bool> {
    paths.iter().map(|p| std::path::Path::new(p).exists()).collect()
}

#[tauri::command]
fn cancel_compression(app: tauri::AppHandle) {
    let state = app.state::<CancelFlag>();
    state.0.store(true, std::sync::atomic::Ordering::SeqCst);
}

#[tauri::command]
fn reset_cancel(app: tauri::AppHandle) {
    let state = app.state::<CancelFlag>();
    state.0.store(false, std::sync::atomic::Ordering::SeqCst);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let file_args: Vec<String> = std::env::args()
        .skip(1)
        .filter(|arg| !arg.starts_with('-'))
        .collect();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(PendingFiles(Mutex::new(file_args)))
        .manage(CancelFlag(std::sync::atomic::AtomicBool::new(false)))
        .setup(move |app| {
            // Se arquivos foram passados via file association, armazenar no state
            // e emitir evento (o frontend também chama get_pending_files após mount)
            let handle = app.handle().clone();
            let state = app.state::<PendingFiles>();
            let paths: Vec<String> = state.0.lock().map_err(|e| e.into_inner()).expect("mutex envenenado").clone();
            if !paths.is_empty() {
                // Emitir após delay para dar tempo do frontend montar
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(300));
                    let _ = handle.emit("file-open-request", &paths);
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_file_info,
            get_files_info,
            compress_batch,
            read_image_as_thumbnail,
            get_history,
            clear_history,
            open_folder,
            get_pending_files,
            check_files_exist,
            cancel_compression,
            reset_cancel,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar o Atomiz");
}
