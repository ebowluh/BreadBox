import argparse
import getpass
import json
import mimetypes
import os
import re
import shutil
import subprocess
import tempfile
import threading
import urllib.error
import urllib.request
import webbrowser
import zipfile
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

DEFAULT_PORT = 8123
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
SAVES_DIR = os.path.join(ROOT_DIR, "saves")
DATA_DIR = os.path.join(ROOT_DIR, "breadbox_data")
CONFIG_PATH = os.path.join(DATA_DIR, "server_config.json")
LEGACY_CONFIG_PATH = os.path.join(ROOT_DIR, "server_config.json")
ALLOWED_APPDATA = {"settings", "preferences", "session", "server_config"}
SKIP_UPDATE_DIRS = {".git", "breadbox_data", "saves", "__pycache__"}
SKIP_UPDATE_FILES = {"server_config.json"}

os.makedirs(SAVES_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("application/json", ".json")


def atomic_write_json(path: str, payload):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp_path = f"{path}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    os.replace(tmp_path, path)


def read_configured_port() -> int:
    for candidate in (CONFIG_PATH, LEGACY_CONFIG_PATH):
        try:
            if os.path.isfile(candidate):
                with open(candidate, "r", encoding="utf-8") as f:
                    data = json.load(f)
                port = int(data.get("port", DEFAULT_PORT))
                if 1024 <= port <= 65535:
                    return port
        except Exception:
            pass
    return DEFAULT_PORT


def write_configured_port(port: int) -> int:
    clean_port = int(port)
    if not (1024 <= clean_port <= 65535):
        raise ValueError("Port must be an integer between 1024 and 65535.")
    atomic_write_json(CONFIG_PATH, {"port": clean_port})
    return clean_port


ACTIVE_PORT = read_configured_port()


def get_device_username() -> str:
    for fn in (
        lambda: getpass.getuser(),
        lambda: os.environ.get("USERNAME"),
        lambda: os.environ.get("USER"),
        lambda: os.getlogin(),
        lambda: os.path.basename(os.path.expanduser("~")),
    ):
        try:
            val = (fn() or "").strip()
            if val:
                return val
        except Exception:
            pass
    return "Builder"


def safe_filename(raw_name: str) -> str:
    base = os.path.basename(unquote(raw_name or "")).strip()
    if not base.lower().endswith(".json"):
        base += ".json"
    base = re.sub(r"[^a-zA-Z0-9._-]+", "-", base).strip("-")
    if not base or base == ".json":
        base = "project.json"
    return base


def resolve_appdata_key(path: str):
    raw = path[len("/api/appdata/"):].strip("/")
    if raw.lower().endswith(".json"):
        raw = raw[:-5]
    if raw not in ALLOWED_APPDATA:
        return None
    return raw


def _run_git(args):
    return subprocess.run(
        ["git", *args],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        timeout=60,
    )


def _parse_github_slug(remote_url: str) -> str:
    match = re.search(
        r"github\.com[:/]([^/]+/[^/.]+?)(?:\.git)?$",
        (remote_url or "").strip(),
        re.IGNORECASE,
    )
    return match.group(1).lower() if match else ""


def perform_update(repo: str, tag: str = ""):
    repo = str(repo or "").strip()
    tag = str(tag or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9._-]+/[A-Za-z0-9._-]+", repo):
        raise ValueError("Invalid GitHub repository slug (expected owner/repo).")
    if tag and not re.fullmatch(r"[A-Za-z0-9._-]+", tag):
        raise ValueError("Invalid version tag.")

    use_git = False
    if os.path.isdir(os.path.join(ROOT_DIR, ".git")) and shutil.which("git"):
        origin_res = _run_git(["remote", "get-url", "origin"])
        if origin_res.returncode == 0 and _parse_github_slug(origin_res.stdout) == repo.lower():
            use_git = True

    if use_git:
        diff_wt = _run_git(["diff", "--quiet"])
        diff_idx = _run_git(["diff", "--cached", "--quiet"])
        if diff_wt.returncode != 0 or diff_idx.returncode != 0:
            raise RuntimeError(
                "Local tracked files have uncommitted changes. Commit or stash them before pulling an update."
            )

        before_res = _run_git(["rev-parse", "HEAD"])
        if before_res.returncode != 0:
            raise RuntimeError(before_res.stderr.strip() or "Unable to resolve current git HEAD.")
        before_head = before_res.stdout.strip()

        fetch = _run_git(["fetch", "--tags", "origin"])
        if fetch.returncode != 0:
            raise RuntimeError(fetch.stderr.strip() or fetch.stdout.strip() or "git fetch failed.")

        if tag:
            tag_res = _run_git(["rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}"])
            if tag_res.returncode != 0:
                raise RuntimeError(f"Tag '{tag}' was not found on origin ({repo}).")
            target_commit = tag_res.stdout.strip()

            if target_commit == before_head:
                raise RuntimeError(
                    f"Local files are already at {tag} ({before_head[:7]}). No files were changed."
                )

            is_ahead = _run_git(["merge-base", "--is-ancestor", before_head, target_commit])
            if is_ahead.returncode == 0:
                sym_res = _run_git(["symbolic-ref", "-q", "HEAD"])
                if sym_res.returncode == 0:
                    ff = _run_git(["merge", "--ff-only", target_commit])
                else:
                    ff = _run_git(["checkout", "--detach", target_commit])
                if ff.returncode != 0:
                    raise RuntimeError(
                        ff.stderr.strip() or ff.stdout.strip() or f"Failed to update to {tag}."
                    )
            else:
                is_behind = _run_git(["merge-base", "--is-ancestor", target_commit, before_head])
                if is_behind.returncode == 0:
                    raise RuntimeError(
                        f"Local build ({before_head[:7]}) is already newer than {tag}. No update applied."
                    )
                raise RuntimeError(
                    f"Tag '{tag}' is not on the current branch history ({before_head[:7]}); cannot fast-forward safely."
                )
        else:
            pull = _run_git(["pull", "--ff-only"])
            if pull.returncode != 0:
                pull = _run_git(["pull", "--ff-only", "origin", "main"])
            if pull.returncode != 0:
                raise RuntimeError(pull.stderr.strip() or pull.stdout.strip() or "git pull failed.")

        after_res = _run_git(["rev-parse", "HEAD"])
        after_head = after_res.stdout.strip() if after_res.returncode == 0 else before_head
        if after_head == before_head:
            raise RuntimeError("Repository is already up to date. No files were changed.")

        return {
            "ok": True,
            "updated": True,
            "method": "git",
            "updatedTo": tag or after_head[:7],
            "beforeCommit": before_head[:7],
            "afterCommit": after_head[:7],
            "detail": f"Updated {before_head[:7]} -> {after_head[:7]}.",
        }

    zip_url = (
        f"https://api.github.com/repos/{repo}/zipball/{tag}"
        if tag
        else f"https://api.github.com/repos/{repo}/zipball"
    )
    req = urllib.request.Request(
        zip_url,
        headers={
            "User-Agent": "BreadBox-Updater",
            "Accept": "application/vnd.github+json",
        },
    )

    with tempfile.TemporaryDirectory() as tmpdir:
        zip_path = os.path.join(tmpdir, "update.zip")
        extract_dir = os.path.join(tmpdir, "extracted")
        os.makedirs(extract_dir, exist_ok=True)

        try:
            with urllib.request.urlopen(req, timeout=60) as resp, open(zip_path, "wb") as out:
                shutil.copyfileobj(resp, out)
        except urllib.error.HTTPError as exc:
            raise RuntimeError(f"GitHub download failed (HTTP {exc.code}).") from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Network error downloading update: {exc.reason}") from exc

        with zipfile.ZipFile(zip_path, "r") as zf:
            for member in zf.infolist():
                target_path = os.path.abspath(os.path.join(extract_dir, member.filename))
                if os.path.commonpath([extract_dir, target_path]) != extract_dir:
                    raise RuntimeError("Unsafe archive path detected.")
            zf.extractall(extract_dir)

        entries = [
            os.path.join(extract_dir, name)
            for name in os.listdir(extract_dir)
            if os.path.isdir(os.path.join(extract_dir, name))
        ]
        src_root = entries[0] if len(entries) == 1 else extract_dir

        copied = 0
        for cur_root, dirnames, filenames in os.walk(src_root):
            dirnames[:] = [d for d in dirnames if d not in SKIP_UPDATE_DIRS]
            rel_dir = os.path.relpath(cur_root, src_root)
            dest_dir = ROOT_DIR if rel_dir == "." else os.path.join(ROOT_DIR, rel_dir)
            os.makedirs(dest_dir, exist_ok=True)

            for fname in filenames:
                if rel_dir == "." and fname in SKIP_UPDATE_FILES:
                    continue
                shutil.copy2(os.path.join(cur_root, fname), os.path.join(dest_dir, fname))
                copied += 1

        if copied == 0:
            raise RuntimeError("Update archive contained no files.")

        return {
            "ok": True,
            "updated": True,
            "method": "zip",
            "updatedTo": tag or "latest",
            "filesUpdated": copied,
        }


class CyberdeckHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def _send_json(self, status: int, payload):
        body = json.dumps(payload, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _handle_appdata_write(self, key: str):
        fpath = os.path.join(DATA_DIR, f"{key}.json")
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
            atomic_write_json(fpath, parsed)
            self._send_json(200, {"ok": True, "key": key, "path": fpath})
        except Exception as exc:
            self._send_json(400, {"error": str(exc)})

    def do_GET(self):
        path = self.path.split("?", 1)[0]

        if path == "/api/system-user":
            self._send_json(200, {"username": get_device_username()})
            return

        if path == "/api/server-config":
            configured = read_configured_port()
            self._send_json(
                200,
                {
                    "activePort": ACTIVE_PORT,
                    "configuredPort": configured,
                    "restartRequired": configured != ACTIVE_PORT,
                    "configFile": CONFIG_PATH,
                    "dataDir": DATA_DIR,
                },
            )
            return

        if path.startswith("/api/appdata/"):
            key = resolve_appdata_key(path)
            if not key:
                self._send_json(404, {"error": "Unknown appdata key"})
                return
            fpath = os.path.join(DATA_DIR, f"{key}.json")
            if not os.path.isfile(fpath):
                self._send_json(200, {"exists": False, "data": None, "dataDir": DATA_DIR})
                return
            try:
                with open(fpath, "r", encoding="utf-8") as f:
                    data = json.load(f)
                self._send_json(200, {"exists": True, "data": data, "dataDir": DATA_DIR})
            except Exception as exc:
                self._send_json(500, {"error": str(exc)})
            return

        if path == "/api/saves":
            os.makedirs(SAVES_DIR, exist_ok=True)
            items = []
            for fname in sorted(os.listdir(SAVES_DIR)):
                if not fname.lower().endswith(".json"):
                    continue
                fpath = os.path.join(SAVES_DIR, fname)
                if not os.path.isfile(fpath):
                    continue
                stat = os.stat(fpath)
                updated_iso = datetime.fromtimestamp(
                    stat.st_mtime, tz=timezone.utc
                ).isoformat()
                meta = {
                    "filename": fname,
                    "name": os.path.splitext(fname)[0],
                    "caseType": "evergreen58",
                    "partsCount": 0,
                    "cablesCount": 0,
                    "updatedAt": updated_iso,
                    "isAutosave": fname == "_autosave.json",
                }
                try:
                    with open(fpath, "r", encoding="utf-8") as f:
                        data = json.load(f)
                    if isinstance(data, dict):
                        meta["name"] = (
                            data.get("projectName")
                            or ("Auto-Save Recovery" if meta["isAutosave"] else meta["name"])
                        )
                        cfg = data.get("caseConfig") or {}
                        meta["caseType"] = cfg.get("caseType", "evergreen58")
                        meta["partsCount"] = len(data.get("parts") or [])
                        meta["cablesCount"] = len(data.get("cables") or [])
                        if data.get("updatedAt"):
                            meta["updatedAt"] = data["updatedAt"]
                except Exception:
                    pass
                items.append(meta)

            items.sort(key=lambda x: x.get("updatedAt", ""), reverse=True)
            self._send_json(200, {"savesDir": SAVES_DIR, "dataDir": DATA_DIR, "saves": items})
            return

        if path.startswith("/api/saves/"):
            fname = safe_filename(path[len("/api/saves/"):])
            fpath = os.path.join(SAVES_DIR, fname)
            if not os.path.isfile(fpath):
                self._send_json(404, {"error": "Save file not found"})
                return
            try:
                with open(fpath, "rb") as f:
                    raw = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
            except Exception as exc:
                self._send_json(500, {"error": str(exc)})
            return

        super().do_GET()

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/update":
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                parsed = json.loads(raw.decode("utf-8"))
                result = perform_update(parsed.get("repo", ""), parsed.get("tag", ""))
                self._send_json(200, result)
            except ValueError as exc:
                self._send_json(400, {"error": str(exc)})
            except RuntimeError as exc:
                self._send_json(409, {"error": str(exc)})
            except Exception as exc:
                self._send_json(500, {"error": str(exc)})
            return

        if path.startswith("/api/appdata/"):
            key = resolve_appdata_key(path)
            if not key:
                self._send_json(404, {"error": "Unknown appdata key"})
                return
            self._handle_appdata_write(key)
            return
        self._send_json(404, {"error": "Unknown endpoint"})

    def do_PUT(self):
        path = self.path.split("?", 1)[0]

        if path == "/api/server-config":
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            try:
                parsed = json.loads(raw.decode("utf-8"))
                configured = write_configured_port(parsed.get("port"))
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "activePort": ACTIVE_PORT,
                        "configuredPort": configured,
                        "restartRequired": configured != ACTIVE_PORT,
                        "dataDir": DATA_DIR,
                    },
                )
            except Exception as exc:
                self._send_json(400, {"error": str(exc)})
            return

        if path.startswith("/api/appdata/"):
            key = resolve_appdata_key(path)
            if not key:
                self._send_json(404, {"error": "Unknown appdata key"})
                return
            self._handle_appdata_write(key)
            return

        if not path.startswith("/api/saves/"):
            self._send_json(404, {"error": "Unknown endpoint"})
            return

        fname = safe_filename(path[len("/api/saves/"):])
        fpath = os.path.join(SAVES_DIR, fname)
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
            atomic_write_json(fpath, parsed)
            self._send_json(200, {"ok": True, "filename": fname})
        except Exception as exc:
            self._send_json(400, {"error": str(exc)})

    def do_DELETE(self):
        path = self.path.split("?", 1)[0]

        if path.startswith("/api/appdata/"):
            key = resolve_appdata_key(path)
            if not key:
                self._send_json(404, {"error": "Unknown appdata key"})
                return
            fpath = os.path.join(DATA_DIR, f"{key}.json")
            if os.path.isfile(fpath):
                os.remove(fpath)
            self._send_json(200, {"ok": True, "key": key})
            return

        if not path.startswith("/api/saves/"):
            self._send_json(404, {"error": "Unknown endpoint"})
            return

        fname = safe_filename(path[len("/api/saves/"):])
        fpath = os.path.join(SAVES_DIR, fname)
        if os.path.isfile(fpath):
            os.remove(fpath)
            self._send_json(200, {"ok": True, "filename": fname})
        else:
            self._send_json(404, {"error": "Save file not found"})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="BreadBox Studio Local Server")
    parser.add_argument("--open", action="store_true", help="Open browser to the active server URL")
    parser.add_argument("--port", type=int, default=None, help="Override configured port for this session")
    args = parser.parse_args()

    if args.port is not None and 1024 <= args.port <= 65535:
        ACTIVE_PORT = args.port

    url = f"http://localhost:{ACTIVE_PORT}"
    print(f"BreadBox Studio running at {url}")
    print(f"Local device data folder: {DATA_DIR}")
    print(f"Project saves folder: {SAVES_DIR}")
    server = ThreadingHTTPServer(("127.0.0.1", ACTIVE_PORT), CyberdeckHandler)

    if args.open:
        threading.Timer(0.35, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()