#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""webapp/reunion-analyzer/index.html → miniapps/reunion-analyzer/index.html 동기화.

웹 배포판에서만 필요한 부분(manifest·아이콘·og·canonical·서비스워커)은
index.html 안에서

    <!-- WEBAPP_ONLY_START --> ... <!-- WEBAPP_ONLY_END -->

로 감싸 두었다. 이 스크립트가 그 블록을 걷어내고 미니앱용 <title> 을 넣는다.

미니앱은 파일 하나로 단독 동작해야 하므로, 럭셔리 오프닝 일러스트는
assets/hero-yeoji-mini.jpg 를 base64 data URI 로 바꿔 HERO_SRC 상수 하나에만
넣는다(두 곳의 <img> 가 같은 값을 쓰므로 파일 안에 한 번만 들어간다).

사용법:
    python3 scripts/sync_miniapp.py
"""

import base64
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))   # /workspace
APP = os.path.dirname(HERE)
SRC = os.path.join(APP, "index.html")
DST = os.path.join(ROOT, "miniapps", "reunion-analyzer", "index.html")
HERO = os.path.join(APP, "assets", "hero-yeoji-mini.jpg")
FONT = os.path.join(APP, "assets", "yeoji-serif.woff2")

TITLE = "여지 · 매일 밤 이별"
OLD_CONST = "var HERO_SRC = 'assets/hero-yeoji.jpg';"


def main():
    with open(SRC, encoding="utf-8") as f:
        html = f.read()

    out = re.sub(r"[ \t]*<!--\s*WEBAPP_ONLY_START\s*-->.*?<!--\s*WEBAPP_ONLY_END\s*-->\n?",
                 "", html, flags=re.S)

    # 미니앱용 제목을 viewport 바로 뒤에 넣는다
    out = out.replace(
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<title>' + TITLE + '</title>',
        1)

    if "WEBAPP_ONLY" in out:
        sys.exit("WEBAPP_ONLY marker leftover")

    # 럭셔리 오프닝 일러스트 → base64 data URI (상수 한 곳)
    if OLD_CONST not in out:
        sys.exit("HERO_SRC 상수를 찾지 못했습니다")
    if not os.path.exists(HERO):
        sys.exit("미니앱용 히어로 이미지가 없습니다: %s" % HERO)
    b64 = base64.b64encode(open(HERO, "rb").read()).decode("ascii")
    out = out.replace(OLD_CONST, "var HERO_SRC = 'data:image/jpeg;base64," + b64 + "';")

    # 여지 세리프 → base64 data URI (미니앱은 파일을 함께 들고 다니지 않는다)
    font_ref = "url(assets/yeoji-serif.woff2)"
    if font_ref not in out:
        sys.exit("@font-face 의 폰트 경로를 찾지 못했습니다")
    if not os.path.exists(FONT):
        sys.exit("세리프 폰트가 없습니다: %s" % FONT)
    fb64 = base64.b64encode(open(FONT, "rb").read()).decode("ascii")
    out = out.replace(font_ref, "url(data:font/woff2;base64," + fb64 + ")")

    # 외부 의존성·상대 자원 확인 (미니앱은 네트워크가 막혀 있다)
    bad = re.findall(r'(?:src|href)="(https?://[^"]+)"', out)
    bad += re.findall(r'<link[^>]+rel="manifest"', out)
    bad += re.findall(r'(?:src|href)="assets/[^"]+"', out)
    if bad:
        sys.exit("external refs left: %s" % bad)

    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with open(DST, "w", encoding="utf-8") as f:
        f.write(out)
    size = len(out.encode("utf-8"))
    print("wrote", os.path.relpath(DST, ROOT), size, "bytes",
          "(hero %d KB · font %d KB)" % (os.path.getsize(HERO) // 1024, os.path.getsize(FONT) // 1024))
    if size > 420_000:
        print("WARN: 미니앱 HTML 이 420KB 를 넘습니다")


if __name__ == "__main__":
    main()
