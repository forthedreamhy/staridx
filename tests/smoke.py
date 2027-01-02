"""Run against disposable data. Use --browser for additional Chromium interactions."""

import argparse
import gzip
import http.client
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import tempfile
import time
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parents[1]
EXE = ROOT / "target/release/staridx"


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def request(port, path, method="GET", data=None, cookie=None, origin=None, expected=200, extra_headers=None):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    headers = {}
    if cookie:
        headers["Cookie"] = cookie
    if data is not None:
        headers.update({"Content-Type": "application/json", "X-StarIdx": "1"})
        if origin:
            headers["Origin"] = origin
    if extra_headers:
        headers.update(extra_headers)
    conn.request(method, path, json.dumps(data).encode() if data is not None else None, headers)
    response = conn.getresponse()
    body = response.read()
    conn.close()
    assert response.status == expected, (path, response.status, expected)
    if path.startswith("/api/"):
        assert response.headers["Cache-Control"] == "no-store"
    return body, response.headers


@contextmanager
def running(env, port):
    server = subprocess.Popen([EXE], env=env)
    try:
        for _ in range(100):
            if server.poll() is not None:
                raise RuntimeError("Server failed to start")
            try:
                assert request(port, "/healthz")[0] == b"ok"
                break
            except ConnectionError:
                time.sleep(0.05)
        subprocess.run([EXE, "healthcheck"], env=env, check=True)
        yield
    finally:
        server.terminate()
        server.wait(timeout=5)


def ui_zh(browser, origin, password):
    context = browser.new_context(viewport={"width": 1366, "height": 768}, locale="zh-CN", accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(origin)
    assert page.locator("html").get_attribute("lang") == "zh-CN"
    assert page.locator("#login h1").inner_text() == "登录 StarIdx"
    assert page.locator("#lang").inner_text() == "EN"
    # Verify switching language on login screen and switching back.
    page.locator("#lang").click()
    assert page.locator("html").get_attribute("lang") == "en"
    assert page.locator("#login h1").inner_text() == "Sign in to StarIdx"
    assert page.locator("#lang").inner_text() == "中"
    page.locator("#lang").click()
    assert page.locator("html").get_attribute("lang") == "zh-CN"
    page.locator("#password").fill(password)
    page.locator("#login-form .primary").click()
    page.wait_for_selector("#dashboard")
    page.locator("#theme").click()
    assert page.locator("html").get_attribute("data-theme") == "light"
    # Verify default engines (谷歌, 必应, 百度, 站内搜索) + manage engines from search bar.
    page.locator("#engine").click()
    assert page.locator("#engine-menu").get_by_role("button", name="谷歌").count() == 1
    assert page.locator("#engine-menu").get_by_role("button", name="必应").count() == 1
    assert page.locator("#engine-menu").get_by_role("button", name="百度").count() == 1
    page.locator("#engine-menu").get_by_role("button", name="管理搜索引擎").click()
    assert page.locator("#dialog-title").inner_text() == "管理搜索引擎"
    # Built-in local search row has 内置 tag and no delete button.
    assert page.locator("dialog .pill-tag").inner_text() == "内置"
    assert page.locator("dialog button[aria-label='删除 站内搜索']").count() == 0
    # Delete default 百度 engine and add a custom DuckDuckGo engine with {q} placeholder.
    page.locator("dialog button[aria-label='删除 百度']").click()
    page.get_by_role("button", name="确认删除").click()
    page.wait_for_function("() => !document.querySelector('dialog button[aria-label=\"删除 百度\"]')")
    page.get_by_role("button", name="添加搜索引擎", exact=True).click()
    page.fill('[name="engineName"]', "DuckDuckGo")
    page.fill('[name="engineUrl"]', "duckduckgo.com/?q={q}")
    page.locator("dialog .primary").click()
    page.wait_for_function("() => document.querySelector('#dialog-title')?.textContent === '管理搜索引擎'")
    page.locator("#close").click()
    page.locator("#engine").click()
    assert page.locator("#engine-menu").get_by_role("button", name="百度").count() == 0
    assert page.locator("#engine-menu").get_by_role("button", name="DuckDuckGo").count() == 1
    page.get_by_role("button", name="站内搜索").click()
    page.locator("#query").fill("智能家居")
    page.locator("#query").press("ArrowDown")
    assert page.evaluate("document.activeElement?.getAttribute('href')") == "https://my.home-assistant.io/"
    page.locator("#query").focus()
    page.locator("#query").press("Enter")
    assert page.locator(".site").count() == 1
    assert page.locator(".site").get_attribute("href") == "https://my.home-assistant.io/"
    page.locator(".net-btn").click()
    page.locator("#net-menu").get_by_text("内网").click()
    assert page.locator(".site").get_attribute("href") == "http://homeassistant.local:8123/"
    # Verify Escape clears search before blurring.
    page.locator("#query").focus()
    page.locator("#query").press("Escape")
    assert page.locator("#query").input_value() == ""
    page.get_by_role("button", name="自建", exact=True).click()
    assert page.locator(".site").count() == 5
    # Verify direct category bar add (+) and inline heading edit (pencil).
    page.locator("#add-group").click()
    page.locator("dialog input").fill("星球")
    page.locator("dialog .primary").click()
    page.wait_for_selector("dialog", state="hidden")
    assert page.locator("#title").inner_text() == "星球网站"
    page.locator("#edit-group").click()
    page.locator("dialog input").fill("星图")
    page.locator("dialog .primary").click()
    page.wait_for_selector("dialog", state="hidden")
    assert page.locator("#title").inner_text() == "星图网站"
    # Verify automatic scheme completion (WAN -> https://, LAN -> http://).
    page.locator("#add").click()
    page.fill('[name="siteName"]', "测试链接")
    page.fill('[name="url"]', "example.org")
    page.fill('[name="lan"]', "test.local:9123")
    page.locator("dialog input[type=file]").set_input_files(ROOT / "web/astro.webp")
    page.wait_for_selector(".sample img")
    page.locator("dialog .primary").click()
    page.wait_for_selector("dialog", state="hidden")
    assert page.locator(".site").get_attribute("href") == "http://test.local:9123/"
    assert page.locator(".site img").get_attribute("src").startswith("data:image/png;base64,")
    # Add a second site and verify continuous reordering keeps dialog open.
    page.locator("#add").click()
    page.fill('[name="siteName"]', "第二站点")
    page.fill('[name="url"]', "https://example.net/")
    page.locator("dialog .primary").click()
    page.wait_for_selector("dialog", state="hidden")
    page.locator(".card").nth(1).hover()
    page.locator(".card").nth(1).locator(".edit").click()
    page.get_by_role("button", name="前移").click()
    page.wait_for_function("() => document.querySelector('.card strong')?.textContent === '第二站点'")
    assert page.locator("dialog[open]").count() == 1
    page.get_by_role("button", name="删除", exact=True).click()
    page.get_by_role("button", name="确认删除").click()
    page.wait_for_selector("dialog", state="hidden")
    page.reload()
    # Verify custom engine & category persisted across reload.
    page.locator("#engine").click()
    assert page.locator("#engine-menu").get_by_role("button", name="DuckDuckGo").count() == 1
    assert page.locator("#engine-menu").get_by_role("button", name="百度").count() == 0
    page.locator("#engine").click()
    page.get_by_role("button", name="星图", exact=True).click()
    assert page.locator(".site").get_attribute("href") == "http://test.local:9123/"
    assert page.locator("html").get_attribute("data-theme") == "light"
    # Verify grapheme-safe ZWJ emoji rendering in badge.
    page.locator(".site").hover()
    page.locator(".edit").click()
    page.fill('[name="textIcon"]', "👨‍💻")
    page.locator("dialog .primary").click()
    page.wait_for_selector("dialog", state="hidden")
    assert page.locator(".site .badge").inner_text() == "👨‍💻"
    page.locator(".site").hover()
    page.locator(".edit").click()
    page.get_by_role("button", name="删除", exact=True).click()
    page.get_by_role("button", name="确认删除").click()
    page.wait_for_selector("#empty")
    page.set_viewport_size({"width": 360, "height": 740})
    page.locator("#categories button").first.click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#account").click()
    page.wait_for_selector("#login")
    assert page.locator(".card").count() == 0
    page.reload()
    page.wait_for_selector("#login")
    assert not errors, errors
    context.close()


def ui_en(browser, origin, password):
    context = browser.new_context(viewport={"width": 1366, "height": 768}, locale="en-US", accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(origin)
    assert page.locator("html").get_attribute("lang") == "en"
    assert page.locator("#login h1").inner_text() == "Sign in to StarIdx"
    assert page.locator("#lang").inner_text() == "中"
    page.locator("#password").fill(password)
    page.locator("#login-form .primary").click()
    page.wait_for_selector("#dashboard")
    assert page.locator("#add").inner_text() == "Add site"
    page.locator("#engine").click()
    page.get_by_role("button", name="Local search").click()
    page.locator("#query").fill("Smart home")
    page.locator("#query").press("Enter")
    assert page.locator(".site").count() == 1
    assert page.locator(".site").get_attribute("href") == "https://my.home-assistant.io/"
    page.locator(".net-btn").click()
    page.locator("#net-menu").get_by_text("LAN").click()
    assert page.locator(".site").get_attribute("href") == "http://homeassistant.local:8123/"
    page.locator("#clear").click()
    page.get_by_role("button", name="Self-Hosted", exact=True).click()
    assert page.locator(".site").count() == 5
    # Export backup, delete all external engines, verify Local search stays undeletable, then restore backup.
    page.locator("#settings").click()
    assert page.locator("#dialog-title").inner_text() == "Settings"
    with page.expect_download() as dl_info:
        page.get_by_role("button", name="Export", exact=True).click()
    backup_path = dl_info.value.path()
    backup_data = json.loads(Path(backup_path).read_text())
    assert backup_data["groups"][0]["name"] == "Favorites"
    assert [e["name"] for e in backup_data["engines"]] == ["Google", "Bing", "Baidu"]
    page.get_by_role("button", name="Manage (4)", exact=True).click()
    for name in ["Google", "Bing", "Baidu"]:
        page.locator(f"dialog button[aria-label='Delete {name}']").click()
        page.get_by_role("button", name="Confirm delete").click()
        page.wait_for_function(f"() => !document.querySelector('dialog button[aria-label=\"Delete {name}\"]')")
    assert page.locator("dialog .pill-tag").inner_text() == "Built-in"
    page.locator("#close").click()
    page.locator("#close").click()
    page.reload()
    page.locator("#engine").click()
    assert page.locator("#engine-menu").get_by_role("button", name="Google").count() == 0
    assert page.locator("#engine-menu").get_by_role("button", name="Local search").count() == 1
    page.locator("#engine").click()
    # Add >12-char English category, then restore exported backup (restores engines + removes Documentation).
    page.locator("#add-group").click()
    page.locator("dialog input").fill("Documentation")
    page.locator("dialog .primary").click()
    page.wait_for_selector("dialog", state="hidden")
    assert page.locator("#title").inner_text() == "Documentation"
    page.locator("#settings").click()
    page.locator('dialog input[type="file"]').set_input_files(backup_path)
    page.get_by_role("button", name="Import", exact=True).click()
    page.wait_for_selector("dialog", state="hidden")
    assert page.get_by_role("button", name="Documentation", exact=True).count() == 0
    page.locator("#engine").click()
    assert page.locator("#engine-menu").get_by_role("button", name="Google").count() == 1
    page.locator("#engine").click()
    page.locator("#settings").click()
    page.locator(".lang-switch").get_by_role("button", name="简体中文").click()
    assert page.locator("html").get_attribute("lang") == "zh-CN"
    assert page.locator("#dialog-title").inner_text() == "导航设置"
    page.locator("#close").click()
    page.reload()
    assert page.locator("html").get_attribute("lang") == "zh-CN"
    page.locator("#lang").click()
    assert page.locator("html").get_attribute("lang") == "en"
    page.set_viewport_size({"width": 360, "height": 740})
    page.locator("#categories button").first.click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#account").click()
    page.wait_for_selector("#login")
    assert not errors, errors
    context.close()


def ui_demo_i18n(browser):
    port = free_port()
    addr = f"127.0.0.1:{port}"
    origin = "http://" + addr
    with tempfile.TemporaryDirectory() as data:
        env = dict(os.environ, STARIDX_LISTEN=addr, STARIDX_DATA=data, STARIDX_ORIGIN="", STARIDX_LANG="")
        with running(env, port):
            context = browser.new_context(viewport={"width": 1366, "height": 768}, locale="en-US")
            page = context.new_page()
            page.set_default_timeout(5000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            # Seed corrupted demo sessionStorage to verify graceful recovery.
            page.add_init_script("sessionStorage.setItem('staridx.demo.1', '{\"groups\":[]}');")
            page.goto(origin)
            page.wait_for_selector("#dashboard")
            assert page.locator("html").get_attribute("lang") == "en"
            assert page.locator("#categories button").first.inner_text() == "Favorites"
            page.locator("#lang").click()
            page.wait_for_function("() => document.querySelector('#categories button')?.textContent === '常用'")
            assert page.locator("html").get_attribute("lang") == "zh-CN"
            assert not errors, errors
            context.close()

        env_zh = dict(env, STARIDX_LANG="zh")
        with running(env_zh, port):
            context = browser.new_context(viewport={"width": 1366, "height": 768}, locale="en-US")
            page = context.new_page()
            page.set_default_timeout(5000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(origin)
            page.wait_for_selector("#dashboard")
            assert page.locator("html").get_attribute("lang") == "zh-CN"
            assert page.locator("#categories button").first.inner_text() == "常用"
            assert not errors, errors
            context.close()


def test_en_server(password, browser=None):
    port = free_port()
    addr = f"127.0.0.1:{port}"
    origin = "http://" + addr
    with tempfile.TemporaryDirectory() as data:
        env = dict(os.environ, STARIDX_LISTEN=addr, STARIDX_DATA=data, STARIDX_ORIGIN="", STARIDX_LANG="en")
        with running(env, port):
            body, headers = request(port, "/api/session")
            assert body == b"demo"
            assert headers.get("X-Default-Lang") == "en"
        subprocess.run([EXE, "set-password", "--stdin"], input=password.encode(), env=env, check=True)
        with running(env, port):
            body, headers = request(port, "/api/session")
            assert body == b"locked"
            assert headers.get("X-Default-Lang") == "en"
            _, headers = request(port, "/api/login", "POST", {"password": password}, origin=origin, expected=204)
            cookie = headers["Set-Cookie"].split(";")[0]
            # Verify pre-compressed gzip on /api/sites with q-value negotiation.
            gz_body, gz_headers = request(port, "/api/sites", cookie=cookie, extra_headers={"Accept-Encoding": "br, gzip;q=0.9"})
            assert gz_headers.get("Content-Encoding") == "gzip"
            assert gz_headers.get("Vary") == "Accept-Encoding"
            sites = json.loads(gzip.decompress(gz_body))
            assert sites["groups"][0]["name"] == "Favorites"
            assert sites["groups"][3]["name"] == "Entertainment"
            assert sites["groups"][4]["name"] == "Self-Hosted"
            assert [e["name"] for e in sites["engines"]] == ["Google", "Bing", "Baidu"]
            # Reject invalid search engine URL on API.
            bad = json.loads(json.dumps(sites))
            bad["engines"].append({"name": "Bad", "url": "javascript:{q}", "icon": ""})
            request(port, "/api/sites", "PUT", bad, cookie, origin, expected=422)
            # Verify Fetch Metadata cross-site requests are blocked.
            request(port, "/api/sites", cookie=cookie, extra_headers={"Sec-Fetch-Site": "cross-site"}, expected=403)
            request(port, "/api/logout", "POST", {}, cookie, origin, 204)
            if browser is not None:
                ui_en(browser, origin, password)
    print("PASS STARIDX_LANG=en defaults, engine validation, gzip API, and Fetch Metadata guard")


def test_https_headers():
    port = free_port()
    addr = f"127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as data:
        env = dict(os.environ, STARIDX_LISTEN=addr, STARIDX_DATA=data, STARIDX_ORIGIN="https://nav.example.com", STARIDX_LANG="")
        with running(env, port):
            body, headers = request(port, "/healthz")
            assert body == b"ok"
            assert headers.get("Strict-Transport-Security") == "max-age=31536000"
    print("PASS HTTPS HSTS header")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", action="store_true")
    args = parser.parse_args()
    port = free_port()
    addr = f"127.0.0.1:{port}"
    origin = "http://" + addr
    password = secrets.token_urlsafe(28)

    with tempfile.TemporaryDirectory() as bad_data:
        bad_env = dict(os.environ, STARIDX_LISTEN=addr, STARIDX_DATA=bad_data, STARIDX_ORIGIN="", STARIDX_LANG="fr")
        bad = subprocess.run([EXE], env=bad_env, capture_output=True, text=True)
        assert bad.returncode != 0 and "STARIDX_LANG" in bad.stderr

    playwright = browser = None
    if args.browser:
        from playwright.sync_api import sync_playwright
        playwright = sync_playwright().start()
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))

    try:
        with tempfile.TemporaryDirectory() as data:
            env = dict(os.environ, STARIDX_LISTEN=addr, STARIDX_DATA=data, STARIDX_ORIGIN="", STARIDX_LANG="")
            with running(env, port):
                body, headers = request(port, "/api/session")
                assert body == b"demo"
                assert headers.get("X-Default-Lang") is None
                request(port, "/api/sites", expected=401)
                request(port, "/api/sites", "PUT", {}, origin=origin, expected=401)
                zh_defaults = json.loads(request(port, "/defaults.json")[0])
                assert [e["name"] for e in zh_defaults["engines"]] == ["谷歌", "必应", "百度"]
                en_defaults = json.loads(request(port, "/defaults.en.json")[0])
                assert en_defaults["groups"][0]["name"] == "Favorites"
                assert [e["name"] for e in en_defaults["engines"]] == ["Google", "Bing", "Baidu"]
                # Verify RFC Accept-Encoding q-values and weak/list If-None-Match on static assets.
                js_gz, js_headers = request(port, "/app.js", extra_headers={"Accept-Encoding": "gzip;q=0.8"})
                assert js_headers.get("Content-Encoding") == "gzip"
                assert len(gzip.decompress(js_gz)) > len(js_gz)
                etag = js_headers["ETag"]
                strong_etag = etag.removeprefix("W/")
                request(port, "/app.js", extra_headers={"If-None-Match": f'"old", {strong_etag}'}, expected=304)
                _, no_gz_headers = request(port, "/app.js", extra_headers={"Accept-Encoding": "gzip;q=0"})
                assert no_gz_headers.get("Content-Encoding") is None
            print("PASS demo isolation, static gzip negotiation, and ETag 304")
            subprocess.run([EXE, "set-password", "--stdin"], input=password.encode(), env=env, check=True)
            with running(env, port):
                assert request(port, "/api/session")[0] == b"locked"
                request(port, "/api/sites", expected=401)
                login = {"password": password}
                request(port, "/api/login", "POST", login, expected=403)
                _, headers = request(port, "/api/login", "POST", login, origin=origin, expected=204)
                session = headers["Set-Cookie"]
                assert "HttpOnly" in session and "SameSite=Strict" in session
                cookie = session.split(";")[0]
                sites = json.loads(request(port, "/api/sites", cookie=cookie)[0])
                sites["groups"][0]["name"] = "PrivateGroup"
                request(port, "/api/sites", "PUT", sites, cookie, "https://other.invalid", 403)
                body, _ = request(port, "/api/sites", "PUT", sites, cookie, origin)
                assert json.loads(body) == sites["revision"] + 1
                request(port, "/api/sites", "PUT", sites, cookie, origin, 409)
                assert b'PrivateGroup' not in request(port, "/defaults.json")[0]
                assert b'PrivateGroup' not in request(port, "/defaults.en.json")[0]
                request(port, "/api/logout", "POST", {}, cookie, origin, 204)
                assert request(port, "/api/session", cookie=cookie)[0] == b"locked"
            print("PASS auth, origin checks, write, stale-update rejection, logout")
            with running(env, port):
                _, headers = request(port, "/api/login", "POST", login, origin=origin, expected=204)
                cookie = headers["Set-Cookie"].split(";")[0]
                saved = json.loads(request(port, "/api/sites", cookie=cookie)[0])
                assert saved["groups"][0]["name"] == "PrivateGroup"
                assert saved["revision"] == 1
                print("PASS config retained across restart")
                if browser is not None:
                    ui_zh(browser, origin, password)

        test_en_server(password, browser)
        test_https_headers()
        if browser is not None:
            ui_demo_i18n(browser)
            print("PASS browser zh/en search engine CRUD, category bar maintenance, backup, reordering, i18n, logout")
    finally:
        if browser is not None:
            browser.close()
        if playwright is not None:
            playwright.stop()


if __name__ == "__main__":
    main()
