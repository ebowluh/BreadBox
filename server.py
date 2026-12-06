import argparse
import getpass
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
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


def _set_root_dir(new_root: str):
    global ROOT_DIR, SAVES_DIR, DATA_DIR, CONFIG_PATH, LEGACY_CONFIG_PATH
    ROOT_DIR = new_root
    SAVES_DIR = os.path.join(ROOT_DIR, "saves")
    DATA_DIR = os.path.join(ROOT_DIR, "breadbox_data")
    CONFIG_PATH = os.path.join(DATA_DIR, "server_config.json")
    LEGACY_CONFIG_PATH = os.path.join(ROOT_DIR, "server_config.json")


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


def _extract_version_str(tag: str) -> str:
    clean = re.sub(r"^[vV]", "", (tag or "").strip())
    if re.match(r"^\d+(?:\.\d+)+", clean):
        return clean
    settings_js = os.path.join(ROOT_DIR, "src", "core", "settings.js")
    try:
        with open(settings_js, "r", encoding="utf-8") as f:
            m = re.search(r"APP_VERSION\s*=\s*['\"]([^'\"]+)['\"]", f.read())
        if m:
            return re.sub(r"^[vV]", "", m.group(1).strip())
    except Exception:
        pass
    return ""


def _compute_renamed_root(target_version: str):
    if not target_version:
        return None
    folder_name = os.path.basename(ROOT_DIR)
    match = re.match(
        r"^(breadbox[-_ ]+v?)(\d+(?:\.\d+)+(?:[-_.][A-Za-z0-9]+)*)$",
        folder_name,
        re.IGNORECASE,
    )
    if not match:
        return None
    new_folder_name = f"{match.group(1)}{target_version}"
    if new_folder_name == folder_name:
        return None
    new_root = os.path.join(os.path.dirname(ROOT_DIR), new_folder_name)
    if os.path.exists(new_root):
        return None
    return new_root


def _update_windows_shortcuts(old_root: str, new_root: str):
    if os.name != "nt":
        return
    ps_script = (
        "$ErrorActionPreference='SilentlyContinue'; "
        "$old=$env:BB_OLD_ROOT.TrimEnd('\\'); "
        "$new=$env:BB_NEW_ROOT.TrimEnd('\\'); "
        "$ws=New-Object -ComObject WScript.Shell; "
        "$desk=[Environment]::GetFolderPath('Desktop'); "
        "$cands=@((Join-Path $new 'BreadBox.lnk')); "
        "if($desk){$cands+=(Join-Path $desk 'BreadBox.lnk')}; "
        "foreach($lnk in $cands){ "
        "  if(Test-Path -LiteralPath $lnk){ "
        "    $sc=$ws.CreateShortcut($lnk); "
        "    if($sc.TargetPath -like \"$old*\" -or $sc.WorkingDirectory -like \"$old*\"){ "
        "      $sc.TargetPath=Join-Path $new '_server.bat'; "
        "      $sc.WorkingDirectory=$new; "
        "      $ico=Join-Path $new 'img\\logo.ico'; "
        "      if(Test-Path -LiteralPath $ico){$sc.IconLocation=\"$ico,0\"}; "
        "      $sc.Save(); "
        "    } "
        "  } "
        "}"
    )
    env = os.environ.copy()
    env["BB_OLD_ROOT"] = old_root
    env["BB_NEW_ROOT"] = new_root
    try:
        subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_script],
            cwd=os.path.dirname(new_root),
            env=env,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000),
            timeout=10,
        )
    except Exception:
        pass


def _try_rename_root_folder(tag: str):
    target_version = _extract_version_str(tag)
    new_root = _compute_renamed_root(target_version)
    if not new_root:
        return None, None

    old_root = ROOT_DIR
    parent_dir = os.path.dirname(old_root)
    try:
        os.chdir(parent_dir)
        os.rename(old_root, new_root)
        _set_root_dir(new_root)
        _update_windows_shortcuts(old_root, new_root)
        return new_root, None
    except PermissionError:
        try:
            os.chdir(old_root)
        except Exception:
            pass
        if os.name == "nt":
            return None, (old_root, new_root, ACTIVE_PORT)
        return None, None
    except Exception:
        try:
            os.chdir(old_root)
        except Exception:
            pass
        return None, None


def _schedule_windows_rename_and_restart(old_root: str, new_root: str, active_port: int):
    if os.name != "nt":
        return
    helper_path = os.path.join(
        tempfile.gettempdir(), f"breadbox_rename_helper_{os.getpid()}.py"
    )
    helper_code = f"""import ctypes
import os
import subprocess
import sys
import time
from ctypes import wintypes

OLD_ROOT = {json.dumps(old_root)}
NEW_ROOT = {json.dumps(new_root)}
OLD_PID = {os.getpid()}
PARENT_PID = {os.getppid()}
ACTIVE_PORT = {int(active_port)}
PY_EXE = {json.dumps(sys.executable)}

kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

def is_cmd_process(pid):
    if not pid or pid <= 4:
        return False
    h = kernel32.OpenProcess(0x1000, False, int(pid))
    if not h:
        return False
    try:
        buf = ctypes.create_unicode_buffer(1024)
        size = wintypes.DWORD(len(buf))
        if kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(size)):
            return os.path.basename(buf.value).lower() == "cmd.exe"
    finally:
        kernel32.CloseHandle(h)
    return False

def terminate_pid(pid):
    if not pid or pid <= 4:
        return
    h = kernel32.OpenProcess(0x0001 | 0x100000, False, int(pid))
    if not h:
        return
    try:
        kernel32.TerminateProcess(h, 0)
        kernel32.WaitForSingleObject(h, 2500)
    finally:
        kernel32.CloseHandle(h)

time.sleep(0.22)
terminate_pid(OLD_PID)

renamed = False
for _ in range(4):
    try:
        os.rename(OLD_ROOT, NEW_ROOT)
        renamed = True
        break
    except Exception:
        time.sleep(0.08)

if not renamed and is_cmd_process(PARENT_PID):
    terminate_pid(PARENT_PID)
    for _ in range(20):
        try:
            os.rename(OLD_ROOT, NEW_ROOT)
            renamed = True
            break
        except Exception:
            time.sleep(0.08)

target_dir = NEW_ROOT if os.path.isdir(NEW_ROOT) else OLD_ROOT

env = os.environ.copy()
env["BREADBOX_NO_OPEN"] = "1"
cmd_line = f'title BreadBox Studio Server && cd /d "{{target_dir}}" && "{{PY_EXE}}" server.py --port {{ACTIVE_PORT}} & pause'
try:
    subprocess.Popen(
        ["cmd.exe", "/d", "/c", cmd_line],
        cwd=target_dir,
        env=env,
        creationflags=0x00000010,
    )
except Exception:
    pass

if renamed:
    ps_script = (
        "$ErrorActionPreference='SilentlyContinue'; "
        "$old=$env:BB_OLD_ROOT.TrimEnd('\\\\'); "
        "$new=$env:BB_NEW_ROOT.TrimEnd('\\\\'); "
        "$ws=New-Object -ComObject WScript.Shell; "
        "$desk=[Environment]::GetFolderPath('Desktop'); "
        "$cands=@((Join-Path $new 'BreadBox.lnk')); "
        "if($desk){{$cands+=(Join-Path $desk 'BreadBox.lnk')}}; "
        "foreach($lnk in $cands){{ "
        "  if(Test-Path -LiteralPath $lnk){{ "
        "    $sc=$ws.CreateShortcut($lnk); "
        "    if($sc.TargetPath -like \\"$old*\\" -or $sc.WorkingDirectory -like \\"$old*\\"){{ "
        "      $sc.TargetPath=Join-Path $new '_server.bat'; "
        "      $sc.WorkingDirectory=$new; "
        "      $ico=Join-Path $new 'img\\\\logo.ico'; "
        "      if(Test-Path -LiteralPath $ico){{$sc.IconLocation=\\"$ico,0\\"}}; "
        "      $sc.Save(); "
        "    }} "
        "  }} "
        "}}"
    )
    sc_env = os.environ.copy()
    sc_env["BB_OLD_ROOT"] = OLD_ROOT
    sc_env["BB_NEW_ROOT"] = NEW_ROOT
    try:
        subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_script],
            cwd=os.path.dirname(NEW_ROOT),
            env=sc_env,
            creationflags=0x08000000,
            timeout=10,
        )
    except Exception:
        pass

try:
    os.remove(__file__)
except Exception:
    pass
"""
    with open(helper_path, "w", encoding="utf-8") as f:
        f.write(helper_code)

    flags = (
        getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
        | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200)
        | getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
    )
    subprocess.Popen(
        [sys.executable, helper_path],
        cwd=os.path.dirname(old_root),
        creationflags=flags,
        close_fds=True,
    )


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

        renamed_to, deferred = _try_rename_root_folder(tag)
        result = {
            "ok": True,
            "updated": True,
            "method": "git",
            "updatedTo": tag or after_head[:7],
            "beforeCommit": before_head[:7],
            "afterCommit": after_head[:7],
            "detail": f"Updated {before_head[:7]} -> {after_head[:7]}.",
        }
        if renamed_to:
            result["renamedFolder"] = os.path.basename(renamed_to)
        if deferred:
            result["_deferredRename"] = deferred
        return result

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

        renamed_to, deferred = _try_rename_root_folder(tag)
        result = {
            "ok": True,
            "updated": True,
            "method": "zip",
            "updatedTo": tag or "latest",
            "filesUpdated": copied,
        }
        if renamed_to:
            result["renamedFolder"] = os.path.basename(renamed_to)
        if deferred:
            result["_deferredRename"] = deferred
        return result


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
                deferred_rename = result.pop("_deferredRename", None)
                self._send_json(200, result)
                try:
                    self.wfile.flush()
                except Exception:
                    pass
                if deferred_rename:
                    _schedule_windows_rename_and_restart(*deferred_rename)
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

    if args.open and os.environ.get("BREADBOX_NO_OPEN") != "1":
        threading.Timer(0.35, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()