use axum::{
    http::{HeaderMap, StatusCode, Uri, header::*},
    response::{IntoResponse, Response},
};

macro_rules! asset {
    ($file:literal, $mime:literal) => {
        (
            $mime,
            env!(concat!("TAG_", $file)),
            include_bytes!(concat!("../web/", $file)).as_slice(),
            Some(include_bytes!(concat!(env!("OUT_DIR"), "/", $file, ".gz")).as_slice()),
        )
    };
}

pub async fn serve(uri: Uri, headers: HeaderMap) -> Response {
    let (mime, tag, raw, gzip) = match uri.path() {
        "/" => asset!("index.html", "text/html; charset=utf-8"),
        "/app.js" => asset!("app.js", "text/javascript; charset=utf-8"),
        "/app.css" => asset!("app.css", "text/css; charset=utf-8"),
        "/icons.svg" => asset!("icons.svg", "image/svg+xml"),
        "/logo.svg" => asset!("logo.svg", "image/svg+xml"),
        "/stars.svg" => asset!("stars.svg", "image/svg+xml"),
        "/defaults.json" => asset!("defaults.json", "application/json"),
        "/astro.webp" => (
            "image/webp",
            env!("TAG_astro.webp"),
            include_bytes!("../web/astro.webp").as_slice(),
            None,
        ),
        _ => return StatusCode::NOT_FOUND.into_response(),
    };
    let cache = [
        (CACHE_CONTROL, "no-cache"),
        (ETAG, tag),
        (VARY, "Accept-Encoding"),
    ];
    if headers.get(IF_NONE_MATCH).is_some_and(|v| v == tag) {
        return (StatusCode::NOT_MODIFIED, cache).into_response();
    }
    if let Some(encoded) = gzip
        && headers
            .get(ACCEPT_ENCODING)
            .and_then(|v| v.to_str().ok())
            .is_some_and(|s| s.split(',').any(|v| v.trim().eq_ignore_ascii_case("gzip")))
    {
        return (
            cache,
            [(CONTENT_TYPE, mime), (CONTENT_ENCODING, "gzip")],
            encoded,
        )
            .into_response();
    }
    (cache, [(CONTENT_TYPE, mime)], raw).into_response()
}
