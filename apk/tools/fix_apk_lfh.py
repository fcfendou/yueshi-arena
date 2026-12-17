#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""修复 aapt2 在 Windows 上写出的 ZIP Local File Header 反斜杠。

aapt2 打包未压缩资源（swf/mp3/png 等）时，个别版本会把 Local File Header
里的文件名写成 `assets\\audio\\x.mp3`，而 Central Directory 里是 `/`。
跳过 zipalign 后 apksigner 会报 "Malformed ZIP entry / Name mismatch"。
这里只把 LFH 名称里的 `\\` 原地替换成 `/`，不重写数据、不改变大小。

用法：python tools/fix_apk_lfh.py path/to/base.apk
"""
from __future__ import annotations

import struct
import sys


def main(path: str) -> int:
    data = bytearray(open(path, "r+b").read())
    size = len(data)
    eocd = data.rfind(b"PK\x05\x06", max(0, size - 65557))
    if eocd < 0:
        print("EOCD not found", file=sys.stderr)
        return 1
    count = struct.unpack_from("<H", data, eocd + 10)[0]
    cd_off = struct.unpack_from("<I", data, eocd + 16)[0]

    fixed = 0
    mismatch = 0
    p = cd_off
    for _ in range(count):
        if data[p:p + 4] != b"PK\x01\x02":
            print(f"bad central header at {p}", file=sys.stderr)
            return 1
        nlen = struct.unpack_from("<H", data, p + 28)[0]
        elen = struct.unpack_from("<H", data, p + 30)[0]
        clen = struct.unpack_from("<H", data, p + 32)[0]
        lfh = struct.unpack_from("<I", data, p + 42)[0]
        cname = bytes(data[p + 46:p + 46 + nlen])

        if data[lfh:lfh + 4] != b"PK\x03\x04":
            print(f"bad local header at {lfh}", file=sys.stderr)
            return 1
        lnlen = struct.unpack_from("<H", data, lfh + 26)[0]
        name_off = lfh + 30
        lname = bytes(data[name_off:name_off + lnlen])
        if lname != cname:
            patched = lname.replace(b"\\", b"/")
            if patched == cname:
                data[name_off:name_off + lnlen] = patched
                fixed += 1
            else:
                mismatch += 1
        p += 46 + nlen + elen + clen

    open(path, "r+b").write(data)
    print(f"local-header names fixed: {fixed}, unresolved: {mismatch}")
    return 0 if not mismatch else 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
