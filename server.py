import json
import mimetypes
import os
import re
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

PORT = 8123
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
SAVES_DIR = os.path.join(ROOT_DIR, "saves")
os.makedirs(SAVES_DIR, exist_ok=True)

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("application/json", ".json")


def safe_filename(raw_name: str) -> str:
    base = os.path.basename(unquote(raw_name or "")).strip()
    if not base.lower().endswith(".json"):
        base += ".json"
    base = re.sub(r"[^a-zA-Z0-9._-]+", "-", base).strip("-")
    if not base or base == ".json":
        base = "project.json"
    return base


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

    def do_GET(self):
        path = self.path.split("?", 1)[0]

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
            self._send_json(200, {"savesDir": SAVES_DIR, "saves": items})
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

    def do_PUT(self):
        path = self.path.split("?", 1)[0]
        if not path.startswith("/api/saves/"):
            self._send_json(404, {"error": "Unknown endpoint"})
            return

        fname = safe_filename(path[len("/api/saves/"):])
        fpath = os.path.join(SAVES_DIR, fname)
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
            os.makedirs(SAVES_DIR, exist_ok=True)
            with open(fpath, "w", encoding="utf-8") as f:
                json.dump(parsed, f, indent=2)
            self._send_json(200, {"ok": True, "filename": fname})
        except Exception as exc:
            self._send_json(400, {"error": str(exc)})

    def do_DELETE(self):
        path = self.path.split("?", 1)[0]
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
    print(f"DeckForge Studio running at http://localhost:{PORT}")
    print(f"Project saves folder: {SAVES_DIR}")
    server = ThreadingHTTPServer(("127.0.0.1", PORT), CyberdeckHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()