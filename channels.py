"""Private room assets and low-latency camera relay independent of audio/ink."""

import asyncio
import json
import os
import re
import shutil
import time
from pathlib import Path
from fastapi import Request, Response, HTTPException
from fastapi.responses import FileResponse

FILES = Path(os.getenv("DATA_DIR") or Path(__file__).parent / "data") / "rooms"
KINDS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "model/gltf-binary": ".glb",
    "application/pdf": ".pdf",
}
MAGIC = {
    "image/jpeg": b"\xff\xd8",
    "image/png": b"\x89PNG\r\n\x1a\n",
    "model/gltf-binary": b"glTF",
    "application/pdf": b"%PDF",
}
MIMES = {v: k for k, v in KINDS.items()}


def file_path(rid, aid, mime):
    return FILES / rid / (aid + KINDS[mime])


def stored_files(rid):
    folder = FILES / rid
    if not folder.is_dir():
        return {}
    return {
        f.stem: (f.stat().st_size, MIMES[f.suffix])
        for f in folder.iterdir()
        if f.suffix in MIMES
    }


def drop_files(rid):
    shutil.rmtree(FILES / rid, ignore_errors=True)


def purge_files():
    """Leftovers of lessons that a stopped server never got to end."""
    if FILES.is_dir():
        for folder in FILES.iterdir():
            if time.time() - folder.stat().st_mtime > 86400:
                drop_files(folder.name)


def store_file(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(".part")
    part.write_bytes(data)
    os.replace(part, path)


def check_origin(ws):
    origin = ws.headers.get("origin")
    return not origin or origin in (
        "http://" + ws.headers["host"],
        "https://" + ws.headers["host"],
    )


def register(app, find):
    @app.put("/asset/{rid}/{aid}")
    async def upload(rid: str, aid: str, request: Request):
        room = await find(rid)
        if not room or not room.owns(request.headers.get("x-teacher", "")):
            raise HTTPException(403)
        mime = request.headers.get("content-type", "")
        if not re.fullmatch("[a-f0-9]{32}", aid) or mime not in KINDS:
            raise HTTPException(400)
        data = bytearray()
        async for block in request.stream():
            if len(data) + len(block) > 30 * 1024**2:
                raise HTTPException(413)
            data.extend(block)
        if not data.startswith(MAGIC[mime]):
            raise HTTPException(400)
        if (
            aid not in room.assets
            and sum(v[0] for v in room.assets.values()) + len(data) > 256 * 1024**2
        ):
            raise HTTPException(413)
        await asyncio.to_thread(store_file, file_path(rid, aid, mime), data)
        if room.ended:
            await asyncio.to_thread(drop_files, rid)
            raise HTTPException(404)
        room.assets[aid] = (len(data), mime)
        room.cast(json.dumps({"t": "asset", "aid": aid}), keep=False)
        return {"ok": True}

    @app.get("/asset/{rid}/{aid}")
    async def asset(rid: str, aid: str):
        room = await find(rid)
        if (
            room
            and room.board
            and room.board.get("aid") == aid
            and aid not in room.assets
        ):
            return Response(status_code=202, headers={"Cache-Control": "no-store"})
        if not room or aid not in room.assets:
            raise HTTPException(404)
        mime = room.assets[aid][1]
        return FileResponse(
            file_path(rid, aid, mime),
            media_type=mime,
            headers={
                "Cache-Control": "private,max-age=3600,immutable",
                "X-Content-Type-Options": "nosniff",
            },
        )
