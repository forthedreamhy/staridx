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

pub fn accepts_gzip(headers: &HeaderMap) -> bool {
    headers
        .get_all(ACCEPT_ENCODING)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|s| s.split(','))
        .any(|part| {
            let mut segments = part.split(';');
            let Some(coding) = segments.next().map(str::trim) else {
                return false;
            };
            if !coding.eq_ignore_ascii_case("gzip") {
                return false;
            }
            for param in segments {
                if let Some((k, v)) = param.split_once('=')
                    && k.trim().eq_ignore_ascii_case("q")
                {
                    return v.trim().parse::<f32>().is_ok_and(|q| q > 0.0);
                }
            }
            true
        })
}

fn etag_matches(headers: &HeaderMap, tag: &str) -> bool {
    let target = tag.strip_prefix("W/").unwrap_or(tag);
    headers
        .get_all(IF_NONE_MATCH)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|s| s.split(','))
        .map(str::trim)
        .any(|candidate| {
            candidate == "*" || candidate.strip_prefix("W/").unwrap_or(candidate) == target
        })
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
        "/defaults.en.json" => asset!("defaults.en.json", "application/json"),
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
    if etag_matches(&headers, tag) {
        return (StatusCode::NOT_MODIFIED, cache).into_response();
    }
    if let Some(encoded) = gzip
        && accepts_gzip(&headers)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gzip_negotiation() {
        let mut h = HeaderMap::new();
        h.insert(ACCEPT_ENCODING, "br, gzip;q=0.8, deflate".parse().unwrap());
        assert!(accepts_gzip(&h));
        h.insert(ACCEPT_ENCODING, "gzip;q=0".parse().unwrap());
        assert!(!accepts_gzip(&h));
        h.insert(ACCEPT_ENCODING, "gzip;q=0.000, br;q=1".parse().unwrap());
        assert!(!accepts_gzip(&h));
        h.insert(ACCEPT_ENCODING, "GZIP; Q=0.5".parse().unwrap());
        assert!(accepts_gzip(&h));
        h.insert(ACCEPT_ENCODING, "deflate".parse().unwrap());
        assert!(!accepts_gzip(&h));
    }

    #[test]
    fn weak_and_list_etag_matching() {
        let tag = r#"W/"abc123""#;
        let mut h = HeaderMap::new();
        h.insert(IF_NONE_MATCH, r#"W/"abc123""#.parse().unwrap());
        assert!(etag_matches(&h, tag));
        h.insert(IF_NONE_MATCH, r#""abc123""#.parse().unwrap());
        assert!(etag_matches(&h, tag));
        h.insert(IF_NONE_MATCH, r#""old", W/"abc123""#.parse().unwrap());
        assert!(etag_matches(&h, tag));
        h.insert(IF_NONE_MATCH, "*".parse().unwrap());
        assert!(etag_matches(&h, tag));
        h.insert(IF_NONE_MATCH, r#"W/"other""#.parse().unwrap());
        assert!(!etag_matches(&h, tag));
    }
}
