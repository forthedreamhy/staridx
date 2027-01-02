use axum::http::Uri;
use base64::{Engine, engine::general_purpose::STANDARD};
use serde::{Deserialize, Serialize};
use std::{fs, io, io::Write, path::Path};
use tempfile::NamedTempFile;

pub const DEFAULTS: &[u8] = include_bytes!("../web/defaults.json");
pub const DEFAULTS_EN: &[u8] = include_bytes!("../web/defaults.en.json");
pub const MAX_BYTES: usize = 2 * 1024 * 1024;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Index {
    pub revision: u64,
    groups: Vec<Group>,
    #[serde(default)]
    engines: Option<Vec<SearchEngine>>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct SearchEngine {
    name: String,
    url: String,
    icon: String,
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

fn default_engines(lang: Option<&str>) -> Vec<SearchEngine> {
    let presets = if lang == Some("en") {
        [
            ("Google", "https://www.google.com/search?q=", "google"),
            ("Bing", "https://www.bing.com/search?q=", "bing"),
            ("Baidu", "https://www.baidu.com/s?wd=", "baidu"),
        ]
    } else {
        [
            ("谷歌", "https://www.google.com/search?q=", "google"),
            ("必应", "https://www.bing.com/search?q=", "bing"),
            ("百度", "https://www.baidu.com/s?wd=", "baidu"),
        ]
    };
    presets
        .into_iter()
        .map(|(name, url, icon)| SearchEngine {
            name: name.into(),
            url: url.into(),
            icon: icon.into(),
        })
        .collect()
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

fn search_link(s: &str) -> bool {
    if s.len() > 2048 || s.contains(['\\', ' ']) || !s.is_ascii() {
        return false;
    }
    let probe = s.replace("{q}", "test").replace("%s", "test");
    !probe.contains(['{', '}']) && link(&probe)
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
    pub fn ensure_engines(&mut self, lang: Option<&str>) {
        if self.engines.is_none() {
            self.engines = Some(default_engines(lang));
        }
    }

    pub fn valid(&self) -> bool {
        let engines_valid = self.engines.as_deref().is_none_or(|engines| {
            engines.len() <= 20
                && engines.iter().enumerate().all(|(i, engine)| {
                    label(&engine.name, 24)
                        && !engines[..i]
                            .iter()
                            .any(|e| e.name.trim() == engine.name.trim())
                        && search_link(&engine.url)
                        && icon(&engine.icon)
                })
        });
        engines_valid
            && (1..=24).contains(&self.groups.len())
            && self.groups.iter().map(|g| g.sites.len()).sum::<usize>() <= 500
            && self.groups.iter().enumerate().all(|(i, group)| {
                label(&group.name, 24)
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

    pub fn load(path: &Path, lang: Option<&str>) -> io::Result<Self> {
        let bytes = fs::read(path)?;
        let mut index: Self = serde_json::from_slice(&bytes)?;
        index.ensure_engines(lang);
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
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        tmp.as_file()
            .set_permissions(fs::Permissions::from_mode(0o600))?;
    }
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
        for preset in [DEFAULTS, DEFAULTS_EN] {
            let index: Index = serde_json::from_slice(preset).unwrap();
            assert!(index.valid());
            assert_eq!(index.engines.as_deref().map(<[_]>::len), Some(3));
        }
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
    fn search_engine_rules() {
        for url in [
            "https://www.google.com/search?q=",
            "https://duckduckgo.com/?q={q}&ia=web",
            "https://github.com/search?q=%s&type=code",
        ] {
            assert!(search_link(url), "{url}");
        }
        for bad in [
            "",
            "javascript:{q}",
            "https://{q}@evil.org/",
            "https://example.com/search?q={bad}",
            "https://example.com/search?q=a b",
        ] {
            assert!(!search_link(bad), "{bad}");
        }
        // Empty engines list is valid (built-in local search always remains).
        let mut index: Index = serde_json::from_slice(DEFAULTS).unwrap();
        index.engines = Some(Vec::new());
        assert!(index.valid());
        // Legacy sites.json without engines initializes defaults.
        let mut legacy: Index =
            serde_json::from_str(r#"{"revision":0,"groups":[{"name":"Home","icon":"star","sites":[{"name":"A","description":"","url":"https://a.test/","lan":"","icon":""}]}]}"#)
                .unwrap();
        assert!(legacy.engines.is_none());
        legacy.ensure_engines(Some("en"));
        assert_eq!(legacy.engines.as_deref().unwrap().len(), 3);
        assert!(legacy.valid());
    }
    #[test]
    fn custom_icons() {
        assert!(icon("text:🌠"));
        assert!(icon("github"));
        assert!(!icon("data:image/png;base64,dGVzdA=="));
        assert!(!icon("https://example.org/icon.svg"));
    }
    #[test]
    fn group_name_limits() {
        let mut index: Index = serde_json::from_slice(DEFAULTS_EN).unwrap();
        index.groups[0].name = "a".repeat(24);
        assert!(index.valid());
        index.groups[0].name = "a".repeat(25);
        assert!(!index.valid());
    }
    #[cfg(unix)]
    #[test]
    fn atomic_write_permissions() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("secret.phc");
        atomic_write(&target, b"test").unwrap();
        let mode = fs::metadata(&target).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600);
    }
}
