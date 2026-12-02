#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""webapp/reunion-analyzer/index.html → miniapps/reunion-analyzer/index.html 동기화.

웹 배포판에서만 필요한 부분(manifest·아이콘·og·canonical·서비스워커)은
index.html 안에서

    <!-- WEBAPP_ONLY_START --> ... <!-- WEBAPP_ONLY_END -->

로 감싸 두었다. 이 스크립트가 그 블록을 걷어내고 미니앱용 <title> 을 넣는다.
미니앱은 파일 하나로 단독 동작해야 하므로 외부 참조가 남아 있으면 실패한다.

사용법:
    python3 scripts/sync_miniapp.py
"""

import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))   # /workspace
SRC = os.path.join(HERE, "..", "index.html")
DST = os.path.join(ROOT, "miniapps", "reunion-analyzer", "index.html")

TITLE = "🌙 매일 밤 이별"


def main():
    with open(SRC, encoding="utf-8") as f:
        html = f.read()

    out = re.sub(r"[ \t]*<!--\s*WEBAPP_ONLY_START\s*-->.*?<!--\s*WEBAPP_ONLY_END\s*-->\n?",
                 "", html, flags=re.S)

    # 미니앱용 제목 + 테마 컬러를 viewport 바로 뒤에 넣는다
    out = out.replace(
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<title>' + TITLE + '</title>',
        1)

    if "WEBAPP_ONLY" in out:
        sys.exit("WEBAPP_ONLY marker leftover")

    # 외부 의존성 확인 (미니앱은 네트워크가 막혀 있다)
    bad = re.findall(r'(?:src|href)="(https?://[^"]+)"', out)
    bad += re.findall(r'<link[^>]+rel="manifest"', out)
    if bad:
        sys.exit("external refs left: %s" % bad)

    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with open(DST, "w", encoding="utf-8") as f:
        f.write(out)
    print("wrote", os.path.relpath(DST, ROOT), len(out), "bytes")


if __name__ == "__main__":
    main()
