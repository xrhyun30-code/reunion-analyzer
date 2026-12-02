#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""배포가 끝난 뒤 한 번만 실행: 공유 미리보기(OG·트위터) 태그를 실제 주소의 절대 URL로 바꾼다.

    python3 scripts/set-site-url.py https://내아이디.github.io/reunion-analyzer/

카카오톡·인스타·X 미리보기 크롤러는 상대경로 이미지를 못 읽는 경우가 있어서,
배포 주소를 넣어 og:url / og:image / twitter:image / canonical 을 절대경로로 바꿔 둔다.
(여러 번 실행해도 안전하다.)
"""

import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "index.html")


def main():
    if len(sys.argv) < 2:
        print("사용법: python3 scripts/set-site-url.py https://example.com/reunion-analyzer/")
        return 1
    site = sys.argv[1].strip()
    if not re.match(r"^https?://", site):
        print("주소는 http:// 또는 https:// 로 시작해야 합니다.")
        return 1
    if not site.endswith("/"):
        site += "/"

    with open(INDEX, encoding="utf-8") as f:
        src = f.read()
    before = src

    def sub(pattern, value):
        nonlocal src
        src, n = re.subn(pattern, lambda m: m.group(1) + value + m.group(2), src)
        return n

    changed = 0
    changed += sub(r'(<meta property="og:url" content=")[^"]*(")', site)
    changed += sub(r'(<link rel="canonical" href=")[^"]*(")', site)
    changed += sub(r'(<meta property="og:image" content=")[^"]*(")', site + "icons/og-1200x630.png")
    changed += sub(r'(<meta name="twitter:image" content=")[^"]*(")', site + "icons/og-1200x630.png")

    if src != before:
        with open(INDEX, "w", encoding="utf-8") as f:
            f.write(src)
        print("index.html 갱신 완료 (%d곳) → %s" % (changed, site))
        print("  og:image  = %sicons/og-1200x630.png" % site)
        print("  og:url    = %s" % site)
    else:
        print("바뀐 내용이 없습니다. (이미 같은 주소로 설정돼 있음)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
