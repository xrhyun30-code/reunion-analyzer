#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""재회분석 PWA 아이콘/OG 이미지 생성 스크립트.

사용법:
    python3 scripts/build_icons.py

webapp/reunion-analyzer/icons/ 아래에 다음 파일을 만든다.
    icon-192.png            (192x192, purpose "any")
    icon-512.png            (512x512, purpose "any")
    icon-512-maskable.png   (512x512, purpose "maskable" — 안전영역 안쪽에 그림)
    apple-touch-icon.png    (180x180, iOS 홈 화면)
    favicon-32.png          (32x32)
    og-1200x630.png         (카카오/인스타 공유 미리보기)

외부 라이브러리는 Pillow, numpy 만 쓴다. (서버·CDN 불필요)
"""

import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "icons")

# 브랜드 컬러 (index.html 의 --accent2 / --accent 와 동일)
C_START = (255, 160, 110)   # #FFA06E
C_END = (242, 85, 125)      # #F2557D
C_DEEP = (208, 54, 96)      # 그림자용 짙은 톤
WHITE = (255, 255, 255)

KO_FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"


# --------------------------------------------------------------------------
# 공통 헬퍼
# --------------------------------------------------------------------------
def gradient(size):
    """대각선(좌상 → 우하) 코랄 그라데이션."""
    small = 64
    xs = np.linspace(0.0, 1.0, small)
    ys = np.linspace(0.0, 1.0, small)
    gx, gy = np.meshgrid(xs, ys)
    t = np.clip((gx * 0.55 + gy * 0.45), 0.0, 1.0)
    arr = np.zeros((small, small, 3), dtype=np.float32)
    for i in range(3):
        arr[:, :, i] = C_START[i] + (C_END[i] - C_START[i]) * t
    img = Image.fromarray(arr.astype(np.uint8), mode="RGB")
    return img.resize((size, size), Image.BICUBIC)


def heart_points(cx, cy, width, steps=180):
    """하트 곡선을 폴리곤 좌표로 변환 (중심 cx,cy / 가로폭 width)."""
    raw = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        raw.append((x, y))
    xs = [p[0] for p in raw]
    ys = [p[1] for p in raw]
    span_x = max(xs) - min(xs)
    span_y = max(ys) - min(ys)
    scale = width / span_x
    mx = (max(xs) + min(xs)) / 2.0
    my = (max(ys) + min(ys)) / 2.0
    pts = []
    for x, y in raw:
        # 화면 좌표는 y 가 아래로 증가하므로 부호를 뒤집는다.
        pts.append((cx + (x - mx) * scale, cy - (y - my) * scale))
    return pts


def draw_mark(img, cx, cy, w, bubble_color=WHITE, heart_color=C_END,
              shadow=True, radius_ratio=0.13, tail_ratio=0.13):
    """말풍선 + 하트 마크를 img 위에 그린다.

    cx, cy  : 말풍선 중심
    w       : 말풍선 가로폭
    """
    S = w
    bw = S
    bh = S * 0.76
    x0 = cx - bw / 2
    y0 = cy - bh / 2
    x1 = cx + bw / 2
    y1 = cy + bh / 2
    rad = S * radius_ratio

    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle([x0, y0, x1, y1], radius=rad, fill=bubble_color + (255,))
    # 꼬리 (왼쪽 아래)
    tail_h = S * tail_ratio
    tail = [(x0 + bw * 0.14, y1 - 2),
            (x0 + bw * 0.10, y1 + tail_h),
            (x0 + bw * 0.40, y1 - 2)]
    d.polygon(tail, fill=bubble_color + (255,))

    if shadow:
        sh = layer.split()[3].point(lambda a: int(a * 0.30))
        shadow_layer = Image.new("RGBA", img.size, C_DEEP + (0,))
        shadow_layer.putalpha(sh)
        shadow_layer = shadow_layer.filter(
            __import__("PIL.ImageFilter", fromlist=["GaussianBlur"]).GaussianBlur(S * 0.05))
        img.alpha_composite(shadow_layer, (int(S * 0.015), int(S * 0.035)))

    img.alpha_composite(layer)

    # 말풍선 안 하트
    hw = bw * 0.46
    hcy = cy - bh * 0.02
    pts = heart_points(cx, hcy, hw)
    hl = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(hl).polygon(pts, fill=heart_color + (255,))
    img.alpha_composite(hl)


def make_icon(size, art_ratio=1.0):
    """정사각형 꽉 찬(full-bleed) 앱 아이콘. art_ratio<1 이면 그림을 줄인다(마스커블)."""
    ss = 4  # 슈퍼샘플링 배율
    big = size * ss
    base = gradient(big).convert("RGBA")

    # 위쪽에 은은한 하이라이트
    glow = Image.new("L", (big, big), 0)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-big * 0.35, -big * 0.75, big * 0.85, big * 0.35], fill=52)
    white = Image.new("RGBA", (big, big), (255, 255, 255, 0))
    white.putalpha(glow)
    base.alpha_composite(white)

    draw_mark(base, big * 0.5, big * 0.47, big * 0.50 * art_ratio,
              radius_ratio=0.14 * art_ratio, tail_ratio=0.14 * art_ratio)

    return base.resize((size, size), Image.LANCZOS).convert("RGB")


def make_og(w=1200, h=630):
    """카카오톡·인스타 공유용 1200x630 미리보기 이미지."""
    ss = 2
    W, H = w * ss, h * ss
    # 대각선 그라데이션 배경 (가로형)
    small = 64
    xs = np.linspace(0.0, 1.0, small)
    ys = np.linspace(0.0, 1.0, small)
    gx, gy = np.meshgrid(xs, ys)
    t = np.clip(gx * 0.7 + gy * 0.3, 0.0, 1.0)
    arr = np.zeros((small, small, 3), dtype=np.float32)
    deep = (44, 26, 44)
    for i in range(3):
        arr[:, :, i] = C_END[i] * (1 - t) + deep[i] * t
    bg = Image.fromarray(arr.astype(np.uint8), "RGB").resize((W, H), Image.BICUBIC).convert("RGBA")

    # 오른쪽 아래 큰 하트 워터마크
    wm = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    wd = ImageDraw.Draw(wm)
    wd.polygon(heart_points(W * 0.955, H * 0.95, W * 0.40), fill=(255, 255, 255, 20))
    bg.alpha_composite(wm)

    # 왼쪽 위 마크
    draw_mark(bg, W * 0.13, H * 0.20, W * 0.135, shadow=True)

    font_path = KO_FONT if os.path.exists(KO_FONT) else None
    if font_path:
        f_big = ImageFont.truetype(font_path, int(W * 0.070))
        f_mid = ImageFont.truetype(font_path, int(W * 0.032))
        f_small = ImageFont.truetype(font_path, int(W * 0.026))
    else:  # 폰트가 없으면 기본 폰트로 대체
        f_big = f_mid = f_small = ImageFont.load_default()

    d = ImageDraw.Draw(bg)
    x = W * 0.075
    y = H * 0.36
    d.text((x, y), "재회 확률 & 카톡 온도", font=f_big, fill=WHITE + (255,),
           stroke_width=int(W * 0.0022), stroke_fill=WHITE + (255,))
    d.text((x, y + W * 0.088), "1분 진단 · 답장 추천 · 공백기 타이머", font=f_mid,
           fill=(255, 236, 231, 235))
    d.text((x, y + W * 0.145), "설치 없이 바로 · 무료 웹앱", font=f_small,
           fill=(255, 255, 255, 190))

    # 하단 태그 (반투명 흰 칩 + 글자)
    chip = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(chip).rounded_rectangle(
        [x, H * 0.745, x + W * 0.305, H * 0.845],
        radius=H * 0.05, fill=(255, 255, 255, 44))
    bg.alpha_composite(chip)
    d = ImageDraw.Draw(bg)
    d.text((x + W * 0.028, H * 0.762), "무료 진단 · 홈 화면에 추가",
           font=f_small, fill=(255, 255, 255, 240))

    return bg.resize((w, h), Image.LANCZOS).convert("RGB")


def main():
    os.makedirs(OUT, exist_ok=True)
    jobs = [
        ("icon-192.png", make_icon(192)),
        ("icon-512.png", make_icon(512)),
        ("icon-512-maskable.png", make_icon(512, art_ratio=0.76)),
        ("apple-touch-icon.png", make_icon(180)),
        ("favicon-32.png", make_icon(32)),
        ("og-1200x630.png", make_og()),
    ]
    for name, img in jobs:
        path = os.path.join(OUT, name)
        img.save(path, "PNG", optimize=True)
        print("%-24s %4dx%-4d %6.1f KB" % (name, img.width, img.height,
                                           os.path.getsize(path) / 1024.0))


if __name__ == "__main__":
    main()
