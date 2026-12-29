"""A small reader for LZ4 frames: a few files of the game are packed this way, and it saves a dependency."""

import struct

MAGIC = b"\x04\x22\x4d\x18"


def _length(data, at, start):
    """A length of 15 continues in the next bytes, until one of them is not 255."""
    if start == 15:
        while True:
            extra = data[at]
            at += 1
            start += extra
            if extra != 255:
                break
    return start, at


def _block(data, out):
    at, end = 0, len(data)
    while at < end:
        token = data[at]
        literals, at = _length(data, at + 1, token >> 4)
        out += data[at : at + literals]
        at += literals
        if at >= end:
            return
        distance = data[at] | data[at + 1] << 8
        size, at = _length(data, at + 2, token & 15)
        size += 4
        start = len(out) - distance
        while size > 0:  # a copy may overlap what it is writing
            piece = out[start : start + min(size, distance)]
            out += piece
            start += len(piece)
            size -= len(piece)


def decompress(data):
    if data[:4] != MAGIC:
        raise ValueError("This is not an LZ4 frame")
    flags = data[4]
    at = 7 + (8 if flags & 0x08 else 0) + (4 if flags & 0x01 else 0)
    checksums = 4 if flags & 0x10 else 0
    out = bytearray()
    while True:
        size = struct.unpack_from("<I", data, at)[0]
        at += 4
        if size == 0:
            return bytes(out)
        plain, size = size >> 31, size & 0x7FFFFFFF
        block = data[at : at + size]
        at += size + checksums
        if plain:
            out += block
        else:
            _block(block, out)
