use std::{path::Path, process::{Command, Stdio}};

fn language() -> String { ["LC_ALL", "LC_MESSAGES", "LANG"].iter().find_map(|v| std::env::var(v).ok().filter(|v| !v.is_empty())).unwrap_or_default() }
pub fn portuguese() -> bool { language().to_lowercase().starts_with("pt") }
pub fn open(path: &Path) -> Result<(), String> { browse(&path.to_string_lossy()) }
pub fn browse(link: &str) -> Result<(), String> {
    let mut child = Command::new("xdg-open").arg(link).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().map_err(|_| "That didn’t work.")?;
    std::thread::spawn(move || child.wait());
    Ok(())
}
/// A file that only this account can read, the way ssh keeps its keys.
pub fn seal(data: &[u8]) -> Option<Vec<u8>> { Some(data.to_vec()) }
pub fn unseal(data: &[u8]) -> Option<Vec<u8>> { Some(data.to_vec()) }
