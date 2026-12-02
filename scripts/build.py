#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""index.html 빌드 — _v3 의 조각(head·style·body·app)을 한 파일로 합친다.

    python3 scripts/build.py

배포 파일은 여전히 index.html 하나이며, 앱은 외부 참조 없이 단독 동작한다.
"""

import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "_v3")

TAIL = """<!-- WEBAPP_ONLY_START -->
<script>
  if ('serviceWorker' in navigator && (location.protocol === 'https:')) {
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('sw.js').catch(function(){});
    });
  }
</script>
<!-- WEBAPP_ONLY_END -->
</body>
</html>
"""


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()


def main():
    head = read("head.html").rstrip()          # ...<style>
    css = read("style.css").rstrip()
    body = read("body.html").rstrip()          # <body> ... 닫기 전까지
    js = "\n".join(read(n).rstrip() for n in ("app1.js", "app2.js", "app3.js"))

    out = head + "\n" + css + "\n</style>\n</head>\n" + body + "\n" + js + "\n</script>\n" + TAIL
    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as f:
        f.write(out)
    print("wrote index.html", len(out.encode("utf-8")), "bytes")


if __name__ == "__main__":
    main()
