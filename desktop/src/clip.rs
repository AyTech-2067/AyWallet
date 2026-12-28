//! Geheimes kopieren: nicht in den Windows-Verlauf (Win+V) und nicht in die Cloud-Zwischenablage,
//! nach Ablauf und beim Beenden wieder leeren, aber nur, wenn dort noch genau dieser Text liegt.
use std::sync::Mutex;
use std::time::Duration;
use zeroize::Zeroize;

static LAST: Mutex<Option<(u64, String)>> = Mutex::new(None);

pub fn copy(text: String, ms: u64) -> Result<(), String> {
    let mut c = arboard::Clipboard::new().map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        use arboard::SetExtWindows;
        c.set().exclude_from_monitoring().exclude_from_cloud().exclude_from_history().text(text.as_str()).map_err(|e| e.to_string())?;
    }
    #[cfg(not(windows))]
    c.set_text(text.as_str()).map_err(|e| e.to_string())?;
    let id = {
        let mut l = LAST.lock().unwrap();
        let id = l.as_ref().map_or(1, |x| x.0 + 1);
        *l = Some((id, text));
        id
    };
    std::thread::spawn(move || {
        let _halten = c; // Linux: der Inhalt lebt nur, solange dieses Objekt besteht
        std::thread::sleep(Duration::from_millis(ms));
        clear(Some(id));
    });
    Ok(())
}

/// id = nur diese Kopie, None = die letzte (beim Beenden).
pub fn clear(id: Option<u64>) {
    let mut l = LAST.lock().unwrap();
    let Some((cur, text)) = l.as_mut() else { return };
    if id.is_some_and(|i| i != *cur) || text.is_empty() { return; }
    for _ in 0..5 {
        // Ein anderes Programm kann die Zwischenablage kurz belegen
        match arboard::Clipboard::new().and_then(|mut c| match c.get_text() {
            Ok(t) if t == *text => c.clear(),
            Ok(_) | Err(arboard::Error::ContentNotAvailable) => Ok(()),
            Err(e) => Err(e),
        }) {
            Ok(()) => break,
            Err(_) => std::thread::sleep(Duration::from_millis(200)),
        }
    }
    text.zeroize(); // Nummer bleibt stehen, damit ältere Aufträge nicht wieder passen
}
