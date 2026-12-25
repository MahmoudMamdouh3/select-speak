#!/usr/bin/env python3
import math
import struct
import zlib
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "extension" / "icons"


def write_png(path: Path, width: int, height: int, rgba: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    rows = bytearray()
    stride = width * 4
    for y in range(height):
        rows.append(0)
        rows.extend(rgba[y * stride:(y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def rounded_rect_sdf(x: float, y: float, half: float, radius: float) -> float:
    qx = abs(x) - (half - radius)
    qy = abs(y) - (half - radius)
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - radius


def in_speaker_glyph(nx: float, ny: float) -> bool:
    if -0.52 <= nx <= -0.24 and -0.18 <= ny <= 0.18:
        return True
    if -0.24 <= nx <= 0.06:
        half_h = 0.18 + ((nx + 0.24) / 0.30) * 0.24
        if abs(ny) <= half_h:
            return True
    dist = math.hypot(nx - 0.02, ny)
    angle = abs(math.atan2(ny, nx - 0.02))
    if angle <= 0.85:
        if 0.22 <= dist <= 0.31:
            return True
        if 0.41 <= dist <= 0.50:
            return True
    return False


def render_icon(size: int) -> bytes:
    samples = 4
    out = bytearray(size * size * 4)
    for py in range(size):
        for px in range(size):
            r_sum = g_sum = b_sum = a_sum = 0.0
            for sy in range(samples):
                for sx in range(samples):
                    u = ((px + (sx + 0.5) / samples) / size) * 2.0 - 1.0
                    v = ((py + (sy + 0.5) / samples) / size) * 2.0 - 1.0
                    if rounded_rect_sdf(u, v, 0.94, 0.42) <= 0.0:
                        if in_speaker_glyph(u, v):
                            r, g, b, a = 251.0, 247.0, 239.0, 255.0
                        else:
                            t = (u + v + 2.0) / 4.0
                            r = 16.0 + t * 18.0
                            g = 75.0 + t * 48.0
                            b = 64.0 + t * 38.0
                            a = 255.0
                    else:
                        r = g = b = a = 0.0
                    r_sum += r
                    g_sum += g
                    b_sum += b
                    a_sum += a
            n = samples * samples
            idx = (py * size + px) * 4
            out[idx] = round(r_sum / n)
            out[idx + 1] = round(g_sum / n)
            out[idx + 2] = round(b_sum / n)
            out[idx + 3] = round(a_sum / n)
    return bytes(out)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for size in (16, 48, 128):
        out_path = OUT_DIR / f"icon{size}.png"
        write_png(out_path, size, size, render_icon(size))
        print(f"Wrote {out_path.name}")


if __name__ == "__main__":
    main()
