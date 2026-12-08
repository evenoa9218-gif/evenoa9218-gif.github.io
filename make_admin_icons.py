# -*- coding: utf-8 -*-
"""홈 화면 아이콘 — 「운영실」 전용 한 벌 (admin-*.png).

허브와 운영실을 둘 다 홈 화면에 두면 그림이 똑같아 이름을 읽어야 구분이 됐다.
암기장(분홍)과 같은 수로, 금색 저울은 그대로 두고 **바탕만** 운영실 색(파랑)으로 바꾼다.
화소마다 「금색인 정도」(R-B 가 클수록 금색)를 재서, 그 반대만큼만 새 바탕색을 섞는다.

원본: 이 폴더의 icon-512.png (make_icons.py 가 만든 허브 아이콘)
쓰는 법: python make_admin_icons.py
"""
from PIL import Image
import numpy as np
import os

HERE  = os.path.dirname(os.path.abspath(__file__))
SRC   = os.path.join(HERE, 'icon-512.png')
PAPER = (246, 244, 240)     # 허브 아이콘의 바탕(기준)
BLUE  = (220, 231, 243)     # 운영실 화면 --bg(#eef3f8)를 --ac(#2f5d8a) 쪽으로 조금 짙게.
                            # 홈 화면 60px 에서 허브(크림)·암기장(분홍)과 한눈에 갈리게

def tinted():
    a = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
    warmth = a[:, :, 0] - a[:, :, 2]
    gold = np.clip((warmth - 10) / 40.0, 0, 1)[:, :, None]      # 0=바탕, 1=금색
    shift = (np.array(BLUE, np.float32) - np.array(PAPER, np.float32))
    return Image.fromarray(np.clip(a + shift * (1 - gold), 0, 255).astype(np.uint8))

def make(base, name, size, scale=1.0):
    if scale == 1.0:
        img = base
    else:                                                        # 안드로이드 원형 마스크용 여백
        s = int(base.size[0] * scale)
        img = Image.new('RGB', base.size, BLUE)
        img.paste(base.resize((s, s), Image.LANCZOS), ((base.size[0] - s) // 2,) * 2)
    img.resize((size, size), Image.LANCZOS).save(os.path.join(HERE, name), optimize=True)
    print('  %s  %dx%d' % (name, size, size))

if __name__ == '__main__':
    b = tinted()
    make(b, 'admin-apple-touch-icon.png', 180)
    make(b, 'admin-icon-192.png', 192)
    make(b, 'admin-icon-256.png', 256)          # 파비콘
    make(b, 'admin-icon-512.png', 512)
    make(b, 'admin-icon-maskable-512.png', 512, .80)
