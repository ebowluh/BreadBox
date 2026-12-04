import argparse
import getpass
import json
import mimetypes
import os
import re
import threading
import webbrowser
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