//! Aus AySafe übernommen. Geräteschlüssel: 32 Zufallsbytes, die dieses Gerät nie verlassen (nicht in Sicherung, nicht im Abgleich).
//! Windows: mit DPAPI an das Windows-Benutzerkonto gebunden (CryptProtectData). Auf ein anderes Gerät kopiert
//! ist die Datei wertlos. Linux: Datei nur für den Benutzer lesbar (0600).
//! Am Handy übernimmt das der Android-Schlüsselspeicher (StrongBox/TEE).
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::path::{Path, PathBuf};
use zeroize::Zeroize;

fn file(dir: &Path) -> PathBuf { dir.join("geraeteschluessel.bin") }

pub fn mac(dir: &Path, data: &[u8]) -> Result<Vec<u8>, String> {
    let mut k = load_or_create(dir)?;
    let mut m = <Hmac<Sha256> as Mac>::new_from_slice(&k).map_err(|e| e.to_string())?;
    k.zeroize();
    m.update(data);
    Ok(m.finalize().into_bytes().to_vec())
}

pub fn wipe(dir: &Path) -> Result<(), String> {
    match std::fs::remove_file(file(dir)) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

fn load_or_create(dir: &Path) -> Result<Vec<u8>, String> {
    let f = file(dir);
    match std::fs::read(&f) {
        Ok(blob) => {
            let k = unprotect(&blob)?;
            return if k.len() == 32 { Ok(k) } else { Err("Geräteschlüssel beschädigt".into()) };
        }
        // Nur wenn es wirklich noch keinen gibt, neu anlegen: ein Lesefehler darf ihn nie überschreiben
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        Err(e) => return Err(format!("Geräteschlüssel nicht lesbar: {e}")),
    }
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let mut k = vec![0u8; 32];
    getrandom::fill(&mut k).map_err(|e| e.to_string())?;
    let blob = protect(&k)?;
    write_private(&f, &blob)?;
    Ok(k)
}

#[cfg(unix)]
fn write_private(f: &Path, b: &[u8]) -> Result<(), String> {
    use std::io::Write;
    use std::os::unix::fs::OpenOptionsExt;
    let mut o = std::fs::OpenOptions::new().write(true).create_new(true).mode(0o600).open(f).map_err(|e| e.to_string())?;
    o.write_all(b).map_err(|e| e.to_string())
}
#[cfg(not(unix))]
fn write_private(f: &Path, b: &[u8]) -> Result<(), String> { std::fs::write(f, b).map_err(|e| e.to_string()) }

#[cfg(not(windows))]
fn protect(k: &[u8]) -> Result<Vec<u8>, String> { Ok(k.to_vec()) }
#[cfg(not(windows))]
fn unprotect(b: &[u8]) -> Result<Vec<u8>, String> { Ok(b.to_vec()) }

#[cfg(windows)]
fn protect(k: &[u8]) -> Result<Vec<u8>, String> { dpapi(k, true) }
#[cfg(windows)]
fn unprotect(b: &[u8]) -> Result<Vec<u8>, String> { dpapi(b, false) }

#[cfg(windows)]
fn dpapi(data: &[u8], enc: bool) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB};
    let input = CRYPT_INTEGER_BLOB { cbData: data.len() as u32, pbData: data.as_ptr() as *mut u8 };
    let mut out = CRYPT_INTEGER_BLOB { cbData: 0, pbData: std::ptr::null_mut() };
    let ok = unsafe {
        if enc {
            CryptProtectData(&input, std::ptr::null(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut out)
        } else {
            CryptUnprotectData(&input, std::ptr::null_mut(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut out)
        }
    };
    if ok == 0 || out.pbData.is_null() { return Err("Windows-Schlüsselschutz (DPAPI) fehlgeschlagen".into()); }
    let v = unsafe { std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec() };
    unsafe {
        std::ptr::write_bytes(out.pbData, 0, out.cbData as usize);
        LocalFree(out.pbData as _);
    }
    Ok(v)
}
