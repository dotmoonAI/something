use std::path::Path;
use windows::{core::{w, HSTRING}, Win32::{Foundation::*, Globalization::GetUserDefaultUILanguage, Security::Cryptography::*, UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL}}};

pub fn portuguese() -> bool { (unsafe { GetUserDefaultUILanguage() }) & 0x3ff == 0x16 }
pub fn open(path: &Path) -> Result<(), String> { browse(&path.to_string_lossy()) }
pub fn browse(link: &str) -> Result<(), String> {
    let went = unsafe { ShellExecuteW(None, w!("open"), &HSTRING::from(link), None, None, SW_SHOWNORMAL) };
    if went.0 as usize > 32 { Ok(()) } else { Err("That didn’t work.".into()) }
}
/// Locked by Windows, so that only this account on this computer can open it.
pub fn seal(data: &[u8]) -> Option<Vec<u8>> { locked(data, true) }
pub fn unseal(data: &[u8]) -> Option<Vec<u8>> { locked(data, false) }
fn locked(data: &[u8], seal: bool) -> Option<Vec<u8>> {
    let from = CRYPT_INTEGER_BLOB { cbData: data.len() as u32, pbData: data.as_ptr() as *mut u8 };
    let mut to = CRYPT_INTEGER_BLOB::default();
    unsafe {
        if seal { CryptProtectData(&from, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut to).ok()? } else { CryptUnprotectData(&from, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut to).ok()? }
        let out = std::slice::from_raw_parts(to.pbData, to.cbData as usize).to_vec();
        LocalFree(Some(HLOCAL(to.pbData as *mut _)));
        Some(out)
    }
}
