#!/usr/bin/env python3
import argparse
import asyncio
from collections import OrderedDict
import hashlib

from aiohttp import web
import edge_tts

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8787
MAX_TEXT_CHARS = 2500
MAX_CACHE_ENTRIES = 250

ALLOWED_VOICES = {
    "en-US-AndrewMultilingualNeural",
    "en-US-BrianMultilingualNeural",
    "en-US-AvaMultilingualNeural",
    "en-US-EmmaMultilingualNeural",
    "en-GB-RyanNeural",
    "en-GB-SoniaNeural",
    "ar-EG-ShakirNeural",
    "ar-EG-SalmaNeural",
    "ar-SA-HamedNeural",
    "ar-SA-ZariyahNeural",
    "ar-AE-HamdanNeural",
    "ar-AE-FatimaNeural",
    "ar-JO-TaimNeural",
    "ar-JO-SanaNeural",
}


class AudioCache:
    def __init__(self, max_entries: int = MAX_CACHE_ENTRIES) -> None:
        self._store: OrderedDict[str, bytes] = OrderedDict()
        self._max_entries = max_entries

    def get(self, key: str) -> bytes | None:
        value = self._store.get(key)
        if value is not None:
            self._store.move_to_end(key)
        return value

    def set(self, key: str, value: bytes) -> None:
        self._store[key] = value
        self._store.move_to_end(key)
        while len(self._store) > self._max_entries:
            self._store.popitem(last=False)


cache = AudioCache()


@web.middleware
async def cors_middleware(request: web.Request, handler):
    if request.method == "OPTIONS":
        response = web.Response(status=204)
    else:
        response = await handler(request)

    origin = request.headers.get("Origin", "")
    if origin.startswith(("chrome-extension://", "moz-extension://", "http://127.0.0.1", "http://localhost")):
        response.headers["Access-Control-Allow-Origin"] = origin
    else:
        response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


async def handle_health(_request: web.Request) -> web.Response:
    return web.json_response({
        "status": "ok",
        "engine": "edge-tts",
        "languages": ["en", "ar"],
    })


async def synthesize_mp3(text: str, voice: str) -> bytes:
    key = hashlib.sha256(f"{voice}|{text}".encode("utf-8")).hexdigest()
    cached = cache.get(key)
    if cached is not None:
        return cached

    last_exc: Exception | None = None
    for attempt in range(3):
        try:
            chunks: list[bytes] = []
            communicator = edge_tts.Communicate(text, voice)
            async for chunk in communicator.stream():
                if chunk.get("type") == "audio":
                    chunks.append(chunk["data"])
            audio = b"".join(chunks)
            if audio:
                cache.set(key, audio)
                return audio
            last_exc = RuntimeError("No audio data returned by TTS engine")
        except Exception as exc:
            last_exc = exc
        if attempt < 2:
            await asyncio.sleep(0.4 * (attempt + 1))

    raise RuntimeError(str(last_exc or "TTS synthesis failed"))


async def handle_speak(request: web.Request) -> web.Response:
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"error": "Invalid JSON body"}, status=400)

    text = str(payload.get("text") or "").strip()
    voice = str(payload.get("voice") or "en-US-AndrewMultilingualNeural").strip()

    if not text:
        return web.json_response({"error": "Text is required"}, status=400)
    if len(text) > MAX_TEXT_CHARS:
        return web.json_response({"error": f"Text exceeds {MAX_TEXT_CHARS} characters"}, status=400)
    if voice not in ALLOWED_VOICES:
        return web.json_response({"error": f"Unsupported voice: {voice}"}, status=400)

    try:
        audio = await synthesize_mp3(text, voice)
    except Exception as exc:
        return web.json_response({"error": str(exc)}, status=502)

    return web.Response(
        body=audio,
        content_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )


def create_app() -> web.Application:
    app = web.Application(middlewares=[cors_middleware])
    app.router.add_get("/health", handle_health)
    app.router.add_post("/speak", handle_speak)
    return app


def main() -> None:
    parser = argparse.ArgumentParser(description="Local neural TTS server for SelectSpeak.")
    parser.add_argument("--host", default=DEFAULT_HOST)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    args = parser.parse_args()
    web.run_app(create_app(), host=args.host, port=args.port)


if __name__ == "__main__":
    main()
