use axum::http::Uri;
use base64::{Engine, engine::general_purpose::STANDARD};
use serde::{Deserialize, Serialize};
use std::{fs, io, io::Write, path::Path};
use tempfile::NamedTempFile;

pub const DEFAULTS: &[u8] = include_bytes!("../web/defaults.json");
pub const MAX_BYTES: usize = 2 * 1024 * 1024;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Index {
    pub revision: u64,
    groups: Vec<Group>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Group {
    name: String,
    icon: String,
    sites: Vec<Site>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Site {
    name: String,
    description: String,
    url: String,
    lan: String,
    icon: String,
}

fn label(value: &str, max: usize) -> bool {
    !value.trim().is_empty() && value.chars().count() <= max && !value.contains(char::is_control)
}

fn link(s: &str) -> bool {
    if s.len() > 2048
        || !(s.starts_with("https://") || s.starts_with("http://"))
        || s.contains(['\\', ' '])
        || !s.is_ascii()
    {
        return false;
    }
    s.parse::<Uri>().is_ok_and(|uri| {
        let Some(authority) = uri.authority() else {
            return false;
        };
        !authority.host().is_empty()
            && !authority.as_str().contains('@')
            && !authority.host().contains('%')
            && (authority.as_str() == authority.host() || uri.port_u16().is_some())
    })
}

fn icon(value: &str) -> bool {
    if let Some(text) = value.strip_prefix("text:") {
        return label(text, 8);
    }
    if let Some(encoded) = value.strip_prefix("data:image/png;base64,") {
        if encoded.len() > 56_000 {
            return false;
        }
        // Only same-page PNG data from the canvas uploader. Never fetch an icon on the server.
        let Ok(bytes) = STANDARD.decode(encoded) else {
            return false;
        };
        if bytes.len() < 33 || !bytes.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR") {
            return false;
        }
        return bytes[16..24]
            .as_chunks::<4>()
            .0
            .iter()
            .all(|n| (1..=128).contains(&u32::from_be_bytes(*n)));
    }
    value.len() <= 32
        && value
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

impl Index {
    pub fn valid(&self) -> bool {
        (1..=24).contains(&self.groups.len())
            && self.groups.iter().map(|g| g.sites.len()).sum::<usize>() <= 500
            && self.groups.iter().enumerate().all(|(i, group)| {
                label(&group.name, 12)
                    && !self.groups[..i]
                        .iter()
                        .any(|g| g.name.trim() == group.name.trim())
                    && matches!(
                        group.icon.as_str(),
                        "star"
                            | "code-xml"
                            | "wrench"
                            | "play"
                            | "server"
                            | "heart"
                            | "globe"
                            | "sparkles"
                            | "book-open"
                            | "music"
                            | "house"
                            | "folder"
                    )
                    && group.sites.iter().all(|site| {
                        label(&site.name, 50)
                            && (site.description.is_empty() || label(&site.description, 100))
                            && (!site.url.is_empty() || !site.lan.is_empty())
                            && (site.url.is_empty() || link(&site.url))
                            && (site.lan.is_empty() || link(&site.lan))
                            && icon(&site.icon)
                    })
            })
    }

    pub fn load(path: &Path) -> io::Result<Self> {
        let bytes = fs::read(path)?;
        let index: Self = serde_json::from_slice(&bytes)?;
        if !index.valid() || bytes.len() > MAX_BYTES {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "invalid sites.json",
            ));
        }
        Ok(index)
    }
}

// Keep the last good file intact if the disk fills up or the process is interrupted.
pub fn atomic_write(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let parent = path.parent().unwrap();
    let mut tmp = NamedTempFile::new_in(parent)?;
    tmp.write_all(bytes)?;
    tmp.as_file().sync_all()?;
    tmp.persist(path)?;
    #[cfg(unix)]
    fs::File::open(parent)?.sync_all()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bundled_index_is_valid() {
        let index: Index = serde_json::from_slice(DEFAULTS).unwrap();
        assert!(index.valid());
    }
    #[test]
    fn address_rules() {
        for addr in [
            "https://example.org/q?a=1#start",
            "http://10.0.0.2:3000",
            "http://[::1]:8877/",
        ] {
            assert!(link(addr), "{addr}");
        }
        for addr in [
            "",
            "file:///tmp/",
            "//example.org/",
            "http:///missing",
            "https://user@host.org/",
            "https://example.org:99999/",
        ] {
            assert!(!link(addr), "{addr}");
        }
    }
    #[test]
    fn custom_icons() {
        assert!(icon("text:🌠"));
        assert!(icon("github"));
        assert!(!icon("data:image/png;base64,dGVzdA=="));
        assert!(!icon("https://example.org/icon.svg"));
    }
}
