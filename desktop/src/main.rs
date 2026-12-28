//! AyWallet für Windows und Linux: nur ein Fenster um dieselbe Oberfläche wie am Handy, keine eigenen Befehle.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
fn main() {
    tauri::Builder::default().run(tauri::generate_context!()).expect("AyWallet konnte nicht starten");
}
