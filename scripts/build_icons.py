#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""매일 밤 이별 — PWA 아이콘 / OG 이미지 생성.

사용법:
    python3 scripts/build_icons.py

webapp/reunion-analyzer/icons/ 아래에 만든다.
    icon-192.png / icon-512.png / icon-512-maskable.png
    apple-touch-icon.png / favicon-32.png
    og-1200x630.png

외부 라이브러리는 Pillow, numpy 만 쓴다.
"""

import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "icons")

NAVY_TOP = (23, 31, 74)      # #171F4A
NAVY_BOT = (6, 8, 20)        # #060814
PURPLE = (86, 72, 168)
GOLD_HI = (255, 231, 184)    # #FFE7B8
GOLD = (242, 201, 122)       # #F2C97A
GOLD_LO = (200, 150, 78)
CREAM = (246, 231, 200)
BLUSH = (240, 169, 160)

KO_FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"


# ---------------------------------------------------------------- helpers
def bg(size, top=NAVY_TOP, bot=NAVY_BOT):
    """세로 그라데이션 + 좌상단 보라빛."""
    w, h = size
    ys = np.linspace(0.0, 1.0, h)[:, None]
    arr = np.zeros((h, w, 3), dtype=np.float32)
    for i in range(3):
        arr[:, :, i] = top[i] + (bot[i] - top[i]) * ys
    img = Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")

    # 보라 글로우
    glow = Image.new("L", size, 0)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-w * 0.35, -h * 0.45, w * 0.75, h * 0.55], fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(int(w * 0.12)))
    layer = Image.new("RGBA", size, PURPLE + (255,))
    img = Image.composite(layer, img, glow.point(lambda v: int(v * 0.55)))
    return img


def stars(img, size, seed=7, n=42, alpha=170):
    """별은 별도 레이어에 그린 뒤 합성한다 (반투명 픽셀이 배경에 남지 않게)."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    rnd = np.random.default_rng(seed)
    w, h = size
    for _ in range(n):
        x = rnd.uniform(0, w)
        y = rnd.uniform(0, h)
        r = rnd.uniform(0.6, 2.2) * (w / 512.0)
        a = int(alpha * rnd.uniform(0.35, 1.0))
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, a))
    return Image.alpha_composite(img, layer)


def sparkle(img, cx, cy, r, color=GOLD_HI, alpha=230):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.polygon(
        [(cx, cy - r), (cx + r * 0.28, cy - r * 0.28), (cx + r, cy),
         (cx + r * 0.28, cy + r * 0.28), (cx, cy + r),
         (cx - r * 0.28, cy + r * 0.28), (cx - r, cy),
         (cx - r * 0.28, cy - r * 0.28)],
        fill=color + (alpha,),
    )
    return Image.alpha_composite(img, layer)


def moon_layer(size, cx, cy, r, cut_dx, cut_dy, cut_r):
    """초승달: 금색 원에서 다른 원을 빼서 만든다. 글로우 포함."""
    w, h = size
    mask = Image.new("L", size, 0)
    md = ImageDraw.Draw(mask)
    md.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    md.ellipse([cx + cut_dx - cut_r, cy + cut_dy - cut_r,
                cx + cut_dx + cut_r, cy + cut_dy + cut_r], fill=0)

    # 금색 세로 그라데이션
    ys = np.linspace(0.0, 1.0, h)[:, None]
    arr = np.zeros((h, w, 3), dtype=np.float32)
    for i in range(3):
        arr[:, :, i] = GOLD_HI[i] + (GOLD_LO[i] - GOLD_HI[i]) * ys
    gold = Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")

    glow = mask.filter(ImageFilter.GaussianBlur(int(r * 0.42)))
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    halo = Image.new("RGBA", size, GOLD + (255,))
    out = Image.composite(halo, out, glow.point(lambda v: int(v * 0.42)))
    out = Image.alpha_composite(out, Image.composite(gold, Image.new("RGBA", size, (0, 0, 0, 0)), mask))
    return out


def cat_layer(size, cx, base_y, scale):
    """달을 바라보는 고양이 (크림색). cx=몸통 중심, base_y=발 바닥."""
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    s = scale

    # 꼬리 (곡선을 따라 두툼하게)
    p0 = (cx + 48 * s, base_y - 26 * s)
    p1 = (cx + 132 * s, base_y - 54 * s)
    p2 = (cx + 96 * s, base_y - 132 * s)
    tr = 10 * s
    for i in range(0, 41):
        t = i / 40.0
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
        r = tr * (1 - 0.42 * t)
        d.ellipse([x - r, y - r, x + r, y + r], fill=CREAM + (255,))
    # 몸통
    d.ellipse([cx - 58 * s, base_y - 120 * s, cx + 58 * s, base_y + 4 * s], fill=CREAM + (255,))
    # 앞발
    d.ellipse([cx - 52 * s, base_y - 20 * s, cx - 12 * s, base_y + 4 * s], fill=(250, 240, 218, 255))
    d.ellipse([cx + 12 * s, base_y - 20 * s, cx + 52 * s, base_y + 4 * s], fill=(250, 240, 218, 255))
    # 머리
    hr = 54 * s
    hy = base_y - 148 * s
    d.ellipse([cx - hr, hy - hr, cx + hr, hy + hr], fill=CREAM + (255,))
    # 귀
    d.polygon([(cx - 46 * s, hy - 34 * s), (cx - 58 * s, hy - 96 * s), (cx - 10 * s, hy - 56 * s)], fill=CREAM + (255,))
    d.polygon([(cx + 46 * s, hy - 34 * s), (cx + 58 * s, hy - 96 * s), (cx + 10 * s, hy - 56 * s)], fill=CREAM + (255,))
    d.polygon([(cx - 42 * s, hy - 44 * s), (cx - 50 * s, hy - 80 * s), (cx - 20 * s, hy - 58 * s)], fill=BLUSH + (220,))
    d.polygon([(cx + 42 * s, hy - 44 * s), (cx + 50 * s, hy - 80 * s), (cx + 20 * s, hy - 58 * s)], fill=BLUSH + (220,))
    # 눈 (감은 눈)
    ew = max(2, int(5 * s))
    d.arc([cx - 32 * s, hy - 10 * s, cx - 10 * s, hy + 8 * s], start=200, end=340, fill=(58, 44, 28, 255), width=ew)
    d.arc([cx + 10 * s, hy - 10 * s, cx + 32 * s, hy + 8 * s], start=200, end=340, fill=(58, 44, 28, 255), width=ew)
    # 코
    d.arc([cx - 7 * s, hy + 8 * s, cx + 7 * s, hy + 20 * s], start=200, end=340, fill=(58, 44, 28, 230), width=max(2, int(3 * s)))
    # 볼
    d.ellipse([cx - 46 * s, hy + 4 * s, cx - 26 * s, hy + 17 * s], fill=(250, 205, 196, 255))
    d.ellipse([cx + 26 * s, hy + 4 * s, cx + 46 * s, hy + 17 * s], fill=(250, 205, 196, 255))
    # 목걸이 달
    d.line([(cx, hy + hr * 0.92), (cx, hy + hr * 1.18)], fill=GOLD_LO + (255,), width=max(2, int(3 * s)))
    mr = 9 * s
    my = hy + hr * 1.35
    d.ellipse([cx - mr, my - mr, cx + mr, my + mr], fill=GOLD + (255,))
    d.ellipse([cx - mr * 0.1, my - mr * 0.95, cx + mr * 1.7, my + mr * 0.95], fill=(0, 0, 0, 0))
    return layer


def icon(size, maskable=False):
    img = bg((size, size))
    img = stars(img, (size, size), n=34 if size < 200 else 46)
    pad = 0.12 if maskable else 0.0
    k = size / 512.0

    # 달
    img = Image.alpha_composite(
        img,
        moon_layer((size, size),
                   cx=size * (0.63), cy=size * (0.31),
                   r=size * 0.235 * (1 - pad * 0.5),
                   cut_dx=size * 0.085, cut_dy=-size * 0.055,
                   cut_r=size * 0.205 * (1 - pad * 0.5)),
    )
    # 고양이
    img = Image.alpha_composite(
        img,
        cat_layer((size, size), cx=size * 0.40, base_y=size * 0.83, scale=k * (0.86 if maskable else 1.0)),
    )
    img = sparkle(img, size * 0.80, size * 0.55, size * 0.045)
    img = sparkle(img, size * 0.22, size * 0.20, size * 0.032)
    img = sparkle(img, size * 0.30, size * 0.44, size * 0.022, alpha=170)

    if maskable:
        base = Image.new("RGB", (size, size), (8, 11, 26))
        base.paste(img, (0, 0), img)
        return base
    return img.convert("RGB")


def og_image():
    W, H = 1200, 630
    img = bg((W, H), top=(26, 34, 82), bot=(5, 7, 17))
    img = stars(img, (W, H), seed=3, n=110, alpha=150)

    img = Image.alpha_composite(
        img,
        moon_layer((W, H), cx=W * 0.79, cy=H * 0.30, r=170, cut_dx=64, cut_dy=-40, cut_r=150),
    )
    img = Image.alpha_composite(img, cat_layer((W, H), cx=W * 0.80, base_y=H * 0.80, scale=1.15))
    img = sparkle(img, W * 0.93, H * 0.16, 16)
    img = sparkle(img, W * 0.66, H * 0.11, 11, alpha=190)
    img = sparkle(img, W * 0.60, H * 0.62, 8, alpha=150)

    def font(sz):
        try:
            return ImageFont.truetype(KO_FONT, sz)
        except Exception:
            return ImageFont.load_default()

    # 글자는 마지막에 별도 레이어로 올린다 (별이 글자 위에 남지 않도록)
    txt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    t = ImageDraw.Draw(txt)
    x = 78
    t.text((x, 108), "LUNA'S NIGHT LETTER", font=font(24), fill=GOLD + (255,))
    t1 = "매일 밤 이별"
    t.text((x, 152), t1, font=font(96), fill=GOLD_HI + (255,), stroke_width=1, stroke_fill=GOLD_HI + (255,))
    t.text((x, 276), "지금 그 사람 진짜 속마음", font=font(52), fill=(243, 241, 233, 255))
    t.text((x, 344), "& 오늘의 재회 타로", font=font(52), fill=(226, 214, 190, 255))
    t.text((x, 442), "연락 Yes/No 카드 · 속마음 타로 3장 · 루나의 답장", font=font(28), fill=(182, 188, 221, 255))
    t.line([(x, 512), (x + 300, 512)], fill=(242, 201, 122, 160), width=3)
    t.text((x, 534), "free · 설치 없이 바로", font=font(24), fill=(126, 134, 174, 255))
    img = Image.alpha_composite(img, txt)
    return img.convert("RGB")


def main():
    os.makedirs(OUT, exist_ok=True)
    big = icon(1024)
    big.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "icon-512.png"))
    big.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, "icon-192.png"))
    big.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, "apple-touch-icon.png"))
    big.resize((32, 32), Image.LANCZOS).save(os.path.join(OUT, "favicon-32.png"))
    icon(1024, maskable=True).resize((512, 512), Image.LANCZOS).save(
        os.path.join(OUT, "icon-512-maskable.png"))
    og_image().save(os.path.join(OUT, "og-1200x630.png"), quality=92)
    print("saved ->", OUT)
    for f in sorted(os.listdir(OUT)):
        p = os.path.join(OUT, f)
        print(" ", f, os.path.getsize(p), "bytes")


if __name__ == "__main__":
    main()
