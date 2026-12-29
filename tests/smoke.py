"""Run against disposable data. Use --browser for additional Chromium interactions."""

import argparse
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


def request(port, path, method="GET", data=None, cookie=None, origin=None, expected=200):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    headers = {}
    if cookie:
        headers["Cookie"] = cookie
    if data is not None:
        headers.update({"Content-Type": "application/json", "X-StarIdx": "1"})
        if origin:
            headers["Origin"] = origin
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


def ui(origin, password):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(viewport={"width": 1366, "height": 768})
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(origin)
        page.locator("#password").fill(password)
        page.locator("#login-form .primary").click()
        page.wait_for_selector("#dashboard")
        page.locator("#theme").click()
        assert page.locator("html").get_attribute("data-theme") == "light"
        page.locator("#engine").click()
        page.get_by_role("button", name="站内搜索").click()
        page.locator("#query").fill("智能家居")
        page.locator("#query").press("Enter")
        assert page.locator(".site").count() == 1
        assert page.locator(".site").get_attribute("href") == "https://my.home-assistant.io/"
        page.locator(".net-btn").click()
        page.locator("#net-menu").get_by_text("内网").click()
        assert page.locator(".site").get_attribute("href") == "http://homeassistant.local:8123/"
        page.locator("#clear").click()
        page.get_by_role("button", name="自建", exact=True).click()
        assert page.locator(".site").count() == 5
        page.locator("#settings").click()
        page.get_by_role("button", name="添加分类", exact=True).click()
        page.locator("dialog input").fill("星球")
        page.locator("dialog .primary").click()
        page.wait_for_selector("dialog", state="hidden")
        page.locator("#add").click()
        page.fill('[name="siteName"]', "测试链接")
        page.fill('[name="url"]', "https://example.org/")
        page.fill('[name="lan"]', "http://test.local:9123/")
        page.locator("dialog input[type=file]").set_input_files(ROOT / "web/astro.webp")
        page.wait_for_selector(".sample img")
        page.locator("dialog .primary").click()
        page.wait_for_selector("dialog", state="hidden")
        assert page.locator(".site").get_attribute("href") == "http://test.local:9123/"
        assert page.locator(".site img").get_attribute("src").startswith("data:image/png;base64,")
        page.reload()
        page.get_by_role("button", name="星球", exact=True).click()
        assert page.locator(".site").get_attribute("href") == "http://test.local:9123/"
        assert page.locator("html").get_attribute("data-theme") == "light"
        page.locator(".site").hover()
        page.locator(".edit").click()
        page.fill('[name="textIcon"]', "🌍")
        page.locator("dialog .primary").click()
        page.wait_for_selector("dialog", state="hidden")
        assert page.locator(".site .badge").inner_text() == "🌍"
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
        browser.close()
    print("PASS browser login, preferences, local search, LAN, group and link editing, icons, logout")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", action="store_true")
    args = parser.parse_args()
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    addr = f"127.0.0.1:{port}"
    origin = "http://" + addr
    password = secrets.token_urlsafe(28)
    with tempfile.TemporaryDirectory() as data:
        env = dict(os.environ, STARIDX_LISTEN=addr, STARIDX_DATA=data, STARIDX_ORIGIN="")
        with running(env, port):
            assert request(port, "/api/session")[0] == b"demo"
            request(port, "/api/sites", expected=401)
            request(port, "/api/sites", "PUT", {}, origin=origin, expected=401)
        print("PASS demo isolation")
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
            sites["groups"][0]["name"] = "Private"
            request(port, "/api/sites", "PUT", sites, cookie, "https://other.invalid", 403)
            body, _ = request(port, "/api/sites", "PUT", sites, cookie, origin)
            assert json.loads(body) == sites["revision"] + 1
            request(port, "/api/sites", "PUT", sites, cookie, origin, 409)
            assert b'Private' not in request(port, "/defaults.json")[0]
            request(port, "/api/logout", "POST", {}, cookie, origin, 204)
            assert request(port, "/api/session", cookie=cookie)[0] == b"locked"
        print("PASS auth, origin checks, write, stale-update rejection, logout")
        with running(env, port):
            _, headers = request(port, "/api/login", "POST", login, origin=origin, expected=204)
            cookie = headers["Set-Cookie"].split(";")[0]
            saved = json.loads(request(port, "/api/sites", cookie=cookie)[0])
            assert saved["groups"][0]["name"] == "Private"
            assert saved["revision"] == 1
            print("PASS config retained across restart")
            if args.browser:
                ui(origin, password)


if __name__ == "__main__":
    main()
