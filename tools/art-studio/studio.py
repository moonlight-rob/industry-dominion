# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///

# мастерская картинок: генерит арт карт и рубашки через gemini, показывает в браузере,
# даёт переделать. запуск: GEMINI_API_KEY=... uv run tools/art-studio/studio.py

import base64
import io
import json
import os
import queue
import re
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ASSETS_FILE = HERE / "assets.json"
STATE_FILE = HERE / "state.json"
# все варианты от gemini в оригинале - чтобы можно было вернуться к старому
RAW_DIR = HERE / "raw"
# готовые файлы для сайта
OUT_DIRS = {
    "card": ROOT / "frontend" / "public" / "cards",
    "back": ROOT / "frontend" / "public" / "backs",
}

# размеры под вёрстку: окно арта 16:10, карта 440x624
SIZES = {"card": (512, 320), "back": (440, 624)}
# какое соотношение просим у gemini (потом обрезаем по центру до SIZES)
ASPECTS = {"card": "16:9", "back": "2:3"}
# какой размер просим у flux 2 (кратно 16, те же пропорции, что SIZES).
# cloudflare берёт деньги за каждый кусок 512x512, поэтому не больше 2 кусков:
# на сайт всё равно идёт 512x320 и 440x624
CF_SIZES = {"card": (768, 480), "back": (512, 720)}

API_KEY = os.environ.get("GEMINI_API_KEY", "")
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image")
# cloudflare workers ai: бесплатно ~10000 "нейронов" в день, карта не нужна
# strip - на случай пробела или кавычек при копировании
CF_ACCOUNT = os.environ.get("CF_ACCOUNT_ID", "").strip().strip("\"'")
CF_TOKEN = os.environ.get("CF_API_TOKEN", "").strip().strip("\"'")
CF_MODEL = os.environ.get("CF_IMAGE_MODEL", "@cf/black-forest-labs/flux-2-klein-4b")
# кто рисует: если есть ключ cloudflare - он, иначе gemini
PROVIDER = os.environ.get("IMAGE_PROVIDER") or ("cloudflare" if CF_TOKEN else "gemini")
PORT = int(os.environ.get("STUDIO_PORT", "8765"))
WORKERS = 2

lock = threading.Lock()
jobs = queue.Queue()
# id -> "очередь" / "рисует" / текст ошибки
status = {}


# --- файлы ---

def load_json(path, default):
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return default


def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def find_asset(data, asset_id):
    for asset in data["assets"]:
        if asset["id"] == asset_id:
            return asset
    return None


def versions_of(asset_id):
    folder = RAW_DIR / asset_id
    if not folder.exists():
        return []
    return sorted(p.name for p in folder.glob("*.png"))


def out_path(asset):
    return OUT_DIRS[asset["kind"]] / f"{asset['id']}.webp"


# --- картинки ---

def fit(img, size):
    # обрезаем по центру до нужных пропорций и ужимаем
    want_w, want_h = size
    w, h = img.size
    if w / h > want_w / want_h:
        new_w = round(h * want_w / want_h)
        left = (w - new_w) // 2
        img = img.crop((left, 0, left + new_w, h))
    else:
        new_h = round(w * want_h / want_w)
        top = (h - new_h) // 2
        img = img.crop((0, top, w, top + new_h))
    return img.convert("RGB").resize(size, Image.LANCZOS)


def export(asset, version):
    # выбранный вариант -> webp в frontend/public
    img = Image.open(RAW_DIR / asset["id"] / version)
    target = out_path(asset)
    target.parent.mkdir(parents=True, exist_ok=True)
    fit(img, SIZES[asset["kind"]]).save(target, "WEBP", quality=85, method=6)


# --- gemini ---

def build_prompt(data, asset, wish):
    style = data["style"] if asset["kind"] == "card" else data["back_style"]
    text = f"{style}\nSubject: {asset['subject']}"
    if wish:
        text += f"\nExtra wishes: {wish}"
    return text


class QuotaError(Exception):
    def __init__(self, message, wait, hopeless, reason="квота 0, нужна оплата в ai studio"):
        super().__init__(message)
        self.wait = wait  # сколько секунд просят подождать
        self.hopeless = hopeless  # ждать бесполезно (квота 0 или дневной лимит)
        self.reason = reason  # что написать на плитке


def quota_error(text):
    # разбираем ответ 429: какой лимит кончился и сколько ждать
    try:
        error = json.loads(text)["error"]
    except (ValueError, KeyError):
        return QuotaError(text[:500], 60, False)
    message = error.get("message", "")
    wait = 60
    for detail in error.get("details", []):
        delay = detail.get("retryDelay")
        if delay:
            wait = int(float(delay.rstrip("s"))) + 2
    hopeless = "limit: 0" in message
    return QuotaError(message, wait, hopeless)


def ask_gemini(prompt, aspect, source_png=None):
    parts = [{"text": prompt}]
    if source_png:
        parts.append({"inline_data": {"mime_type": "image/png", "data": base64.b64encode(source_png).decode()}})
    body = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect}},
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": API_KEY},
    )
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            answer = json.loads(response.read())
    except urllib.error.HTTPError as error:
        text = error.read().decode()
        if error.code == 429:
            raise quota_error(text)
        raise RuntimeError(f"gemini {error.code}: {text[:500]}")

    for candidate in answer.get("candidates", []):
        for part in candidate.get("content", {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline:
                return base64.b64decode(inline["data"])
    reason = answer.get("promptFeedback") or answer.get("candidates", [{}])[0].get("finishReason")
    raise RuntimeError(f"gemini не вернул картинку: {reason}")


def multipart(fields, files):
    # собираем multipart/form-data руками, чтобы не тащить requests
    boundary = "----studio" + str(time.time_ns())
    body = b""
    for name, value in fields.items():
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
    for name, data in files.items():
        body += (
            f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"; filename="{name}.png"\r\n'
            "Content-Type: image/png\r\n\r\n"
        ).encode() + data + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    return body, f"multipart/form-data; boundary={boundary}"


def ask_cloudflare(prompt, kind, source_png=None):
    url = f"https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT}/ai/run/{CF_MODEL}"
    if "flux-2" in CF_MODEL:
        # flux 2 рисует сразу нужный размер и умеет править по исходной картинке
        width, height = CF_SIZES[kind]
        files = {"input_image_0": source_png} if source_png else {}
        data, content_type = multipart({"prompt": prompt, "width": width, "height": height}, files)
    else:
        # flux 1 schnell - только квадрат, пропорции потом обрежем в fit()
        data = json.dumps({"prompt": prompt[:2048], "steps": 8}).encode()
        content_type = "application/json"
    request = urllib.request.Request(
        url, data=data, headers={"Content-Type": content_type, "Authorization": f"Bearer {CF_TOKEN}"}
    )
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            raw = response.read()
            if response.headers.get_content_type().startswith("image/"):
                return raw
            answer = json.loads(raw)
    except urllib.error.HTTPError as error:
        text = error.read().decode()
        # 4006 = кончились бесплатные нейроны на сегодня, ждать до 03:00 мск
        if "daily free allocation" in text or '"code":4006' in text.replace(" ", ""):
            raise QuotaError(text[:500], 60, True, "дневной лимит cloudflare кончился, продолжим завтра")
        # остальные 429 - временные (много запросов сразу), ждём и повторяем
        if error.code == 429:
            raise QuotaError(text[:500], 20, False)
        raise RuntimeError(f"cloudflare {error.code}: {text[:500]}")
    image = (answer.get("result") or {}).get("image")
    if not image:
        raise RuntimeError(f"cloudflare не вернул картинку: {str(answer)[:300]}")
    return base64.b64decode(image)


def can_edit():
    return PROVIDER == "gemini" or "flux-2" in CF_MODEL


def draw(prompt, kind, source_png=None):
    if PROVIDER == "cloudflare":
        return ask_cloudflare(prompt, kind, source_png)
    return ask_gemini(prompt, ASPECTS[kind], source_png)


def ready():
    if PROVIDER == "cloudflare":
        return bool(CF_TOKEN and CF_ACCOUNT)
    return bool(API_KEY)


def save_version(asset, image_bytes, prompt):
    # новый вариант: оригинал в raw/, сразу делаем текущим и выгружаем в public
    folder = RAW_DIR / asset["id"]
    folder.mkdir(parents=True, exist_ok=True)
    version = time.strftime("%Y%m%d-%H%M%S") + ".png"
    # могут прислать jpeg - пересохраняем в png
    Image.open(io.BytesIO(image_bytes)).save(folder / version, "PNG")
    (folder / version).with_suffix(".txt").write_text(prompt, encoding="utf-8")
    with lock:
        state = load_json(STATE_FILE, {})
        state[asset["id"]] = version
        save_json(STATE_FILE, state)
        export(asset, version)
        status.pop(asset["id"], None)


def run_job(job):
    asset_id, wish, mode = job["id"], job.get("wish", ""), job.get("mode", "new")
    with lock:
        data = load_json(ASSETS_FILE, {})
        asset = find_asset(data, asset_id)
        state = load_json(STATE_FILE, {})
        status[asset_id] = "рисует"

    source = None
    if mode == "edit" and state.get(asset_id):
        # правка: отдаём текущую картинку и просим поменять только то, что сказали
        source = (RAW_DIR / asset_id / state[asset_id]).read_bytes()
        prompt = (
            f"Edit this image: {wish}. Keep everything else the same: style, colors, composition. "
            "No text, no letters, no frame."
        )
    else:
        prompt = build_prompt(data, asset, wish)

    save_version(asset, draw(prompt, asset["kind"], source), prompt)


def stop_queue(reason):
    # выкидываем всё, что ждёт в очереди, иначе каждая карта получит ту же ошибку
    while True:
        try:
            job = jobs.get_nowait()
        except queue.Empty:
            break
        with lock:
            status[job["id"]] = f"ошибка: {reason}"
        jobs.task_done()


def worker():
    while True:
        job = jobs.get()
        for attempt in range(4):
            try:
                run_job(job)
                break
            except QuotaError as error:
                print(f"[{job['id']}] лимит:\n{error}\n")
                if error.hopeless or attempt == 3:
                    reason = error.reason if error.hopeless else "лимит, попробуй позже"
                    with lock:
                        status[job["id"]] = f"ошибка: {reason}"
                    stop_queue(reason)
                    break
                # временный лимит (в минуту) - ждём и пробуем ещё раз
                with lock:
                    status[job["id"]] = f"лимит, жду {error.wait} с"
                time.sleep(error.wait)
            except Exception as error:
                print(f"[{job['id']}] ошибка: {error}")
                with lock:
                    status[job["id"]] = f"ошибка: {error}"
                break
        jobs.task_done()


def enqueue(asset_id, wish="", mode="new"):
    with lock:
        if status.get(asset_id, "") in ("очередь", "рисует") or status.get(asset_id, "").startswith("лимит"):
            return
        status[asset_id] = "очередь"
    jobs.put({"id": asset_id, "wish": wish, "mode": mode})


# --- http ---

def full_state():
    data = load_json(ASSETS_FILE, {})
    state = load_json(STATE_FILE, {})
    items = []
    for asset in data["assets"]:
        items.append({
            **asset,
            "versions": versions_of(asset["id"]),
            "current": state.get(asset["id"]),
            "status": status.get(asset["id"], ""),
            "file": str(out_path(asset).relative_to(ROOT)),
        })
    model = CF_MODEL if PROVIDER == "cloudflare" else MODEL
    return {"style": data["style"], "back_style": data["back_style"], "model": model,
            "provider": PROVIDER, "ready": ready(), "canEdit": can_edit(), "assets": items}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, body, content_type="application/json"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/":
            return self.send(200, (HERE / "index.html").read_bytes(), "text/html; charset=utf-8")
        if self.path == "/api/state":
            with lock:
                return self.send(200, full_state())
        # /raw/<id>/<файл>.png - варианты
        parts = self.path.split("?")[0].strip("/").split("/")
        if len(parts) == 3 and parts[0] == "raw":
            file = (RAW_DIR / parts[1] / parts[2]).resolve()
            if file.parent.parent == RAW_DIR and file.suffix == ".png" and file.exists():
                return self.send(200, file.read_bytes(), "image/png")
        self.send(404, {"error": "нет такого"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length) or b"{}")

        if self.path in ("/api/generate-missing", "/api/redo") and not ready():
            return self.send(400, {"error": "нет ключа, смотри README"})

        if self.path == "/api/upload":
            # своя картинка (например, нарисованная вручную в приложении gemini)
            asset = find_asset(load_json(ASSETS_FILE, {}), body.get("id", ""))
            if not asset:
                return self.send(400, {"error": "нет такой карты"})
            try:
                save_version(asset, base64.b64decode(body["data"]), "загружено вручную")
            except Exception as error:
                return self.send(400, {"error": f"не похоже на картинку: {error}"})
            return self.send(200, {"ok": True})

        if self.path == "/api/generate-missing":
            with lock:
                state = load_json(STATE_FILE, {})
                ids = [a["id"] for a in load_json(ASSETS_FILE, {})["assets"] if not state.get(a["id"])]
            for asset_id in ids:
                enqueue(asset_id)
            return self.send(200, {"queued": len(ids)})

        if self.path == "/api/redo":
            if body.get("mode") == "edit" and not can_edit():
                return self.send(400, {"error": "эта модель не умеет править, жми Заново"})
            if body.get("mode") == "edit" and not body.get("wish"):
                return self.send(400, {"error": "напиши, что поправить"})
            enqueue(body["id"], body.get("wish", ""), body.get("mode", "new"))
            return self.send(200, {"ok": True})

        if self.path == "/api/choose":
            with lock:
                asset = find_asset(load_json(ASSETS_FILE, {}), body["id"])
                if body["version"] not in versions_of(body["id"]):
                    return self.send(400, {"error": "нет такого варианта"})
                state = load_json(STATE_FILE, {})
                state[body["id"]] = body["version"]
                save_json(STATE_FILE, state)
                export(asset, body["version"])
            return self.send(200, {"ok": True})

        if self.path == "/api/save":
            # правка промпта карты или общего стиля
            with lock:
                data = load_json(ASSETS_FILE, {})
                if "id" in body:
                    find_asset(data, body["id"])["subject"] = body["subject"]
                for key in ("style", "back_style"):
                    if key in body:
                        data[key] = body[key]
                save_json(ASSETS_FILE, data)
            return self.send(200, {"ok": True})

        self.send(404, {"error": "нет такого"})


def check_cloudflare_account():
    # спрашиваем cloudflare, к каким аккаунтам есть доступ у токена,
    # и берём правильный id, если в CF_ACCOUNT_ID пусто или не то
    global CF_ACCOUNT
    request = urllib.request.Request(
        "https://api.cloudflare.com/client/v4/accounts",
        headers={"Authorization": f"Bearer {CF_TOKEN}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            accounts = json.loads(response.read()).get("result") or []
    except urllib.error.HTTPError as error:
        print(f"cloudflare не принял токен ({error.code}): {error.read().decode()[:300]}")
        return
    except OSError as error:
        print(f"не достучался до cloudflare: {error}")
        return
    ids = [account["id"] for account in accounts]
    if CF_ACCOUNT in ids:
        return
    if not ids:
        # токен по шаблону workers ai не может читать список аккаунтов - это нормально
        if not CF_ACCOUNT:
            print("нужен CF_ACCOUNT_ID: dash.cloudflare.com - Workers AI - Use REST API")
        elif not re.fullmatch(r"[0-9a-f]{32}", CF_ACCOUNT):
            print(f"CF_ACCOUNT_ID похож на опечатку: должно быть 32 символа 0-9a-f, а тут {len(CF_ACCOUNT)}")
        return
    if CF_ACCOUNT:
        print(f"CF_ACCOUNT_ID={CF_ACCOUNT[:5]}... не подходит к токену (это не Zone ID?)")
    for account in accounts:
        print(f"  аккаунт {account['name']}: {account['id']}")
    CF_ACCOUNT = ids[0]
    print(f"беру {CF_ACCOUNT}")


def main():
    if PROVIDER == "cloudflare" and CF_TOKEN:
        check_cloudflare_account()
    if not ready():
        print(f"нет ключа для {PROVIDER} - смотреть и загружать свои можно, генерировать нельзя")
    for _ in range(WORKERS):
        threading.Thread(target=worker, daemon=True).start()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"мастерская: http://127.0.0.1:{PORT}  ({PROVIDER})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nостановлено")


if __name__ == "__main__":
    main()
