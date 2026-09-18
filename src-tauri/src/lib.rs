mod compressor;
mod file_info;

use file_info::get_file_info;
use compressor::compress_file;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![get_file_info, compress_file])
        .run(tauri::generate_context!())
        .expect("erro ao executar o Atomiz");
}
