use argon2::{
    Algorithm, Argon2, Params, PasswordHash, PasswordHasher, PasswordVerifier, Version,
    password_hash::SaltString,
};
use axum::http::{HeaderMap, header};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use std::{
    collections::VecDeque,
    io,
    io::BufRead,
    time::{Duration, Instant},
};
use zeroize::Zeroizing;

pub const IDLE: Duration = Duration::from_secs(30 * 60);
const LIFE: Duration = Duration::from_secs(12 * 3600);
const WINDOW: Duration = Duration::from_secs(60);
const LOGIN_LIMIT: usize = 6;
const MAX_SESSIONS: usize = 8;

pub fn password_hash(stdin: bool) -> io::Result<String> {
    let password = if stdin {
        let mut input = String::new();
        io::stdin().lock().read_line(&mut input)?;
        while input.ends_with(['\r', '\n']) {
            input.pop();
        }
        Zeroizing::new(input)
    } else {
        let first = Zeroizing::new(rpassword::prompt_password(
            "New admin password (15+ characters): ",
        )?);
        let second = Zeroizing::new(rpassword::prompt_password("Confirm password: ")?);
        if first != second {
            return Err(io::Error::other("Passwords do not match"));
        }
        first
    };
    if password.trim().chars().count() < 15 || password.len() > 256 {
        return Err(io::Error::other(
            "Use at least 15 non-padding characters, at most 256 UTF-8 bytes",
        ));
    }
    let mut salt_bytes = [0u8; 16];
    getrandom::fill(&mut salt_bytes)
        .map_err(|_| io::Error::other("OS random source unavailable"))?;
    let salt = SaltString::encode_b64(&salt_bytes).expect("16-byte salt");
    let params = Params::new(64 * 1024, 3, 1, None).unwrap();
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
        .hash_password(password.as_bytes(), &salt)
        .map(|phc| phc.to_string())
        .map_err(|_| io::Error::other("Password hashing failed"))
}

pub fn valid_hash(hash: &str) -> bool {
    PasswordHash::new(hash).is_ok_and(|phc| {
        phc.algorithm.as_str() == "argon2id" && phc.hash.is_some() && phc.salt.is_some()
    })
}

pub fn verify(hash: &str, password: &str) -> bool {
    PasswordHash::new(hash).is_ok_and(|phc| {
        Argon2::default()
            .verify_password(password.as_bytes(), &phc)
            .is_ok()
    })
}

#[derive(Default)]
pub struct Auth {
    attempts: VecDeque<Instant>,
    sessions: VecDeque<Session>,
}

struct Session {
    id: Zeroizing<String>,
    created: Instant,
    last_used: Instant,
}

fn ct_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

impl Auth {
    // Single administrator. Count attempts globally, including behind reverse proxies.
    pub fn allow_attempt(&mut self, now: Instant) -> bool {
        self.attempts.retain(|t| now.duration_since(*t) < WINDOW);
        if self.attempts.len() >= LOGIN_LIMIT {
            return false;
        }
        self.attempts.push_back(now);
        true
    }

    pub fn issue(&mut self, now: Instant) -> Result<String, getrandom::Error> {
        let mut raw = [0; 32];
        getrandom::fill(&mut raw)?;
        let id = URL_SAFE_NO_PAD.encode(raw);
        self.attempts.clear();
        if self.sessions.len() >= MAX_SESSIONS {
            self.sessions.pop_front();
        }
        self.sessions.push_back(Session {
            id: Zeroizing::new(id.clone()),
            created: now,
            last_used: now,
        });
        Ok(id)
    }

    pub fn revoke(&mut self, id: &str) {
        self.sessions
            .retain(|session| !ct_eq(session.id.as_bytes(), id.as_bytes()));
    }

    pub fn active(&mut self, id: &str, now: Instant) -> Option<u64> {
        self.sessions.retain(|s| {
            now.duration_since(s.created) < LIFE && now.duration_since(s.last_used) < IDLE
        });
        let mut matched = None;
        for (idx, session) in self.sessions.iter().enumerate() {
            if ct_eq(session.id.as_bytes(), id.as_bytes()) {
                matched = Some(idx);
            }
        }
        let session = self.sessions.get_mut(matched?)?;
        session.last_used = now;
        Some(
            IDLE.min(LIFE - now.duration_since(session.created))
                .as_secs()
                .max(1),
        )
    }
}

fn name(secure: bool) -> &'static str {
    if secure {
        "__Host-staridx"
    } else {
        "staridx_local"
    }
}

pub fn read_cookie(headers: &HeaderMap, secure: bool) -> Option<&str> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|s| s.split(';'))
        .filter_map(|s| s.trim().split_once('='))
        .find(|(k, _)| *k == name(secure))
        .map(|(_, v)| v)
}

pub fn cookie(id: &str, secure: bool) -> String {
    let age = if id.is_empty() { 0 } else { LIFE.as_secs() };
    let flag = if secure { "; Secure" } else { "" };
    format!(
        "{}={id}; Path=/; HttpOnly; SameSite=Strict; Max-Age={age}{flag}",
        name(secure)
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn session_expiration_and_logout() {
        let mut auth = Auth::default();
        let now = Instant::now();
        let id = auth.issue(now).unwrap();
        assert!(auth.active(&id, now).is_some());
        assert!(auth.active(&id, now + IDLE).is_none());
        let id = auth.issue(now).unwrap();
        for i in 0..48 {
            assert!(auth.active(&id, now + IDLE * i / 2).is_some());
        }
        assert!(auth.active(&id, now + LIFE).is_none());
        let id = auth.issue(now).unwrap();
        auth.revoke(&id);
        assert!(auth.active(&id, now).is_none());
    }
    #[test]
    fn attempts_are_bounded() {
        let mut auth = Auth::default();
        let now = Instant::now();
        for _ in 0..LOGIN_LIMIT {
            assert!(auth.allow_attempt(now));
        }
        assert!(!auth.allow_attempt(now));
        assert!(auth.allow_attempt(now + WINDOW));
    }
    #[test]
    fn cookie_policy() {
        let value = cookie("token", true);
        assert!(value.starts_with("__Host-staridx="));
        for flag in ["HttpOnly", "SameSite=Strict", "Secure", "Path=/"] {
            assert!(value.contains(flag));
        }
        assert!(cookie("", false).contains("Max-Age=0"));
    }
}
