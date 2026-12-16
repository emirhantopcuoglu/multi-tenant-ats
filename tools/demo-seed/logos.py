"""Made-up logo marks for the demo companies, drawn as PNG with the standard library only.

Each mark is a function from a point (x and y from 0 to 1) to a colour, or None where it's transparent.
"""
import math
import struct
import zlib

SIZE = 160
# Samples per pixel along each axis; averaging them smooths the edges.
SUPERSAMPLING = 3


def rgb(hex_colour):
    return tuple(int(hex_colour[i:i + 2], 16) for i in (1, 3, 5))


WHITE = rgb("#FFFFFF")
TEAL = rgb("#1F6F78")
NAVY = rgb("#23395B")
TERRACOTTA = rgb("#D1603D")
MUSTARD = rgb("#D99A1E")
OCHRE = rgb("#B97D14")
DEEP_BLUE = rgb("#14365D")
AMBER = rgb("#F4B41A")
SEA = rgb("#0E5A8A")
SKY = rgb("#47A8E0")


def near_segment(x, y, ax, ay, bx, by, width):
    dx, dy = bx - ax, by - ay
    along = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - ax - along * dx, y - ay - along * dy) <= width / 2


def in_rounded_square(x, y, margin, radius):
    cx = min(max(x, margin + radius), 1 - margin - radius)
    cy = min(max(y, margin + radius), 1 - margin - radius)
    return math.hypot(x - cx, y - cy) <= radius


def pergel(x, y):
    # A drawing compass on a tile.
    if not in_rounded_square(x, y, 0.04, 0.2):
        return None
    legs = near_segment(x, y, 0.5, 0.24, 0.3, 0.78, 0.09) or near_segment(x, y, 0.5, 0.24, 0.7, 0.78, 0.09)
    return WHITE if legs or math.hypot(x - 0.5, y - 0.24) < 0.08 else TEAL


def lodos(x, y):
    # Three gusts and the sun, for a company named after a wind.
    for gust_y, start, end in ((0.36, 0.14, 0.66), (0.52, 0.22, 0.86), (0.68, 0.14, 0.58)):
        if near_segment(x, y, start, gust_y, end, gust_y, 0.085):
            return NAVY
    return TERRACOTTA if math.hypot(x - 0.8, y - 0.3) < 0.09 else None


def kervan(x, y):
    # The sun over ploughed fields.
    if math.hypot(x - 0.5, y - 0.5) > 0.4 or 0.6 < y < 0.66 or 0.74 < y < 0.8:
        return None
    return MUSTARD if y < 0.6 else OCHRE


def atlas(x, y):
    # A diamond around a bright core.
    if abs(x - 0.5) + abs(y - 0.5) > 0.44:
        return None
    return AMBER if math.hypot(x - 0.5, y - 0.5) < 0.15 else DEEP_BLUE


def mavi_liman(x, y):
    # Sky and sea split by a wave.
    if math.hypot(x - 0.5, y - 0.5) > 0.44:
        return None
    wave = 0.06 * math.sin(x * 3 * math.pi)
    if y < 0.45 + wave:
        return SKY
    return None if y < 0.53 + wave else SEA


MARKS = {"pergel": pergel, "lodos": lodos, "kervan": kervan, "atlas": atlas, "mavi-liman": mavi_liman}


def draw(name):
    return png(render(MARKS[name]))


def render(mark):
    pixels = bytearray()
    samples = [(i + 0.5) / SUPERSAMPLING for i in range(SUPERSAMPLING)]
    for row in range(SIZE):
        for column in range(SIZE):
            hits = [mark((column + sx) / SIZE, (row + sy) / SIZE) for sy in samples for sx in samples]
            colours = [c for c in hits if c is not None]
            if not colours:
                pixels += b"\x00\x00\x00\x00"
                continue
            channels = [sum(c[i] for c in colours) // len(colours) for i in range(3)]
            pixels += bytes(channels + [255 * len(colours) // len(hits)])
    return bytes(pixels)


# 8-bit RGBA, each row prefixed with filter type 0 (none).
def png(pixels):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    stride = SIZE * 4
    raw = b"".join(b"\x00" + pixels[row * stride:(row + 1) * stride] for row in range(SIZE))
    header = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))
