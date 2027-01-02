mod assets;
mod auth;
mod model;

use axum::{
    Json, Router,
    body::Bytes,
    extract::{DefaultBodyLimit, Request, State},
    http::{HeaderMap, Method, StatusCode, Uri, header},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use flate2::{Compression, write::GzEncoder};
use model::Index;
use serde::Deserialize;
use std::{
    env, fs,
    io::{self, Read, Write},
    net::{SocketAddr, TcpStream},
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tokio::sync::Semaphore;
use zeroize::Zeroizing;

type App = Arc<Server>;
type Code = StatusCode;

struct Snapshot {
    revision: u64,
    raw: Bytes,
    gzip: Bytes,
}

impl Snapshot {
    fn new(revision: u64, raw: Vec<u8>) -> io::Result<Self> {
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(&raw)?;
        let gzip = encoder.finish()?;
        Ok(Self {
            revision,
            raw: Bytes::from(raw),
            gzip: Bytes::from(gzip),
        })
    }

    fn empty() -> Self {
        Self {
            revision: 0,
            raw: Bytes::new(),
            gzip: Bytes::new(),
        }
    }
}

struct Server {
    hash: Option<String>,
    auth: Mutex<auth::Auth>,
    verifier: Arc<Semaphore>,
    sites: PathBuf,
    writer: Mutex<()>,
    // No disk reads, serialization, deserialization, or compression on the GET path.
    snapshot: Mutex<Snapshot>,
    origins: Vec<String>,
    secure: bool,
    lang: Option<&'static str>,
}

impl Server {
    fn allowed_origin(&self, headers: &HeaderMap, write: bool) -> bool {
        let Some(raw_host) = headers.get(header::HOST).and_then(|h| h.to_str().ok()) else {
            return false;
        };
        let mut host = raw_host.to_ascii_lowercase();
        if self.secure
            && let Some(stripped) = host.strip_suffix(":443")
        {
            host = stripped.to_owned();
        }
        let Some(origin) = self.origins.iter().find(|origin| {
            origin
                .split_once("://")
                .is_some_and(|(_, authority)| authority == host)
        }) else {
            return false;
        };
        let mut origin_headers = headers.get_all(header::ORIGIN).iter();
        match (origin_headers.next(), origin_headers.next()) {
            (Some(_), Some(_)) => return false,
            (Some(source), None) => {
                if source != origin.as_str() {
                    return false;
                }
            }
            (None, _) if write => return false,
            (None, _) => {}
        }
        for site in headers.get_all("sec-fetch-site") {
            let Ok(value) = site.to_str() else {
                return false;
            };
            if value != "same-origin" && (write || value != "none") {
                return false;
            }
        }
        !write || headers.get("x-staridx").is_some_and(|h| h == "1")
    }

    fn session(&self, headers: &HeaderMap) -> Option<u64> {
        let id = auth::read_cookie(headers, self.secure)?;
        self.auth.lock().unwrap().active(id, Instant::now())
    }
}

async fn api_guard(State(app): State<App>, request: Request, next: Next) -> Response {
    let path = request.uri().path();
    let write = !matches!(*request.method(), Method::GET | Method::HEAD);
    if app.hash.is_some() && !app.allowed_origin(request.headers(), write) {
        return Code::FORBIDDEN.into_response();
    }
    if path == "/api/session" {
        return next.run(request).await;
    }
    if app.hash.is_none() {
        return Code::UNAUTHORIZED.into_response();
    }
    if path == "/api/login" || path == "/api/logout" {
        return next.run(request).await;
    }
    let Some(remaining) = app.session(request.headers()) else {
        return Code::UNAUTHORIZED.into_response();
    };
    let mut response = next.run(request).await;
    response
        .headers_mut()
        .insert("x-session-seconds", remaining.into());
    response
}

async fn security(State(app): State<App>, request: Request, next: Next) -> Response {
    let private = request.uri().path().starts_with("/api/");
    let Ok(mut response) = tokio::time::timeout(Duration::from_secs(15), next.run(request)).await
    else {
        return Code::REQUEST_TIMEOUT.into_response();
    };
    let headers = response.headers_mut();
    if private {
        headers.insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
    }
    if app.secure {
        headers.insert(
            header::STRICT_TRANSPORT_SECURITY,
            "max-age=31536000".parse().unwrap(),
        );
    }
    for (key, value) in [
        (
            "content-security-policy",
            "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'",
        ),
        ("x-content-type-options", "nosniff"),
        ("x-frame-options", "DENY"),
        ("referrer-policy", "no-referrer"),
        ("cross-origin-resource-policy", "same-origin"),
        (
            "permissions-policy",
            "camera=(), microphone=(), geolocation=()",
        ),
    ] {
        headers.insert(key, value.parse().unwrap());
    }
    response
}

async fn session(State(app): State<App>, headers: HeaderMap) -> Response {
    let body = if app.hash.is_none() {
        "demo"
    } else if app.session(&headers).is_some() {
        "private"
    } else {
        "locked"
    };
    let mut response = body.into_response();
    if let Some(lang) = app.lang {
        response
            .headers_mut()
            .insert("x-default-lang", lang.parse().unwrap());
    }
    response
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Login {
    password: String,
}

async fn login(
    State(app): State<App>,
    headers: HeaderMap,
    Json(credentials): Json<Login>,
) -> Result<impl IntoResponse, Code> {
    let password = Zeroizing::new(credentials.password);
    if password.len() > 256 || password.is_empty() {
        return Err(Code::BAD_REQUEST);
    }
    let hash = app.hash.clone().ok_or(Code::UNAUTHORIZED)?;
    let permit = app
        .verifier
        .clone()
        .try_acquire_owned()
        .map_err(|_| Code::TOO_MANY_REQUESTS)?;
    if !app.auth.lock().unwrap().allow_attempt(Instant::now()) {
        return Err(Code::TOO_MANY_REQUESTS);
    }
    let valid = tokio::task::spawn_blocking(move || {
        let _permit = permit;
        auth::verify(&hash, &password)
    })
    .await
    .map_err(|_| Code::INTERNAL_SERVER_ERROR)?;
    if !valid {
        return Err(Code::UNAUTHORIZED);
    }
    let secure = app.secure;
    let mut auth = app.auth.lock().unwrap();
    if let Some(id) = auth::read_cookie(&headers, secure) {
        auth.revoke(id);
    }
    let id = auth
        .issue(Instant::now())
        .map_err(|_| Code::INTERNAL_SERVER_ERROR)?;
    Ok((
        Code::NO_CONTENT,
        [(header::SET_COOKIE, auth::cookie(&id, secure))],
    ))
}

async fn logout(State(app): State<App>, headers: HeaderMap) -> impl IntoResponse {
    let secure = app.secure;
    if let Some(id) = auth::read_cookie(&headers, secure) {
        app.auth.lock().unwrap().revoke(id);
    }
    (
        Code::NO_CONTENT,
        [(header::SET_COOKIE, auth::cookie("", secure))],
    )
}

async fn read_sites(State(app): State<App>, headers: HeaderMap) -> Response {
    let (raw, gzip) = {
        let snap = app.snapshot.lock().unwrap();
        (snap.raw.clone(), snap.gzip.clone())
    };
    if assets::accepts_gzip(&headers) && !gzip.is_empty() && gzip.len() < raw.len() {
        return (
            [
                (header::CONTENT_TYPE, "application/json"),
                (header::CONTENT_ENCODING, "gzip"),
                (header::VARY, "Accept-Encoding"),
            ],
            gzip,
        )
            .into_response();
    }
    (
        [
            (header::CONTENT_TYPE, "application/json"),
            (header::VARY, "Accept-Encoding"),
        ],
        raw,
    )
        .into_response()
}

async fn save_sites(
    State(app): State<App>,
    headers: HeaderMap,
    Json(mut data): Json<Index>,
) -> Result<Json<u64>, Code> {
    data.ensure_engines(app.lang);
    if !data.valid() {
        return Err(Code::UNPROCESSABLE_ENTITY);
    }
    tokio::task::spawn_blocking(move || {
        // Writers serialize on a separate lock. Readers keep serving the last
        // complete snapshot while the next file is synced and renamed.
        let _writer = app.writer.lock().unwrap();
        if app.session(&headers).is_none() {
            return Err(Code::UNAUTHORIZED);
        }
        if app.snapshot.lock().unwrap().revision != data.revision {
            return Err(Code::CONFLICT);
        }
        data.revision = data.revision.checked_add(1).ok_or(Code::CONFLICT)?;
        let bytes = serde_json::to_vec(&data).map_err(|_| Code::INTERNAL_SERVER_ERROR)?;
        if bytes.len() > model::MAX_BYTES {
            return Err(Code::PAYLOAD_TOO_LARGE);
        }
        model::atomic_write(&app.sites, &bytes).map_err(|err| {
            eprintln!("Cannot write sites.json: {err}");
            Code::INTERNAL_SERVER_ERROR
        })?;
        let next = Snapshot::new(data.revision, bytes).map_err(|_| Code::INTERNAL_SERVER_ERROR)?;
        *app.snapshot.lock().unwrap() = next;
        Ok(Json(data.revision))
    })
    .await
    .map_err(|_| Code::INTERNAL_SERVER_ERROR)?
}

fn router(app: App) -> Router {
    let api = Router::new()
        .route("/api/session", get(session))
        .route("/api/login", post(login).layer(DefaultBodyLimit::max(1024)))
        .route(
            "/api/logout",
            post(logout).layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/sites",
            get(read_sites)
                .put(save_sites)
                .layer(DefaultBodyLimit::max(model::MAX_BYTES)),
        )
        .route_layer(middleware::from_fn_with_state(app.clone(), api_guard));
    Router::new()
        .merge(api)
        .route("/healthz", get(|| async { "ok" }))
        .fallback(get(assets::serve))
        .layer(middleware::from_fn_with_state(app.clone(), security))
        .with_state(app)
}

fn healthcheck(mut addr: SocketAddr) -> io::Result<()> {
    if addr.ip().is_unspecified() {
        addr.set_ip(if addr.is_ipv4() {
            std::net::Ipv4Addr::LOCALHOST.into()
        } else {
            std::net::Ipv6Addr::LOCALHOST.into()
        });
    }
    let timeout = Duration::from_secs(2);
    let mut stream = TcpStream::connect_timeout(&addr, timeout)?;
    stream.set_read_timeout(Some(timeout))?;
    stream.write_all(b"GET /healthz HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")?;
    let mut response = String::new();
    stream.read_to_string(&mut response)?;
    if response.starts_with("HTTP/1.1 200 ") && response.ends_with("\r\n\r\nok") {
        Ok(())
    } else {
        Err(io::Error::other("health check failed"))
    }
}

fn parse_origin(raw: &str) -> io::Result<Option<String>> {
    let origin = raw.trim().trim_end_matches('/');
    if origin.is_empty() {
        return Ok(None);
    }
    let lower = origin.to_ascii_lowercase();
    let parsed = lower.parse::<Uri>().map_err(io::Error::other)?;
    let Some(authority) = parsed.authority() else {
        return Err(io::Error::other(
            "STARIDX_ORIGIN must be an HTTPS origin, without path or credentials",
        ));
    };
    if authority.host().is_empty()
        || authority.as_str().contains('@')
        || (authority.as_str() != authority.host() && parsed.port_u16().is_none())
        || lower != format!("https://{authority}")
    {
        return Err(io::Error::other(
            "STARIDX_ORIGIN must be an HTTPS origin, without path or credentials",
        ));
    }
    let normalized = match parsed.port_u16() {
        Some(443) | None => format!("https://{}", authority.host()),
        Some(port) => format!("https://{}:{port}", authority.host()),
    };
    Ok(Some(normalized))
}

fn public_origin() -> io::Result<Option<String>> {
    parse_origin(&env::var("STARIDX_ORIGIN").unwrap_or_default())
}

fn parse_lang(raw: &str) -> io::Result<Option<&'static str>> {
    let lower = raw.trim().to_ascii_lowercase();
    if lower.is_empty() {
        Ok(None)
    } else if lower == "zh" || lower.starts_with("zh-") || lower.starts_with("zh_") {
        Ok(Some("zh"))
    } else if lower == "en" || lower.starts_with("en-") || lower.starts_with("en_") {
        Ok(Some("en"))
    } else {
        Err(io::Error::other("STARIDX_LANG must be zh or en"))
    }
}

// PID 1 in the scratch image must handle SIGTERM itself during a Docker stop.
async fn shutdown() {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{SignalKind, signal};
        let mut term = signal(SignalKind::terminate()).expect("install SIGTERM handler");
        tokio::select! {
            _ = term.recv() => {},
            _ = tokio::signal::ctrl_c() => {},
        }
    }
    #[cfg(not(unix))]
    let _ = tokio::signal::ctrl_c().await;
}

#[tokio::main(flavor = "multi_thread", worker_threads = 2)]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let addr: SocketAddr = env::var("STARIDX_LISTEN")
        .unwrap_or_else(|_| "127.0.0.1:18181".into())
        .parse()?;
    let args = env::args().skip(1).collect::<Vec<_>>();
    if args.first().is_some_and(|s| s == "healthcheck") {
        return Ok(healthcheck(addr)?);
    }
    let data = PathBuf::from(env::var_os("STARIDX_DATA").unwrap_or_else(|| "data".into()));
    let mut builder = fs::DirBuilder::new();
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.recursive(true).create(&data)?;
    let lock = fs::File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(data.join(".lock"))?;
    lock.try_lock()
        .map_err(|_| "Data directory in use. Stop the server before setting a password.")?;
    let secret = data.join("admin.phc");
    let sites = data.join("sites.json");
    match args
        .iter()
        .map(String::as_str)
        .collect::<Vec<_>>()
        .as_slice()
    {
        ["set-password"] | ["set-password", "--stdin"] => {
            let hash = auth::password_hash(args.len() == 2)?;
            model::atomic_write(&secret, hash.as_bytes())?;
            println!("Admin password set. Start StarIdx to sign in.");
            return Ok(());
        }
        [] | ["serve"] => {}
        _ => return Err("Usage: staridx [serve | set-password [--stdin] | healthcheck]".into()),
    }
    let lang = parse_lang(&env::var("STARIDX_LANG").unwrap_or_default())?;
    let hash = if secret.try_exists()? {
        let hash = fs::read_to_string(secret)?;
        if !auth::valid_hash(&hash) {
            return Err("Invalid admin.phc. Run set-password.".into());
        }
        if !sites.try_exists()? {
            let defaults = if lang == Some("en") {
                model::DEFAULTS_EN
            } else {
                model::DEFAULTS
            };
            model::atomic_write(&sites, defaults)?;
        }
        Some(hash)
    } else if sites.try_exists()? {
        return Err("Missing admin.phc for existing data. Run set-password.".into());
    } else {
        None
    };
    let snapshot = if hash.is_some() {
        let index = Index::load(&sites, lang)?;
        Snapshot::new(index.revision, serde_json::to_vec(&index)?)?
    } else {
        eprintln!("Local demo only. No private data is served. Run set-password for private mode.");
        Snapshot::empty()
    };
    let origin = public_origin()?;
    let secure = origin.is_some();
    let origins = match origin {
        Some(url) => vec![url],
        None => ["localhost", "127.0.0.1", "[::1]"]
            .map(|host| format!("http://{host}:{}", addr.port()))
            .to_vec(),
    };
    let app = Arc::new(Server {
        hash,
        auth: Mutex::default(),
        verifier: Arc::new(Semaphore::new(1)),
        sites,
        writer: Mutex::new(()),
        snapshot: Mutex::new(snapshot),
        origins,
        secure,
        lang,
    });
    let listener = tokio::net::TcpListener::bind(addr).await?;
    println!("StarIdx listening on {addr}");
    axum::serve(listener, router(app))
        .with_graceful_shutdown(shutdown())
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_server(origins: Vec<&str>, secure: bool) -> Server {
        Server {
            hash: Some("hash".into()),
            auth: Mutex::default(),
            verifier: Arc::new(Semaphore::new(1)),
            sites: PathBuf::from("sites.json"),
            writer: Mutex::new(()),
            snapshot: Mutex::new(Snapshot::empty()),
            origins: origins.into_iter().map(str::to_owned).collect(),
            secure,
            lang: None,
        }
    }

    #[test]
    fn language_parsing() {
        assert_eq!(parse_lang("").unwrap(), None);
        assert_eq!(parse_lang("  ").unwrap(), None);
        assert_eq!(parse_lang("zh").unwrap(), Some("zh"));
        assert_eq!(parse_lang("zh-CN").unwrap(), Some("zh"));
        assert_eq!(parse_lang("ZH_hans").unwrap(), Some("zh"));
        assert_eq!(parse_lang("en").unwrap(), Some("en"));
        assert_eq!(parse_lang("en-US").unwrap(), Some("en"));
        assert_eq!(parse_lang("EN_GB").unwrap(), Some("en"));
        assert!(parse_lang("fr").is_err());
    }

    #[test]
    fn origin_parsing() {
        assert_eq!(parse_origin("").unwrap(), None);
        assert_eq!(
            parse_origin("https://Nav.Example.com/").unwrap().as_deref(),
            Some("https://nav.example.com")
        );
        assert_eq!(
            parse_origin("https://nav.example.com:443")
                .unwrap()
                .as_deref(),
            Some("https://nav.example.com")
        );
        assert_eq!(
            parse_origin("https://nav.example.com:8443/")
                .unwrap()
                .as_deref(),
            Some("https://nav.example.com:8443")
        );
        for bad in [
            "http://nav.example.com",
            "https://:443",
            "https://user@nav.example.com",
            "https://nav.example.com/path",
            "https://nav.example.com?q=1",
        ] {
            assert!(parse_origin(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn origin_and_fetch_metadata_guards() {
        let srv = test_server(vec!["https://nav.example.com"], true);
        let mut h = HeaderMap::new();
        h.insert(header::HOST, "NAV.EXAMPLE.COM:443".parse().unwrap());
        h.insert(header::ORIGIN, "https://nav.example.com".parse().unwrap());
        h.insert("x-staridx", "1".parse().unwrap());
        h.insert("sec-fetch-site", "same-origin".parse().unwrap());
        assert!(srv.allowed_origin(&h, true));
        assert!(srv.allowed_origin(&h, false));

        // Cross-site Fetch Metadata must be blocked for both reads and writes.
        let mut cross = h.clone();
        cross.insert("sec-fetch-site", "cross-site".parse().unwrap());
        assert!(!srv.allowed_origin(&cross, false));
        assert!(!srv.allowed_origin(&cross, true));

        // Direct browser navigation (Sec-Fetch-Site: none) allowed for GET, rejected for writes.
        let mut direct = h.clone();
        direct.insert("sec-fetch-site", "none".parse().unwrap());
        assert!(srv.allowed_origin(&direct, false));
        assert!(!srv.allowed_origin(&direct, true));

        // Duplicate Origin headers must be rejected.
        let mut dup = h.clone();
        dup.append(header::ORIGIN, "https://evil.example".parse().unwrap());
        assert!(!srv.allowed_origin(&dup, false));
        assert!(!srv.allowed_origin(&dup, true));
    }
}
