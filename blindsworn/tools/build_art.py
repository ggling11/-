#!/usr/bin/env python3
"""그림 12장 → 게임용 레이어 → js/assets.js

  art/src/<이름>.webp  (원본 그림)
    ├ char  인물만 오려낸 RGBA
    ├ bg    인물 자리를 메우고 흐린 배경
    ├ ink   '눈을 감은 세계'에서 쓰는 선화
    ├ depth 시차용 깊이
    └ slit/thumb  눈 띠, 자리 초상

pip install onnxruntime opencv-python-headless numpy pillow
모델 두 개(isnet-anime, MiDaS small)는 GitHub 릴리스에서 받아 --models 폴더에 둔다.
"""
import argparse, base64, io, json, os, urllib.request
import cv2, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
URLS = {
  'isnet-anime.onnx': 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-anime.onnx',
  'midas-small.onnx': 'https://github.com/isl-org/MiDaS/releases/download/v2_1/model-small.onnx',
}
# 눈: [중심x, 중심y, 반폭, 반높이, 기울기(도), 눈동자x, 눈동자y]  /  mouth  /  neck(고개가 도는 축)
RIG = {
  'joachim': dict(eyes=[[505,167,30,8,15,510,166],[588,212,18,8,35,586,208]], mouth=[540,250], neck=[520,320]),
  'sibyl':   dict(eyes=[[452,188,30,10,12,448,185],[555,235,22,11,35,546,232]], mouth=[500,268], neck=[480,320]),
  'berka':   dict(eyes=[[484,250,16,10,15,486,250],[578,220,26,10,-12,581,218]], mouth=[540,308], neck=[560,350]),
  'cedric':  dict(eyes=[[412,256,28,10,-25,419,252],[509,207,30,9,-20,512,205]], mouth=[485,305], neck=[540,360]),
  'konrad':  dict(eyes=[[402,168,24,9,-32,408,165],[482,135,26,7,-8,487,133]], mouth=[460,210], neck=[500,270]),
  'eleonore':dict(eyes=[[456,226,28,10,0,460,223],[561,210,28,10,-12,560,208]], mouth=[518,283], neck=[520,350]),
  'lisette': dict(eyes=[[446,185,26,9,5,445,184],[552,213,26,9,20,543,210]], mouth=[487,250], neck=[490,330]),
  'laszlo':  dict(eyes=[[328,318,28,10,-20,333,312],[432,250,32,11,-30,436,248]], mouth=[422,370], neck=[540,420]),
  'grete':   dict(eyes=[[450,184,28,9,8,450,184],[548,212,26,11,28,542,210]], mouth=[500,255], neck=[500,330]),
  'nebel':   dict(eyes=[[432,231,18,10,-10,436,228],[541,178,26,10,-28,544,173]], mouth=[518,270], neck=[540,330]),
  'lucia':   dict(eyes=[[463,222,28,10,-28,469,220],[572,185,32,9,-8,570,184]], mouth=[531,266], neck=[540,340]),
  'squire':  dict(eyes=[[418,304,33,21,0,424,300],[564,288,33,21,-12,556,284]], mouth=[505,377], neck=[500,430]),
}
def G(a, s): return cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)

def layers(name, seg, dep):
    im = np.array(Image.open(f'{ROOT}/art/src/{name}.webp').convert('RGB'))[:, :, ::-1].copy()
    h, w = im.shape[:2]; rgb = im[:, :, ::-1].astype(np.float32) / 255
    S = 1024; r = S / max(h, w); nh, nw = int(h*r), int(w*r); ph, pw = (S-nh)//2, (S-nw)//2
    x = np.zeros((S, S, 3), np.float32); x[ph:ph+nh, pw:pw+nw] = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA)
    m = seg.run(None, {seg.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
    m = np.clip(cv2.resize(m[ph:ph+nh, pw:pw+nw], (w, h)), 0, 1)
    body = cv2.erode((G(m, 14) > .42).astype(np.uint8), np.ones((9, 9), np.uint8))
    ramp = np.clip((np.arange(h)/h - .45)/.15, 0, 1)[:, None]
    a = np.maximum(np.clip((m-.12)/.62, 0, 1), G(body, 3)*ramp).astype(np.float32)
    # 가장자리에 묻은 배경색을 인물 안쪽 색으로 바꾼다
    solid = (cv2.erode((a > .93).astype(np.uint8), np.ones((3, 3), np.uint8))).astype(np.float32)
    acc = np.zeros((h, w, 3), np.float32); wt = np.zeros((h, w), np.float32)
    for s, k in ((1.5, 1), (4, .05), (12, .002)):
        b = G(solid, s); acc += np.dstack([G(im[:, :, c]*solid, s) for c in range(3)])*k; wt += b*k
    fill = acc / np.maximum(wt, 1e-5)[..., None]
    t = np.clip(solid + np.clip((a-.8)/.2, 0, 1)*.5, 0, 1)[..., None]
    char = np.where(wt[..., None] > 1e-5, im*t + fill*(1-t), 0)
    char = np.dstack([np.clip(char, 0, 255), a*255]).astype(np.uint8)
    # 배경
    sw = 420; sh = round(h*sw/w); si = cv2.resize(im, (sw, sh), interpolation=cv2.INTER_AREA)
    sm = cv2.dilate((cv2.resize(a, (sw, sh)) > .04).astype(np.uint8), np.ones((9, 9), np.uint8))
    acc = np.zeros((sh, sw, 3), np.float32); wt = np.zeros((sh, sw), np.float32); k = 1.
    for s in (3, 8, 20, 50, 120):
        acc += np.dstack([G(si[:, :, c]*(1-sm), s) for c in range(3)])*k; wt += G(1-sm.astype(np.float32), s)*k; k *= .04
    f = acc/np.maximum(wt, 1e-9)[..., None]; sma = G(sm, 2)[..., None]
    bg = si*(1-sma) + f*sma; bg = np.dstack([G(bg[:, :, c], 1.4) for c in range(3)])
    # 깊이
    q = cv2.resize(rgb, (256, 256), interpolation=cv2.INTER_AREA); q = (q-[.485, .456, .406])/[.229, .224, .225]
    z = dep.run(None, {dep.get_inputs()[0].name: q.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]
    z = cv2.resize(z, (w, h)); v = z[a > .5]; lo, hi = np.percentile(v, 2), np.percentile(v, 98)
    z = np.clip((z-lo)/(hi-lo), 0, 1); z = np.where(a > .4, z, .5)
    # 얼굴이 몸보다 앞으로 나와 있게 살짝 보탠다
    e = RIG[name]['eyes']; fx = (e[0][0]+e[1][0])/2; fy = (e[0][1]+e[1][1])/2 + 40
    yy, xx = np.mgrid[0:h, 0:w]; bump = np.exp(-(((xx-fx)/150)**2 + ((yy-fy)/170)**2))
    z = G(np.clip(z*.6 + bump*.45, 0, 1), 9); z = cv2.resize(z, (120, round(120*h/w)), interpolation=cv2.INTER_AREA)
    # 잉크 선화
    den = cv2.bilateralFilter(cv2.bilateralFilter(im, 7, 28, 5), 7, 22, 5)
    g = np.log(cv2.cvtColor(den, cv2.COLOR_BGR2GRAY).astype(np.float32)/255 + .09)
    d = G(g, 2.6)-G(g, .8); sd = np.sqrt(G((g-G(g, 16))**2, 16)) + .16
    L = np.clip((d/sd-.16)*3, 0, 1)*.95 + np.clip((-d/sd-.24)*2, 0, 1)*.55
    neck = RIG[name]['neck'][1]
    L *= np.clip(1.0 - (np.arange(h)-neck-10)/(h*.30), .22, 1)[:, None]   # 몸 안쪽 선은 목 아래로 갈수록 옅게
    ga = G(a, 1.2); o = np.clip(np.hypot(cv2.Sobel(ga, cv2.CV_32F, 1, 0), cv2.Sobel(ga, cv2.CV_32F, 0, 1))*.55, 0, 1)
    L = np.clip(L*a + o, 0, 1)
    return im, char, bg.astype(np.uint8), (L*255).astype(np.uint8), (z*255).astype(np.uint8)

def enc(arr, q, **k):
    if arr.ndim == 3: arr = arr[:, :, ([2, 1, 0, 3] if arr.shape[2] == 4 else [2, 1, 0])]
    b = io.BytesIO(); Image.fromarray(arr).save(b, 'WEBP', quality=q, method=6, **k); return b.getvalue()

def main():
    import onnxruntime as ort
    ap = argparse.ArgumentParser(); ap.add_argument('--models', default=f'{HERE}/models'); o = ap.parse_args()
    os.makedirs(o.models, exist_ok=True); os.makedirs(f'{ROOT}/art/layers', exist_ok=True)
    for n, u in URLS.items():
        p = f'{o.models}/{n}'
        if not os.path.exists(p): print('받는 중', n); urllib.request.urlretrieve(u, p)
    seg = ort.InferenceSession(f'{o.models}/isnet-anime.onnx'); dep = ort.InferenceSession(f'{o.models}/midas-small.onnx')
    out = {}; total = 0
    for n, rig in RIG.items():
        im, char, bg, ink, dp = layers(n, seg, dep); h, w = im.shape[:2]
        e = rig['eyes']; cx = (e[0][0]+e[1][0])/2; cy = (e[0][1]+e[1][1])/2
        tx, ty, tr = int(cx), int(cy+22), 150
        th = cv2.resize(im[max(0, ty-tr):ty+tr, max(0, tx-tr):tx+tr], (200, 200), interpolation=cv2.INTER_AREA)
        files = dict(char=enc(char, 84), bg=enc(bg, 72), ink=enc(ink, 55), depth=enc(dp, 80), thumb=enc(th, 80))
        for k, b in files.items(): open(f'{ROOT}/art/layers/{n}_{k}.webp', 'wb').write(b); total += len(b)
        out[n] = dict(w=w, h=h, **rig, **{k: 'data:image/webp;base64,'+base64.b64encode(b).decode() for k, b in files.items()})
        print(n, w, h, {k: len(b)//1024 for k, b in files.items()})
    with open(f'{ROOT}/js/assets.js', 'w') as f:
        f.write('// tools/build_art.py 가 만든 파일. 직접 고치지 말 것.\nwindow.ART = {\n')
        f.write(',\n'.join(f'{json.dumps(k)}: {json.dumps(v)}' for k, v in out.items())); f.write('\n};\n')
    print('합계', total//1024, 'KB')
if __name__ == '__main__': main()
