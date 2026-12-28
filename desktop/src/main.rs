//! AyWallet für Windows und Linux: dieselbe Oberfläche wie am Handy. Ein Befehl `ay(method, opts)`
//! mit denselben Namen wie das Android-Plugin: Geräteschlüssel, Zwischenablage, Löschen.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod clip;
mod devkey;

use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde_json::{json, Value};
use tauri::Manager;

#[tauri::command]
async fn ay(app: tauri::AppHandle, method: String, opts: Value) -> Result<Value, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let text = |k: &str| opts.get(k).and_then(Value::as_str).unwrap_or("");
    match method.as_str() {
        "deviceMac" => {
            let data = B64.decode(text("data")).map_err(|_| "data: kein Base64".to_string())?;
            Ok(json!({ "mac": B64.encode(devkey::mac(&dir, &data)?) }))
        }
        "clipCopy" => {
            clip::copy(text("text").into(), opts.get("ms").and_then(Value::as_u64).unwrap_or(30_000))?;
            Ok(json!({}))
        }
        "wipe" => {
            devkey::wipe(&dir)?;
            Ok(json!({}))
        }
        _ => Err(format!("Unbekannt: {method}")),
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![ay])
        .build(tauri::generate_context!())
        .expect("AyWallet konnte nicht starten")
        .run(|_, e| {
            if let tauri::RunEvent::Exit = e {
                clip::clear(None);
            }
        });
}
