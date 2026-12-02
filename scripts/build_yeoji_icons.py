#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""여지 (YEOJI) — 아이콘 · OG 이미지 생성 (v4.0)

    python3 scripts/build_yeoji_icons.py

`assets/hero-yeoji.png`(초승달·천체의 고리·밀랍 봉인 편지·안개꽃)만 잘라
웜 아이보리 톤 아이콘과 공유 카드(1200×630)를 만든다. 동물·캐릭터 없음.

생성:
    icons/icon-192.png / icon-512.png / icon-512-maskable.png
    icons/apple-touch-icon.png / favicon-32.png
    icons/og-1200x630.png
"""

import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
OUT = os.path.join(APP, "icons")
SRC = os.path.join(APP, "assets", "hero-yeoji.png")

PAPER = (247, 244, 238)
INK = (28, 25, 23)
SUB = (107, 101, 94)
GOLD = (158, 123, 66)

SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"
SANS = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"


def font(path, size):
    return ImageFont.truetype(path, size)


def square_crop(im):
    """초승달과 편지가 함께 담기는 정사각 크롭."""
    w, h = im.size
    side = min(w, h)
    left = (w - side) // 2
    top = int(h * 0.10)
    if top + side > h:
        top = h - side
    return im.crop((left, top, left + side, top + side))


def rounded(im, radius):
    mask = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], radius=radius, fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def icon(size, maskable=False):
    src = Image.open(SRC).convert("RGB")
    sq = square_crop(src)
    if maskable:
        canvas = Image.new("RGB", (size, size), PAPER)
        inner = int(size * 0.78)
        img = sq.resize((inner, inner), Image.LANCZOS)
        canvas.paste(img, ((size - inner) // 2, (size - inner) // 2))
        return canvas
    return rounded(sq.resize((size, size), Image.LANCZOS), int(size * 0.22)).convert("RGB")


def og_image():
    W, H = 1200, 630
    canvas = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(canvas)

    # 오른쪽: 일러스트 (정사각 크롭)
    src = Image.open(SRC).convert("RGB")
    art = square_crop(src).resize((H, H), Image.LANCZOS)
    canvas.paste(art, (W - H, 0))
    # 경계 헤어라인
    d.line([(W - H, 0), (W - H, H)], fill=(230, 224, 213), width=2)

    x = 84
    d.text((x, 96), "YEOJI", font=font(SANS, 22), fill=GOLD)
    d.text((x + 78, 74), "여지", font=font(SERIF, 92), fill=INK)

    d.line([(x, 216), (x + 56, 216)], fill=GOLD, width=2)
    d.text((x, 246), "매일 밤 이별", font=font(SERIF, 44), fill=INK)
    d.text((x, 314), "관계를 정리하는 작은 시간", font=font(SERIF, 27), fill=SUB)
    d.text((x, 372), "그 사람의 진짜 속마음 · 48문항 심층 리포트",
           font=font(SANS, 21), fill=SUB)

    # 베타 배지
    bx, by, bw, bh = x, 436, 300, 46
    d.rounded_rectangle([bx, by, bx + bw, by + bh], radius=23, fill=(239, 228, 206))
    d.text((bx + 22, by + 12), "정가 2,900원 · 베타 무료", font=font(SANS, 19), fill=GOLD)

    d.text((x, 520), "오늘의 연락 카드 · 속마음 타로 3장 · 못 보낸 말의 답장",
           font=font(SANS, 18), fill=(154, 146, 134))
    return canvas


def main():
    os.makedirs(OUT, exist_ok=True)
    icon(192).save(os.path.join(OUT, "icon-192.png"))
    icon(512).save(os.path.join(OUT, "icon-512.png"))
    icon(512, maskable=True).save(os.path.join(OUT, "icon-512-maskable.png"))
    icon(180).save(os.path.join(OUT, "apple-touch-icon.png"))
    icon(32).save(os.path.join(OUT, "favicon-32.png"))
    og_image().save(os.path.join(OUT, "og-1200x630.png"))
    print("wrote icons/: 192·512·maskable·apple-touch·favicon·og (from hero-yeoji.png)")


if __name__ == "__main__":
    main()
