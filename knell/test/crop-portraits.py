import sys, os
from PIL import Image, ImageDraw
# 쓰는 법: python3 crop-portraits.py <원본 그림 폴더> <내보낼 폴더>
# 원본은 받은 그대로의 캡처 12장(파일 이름 앞 8글자로 찾는다).
U=sys.argv[1].rstrip("/")+"/"
# id, file, art bbox (x0,x1,y0,y1), face center (in original px), face half-size
K=[
 ("isolde",   "90aeedba",(60,1018,12,834),(578,238),118),
 ("leonora",  "95adb578",(60,1018,14,837),(590,238),118),
 ("cassian",  "5a29ba99",(60,1018,5,828),(590,212),118),
 ("vivienne", "fd8fec3e",(60,1019,1,824),(548,212),118),
 ("charlotte","d0db64f5",(60,1018,13,814),(545,243),118),
 ("lucia",    "f9e86040",(60,1019,0,959),(512,305),135),
 ("brunhild", "58ecf01c",(60,1018,9,831),(590,232),118),
 ("freya",    "3853d912",(60,1018,7,830),(575,248),118),
 ("seraphina","a5fe43c1",(60,1018,0,821),(575,232),118),
 ("walter",   "4b4197ff",(63,1018,8,831),(530,188),118),
 ("julian",   "585dc3a5",(60,1009,14,836),(560,238),118),
 ("cain",     "985430e4",(60,1018,22,845),(470,288),118),
]
out=sys.argv[1]
os.makedirs(out,exist_ok=True)
sheet=Image.new("RGB",(12*200,200+267+10),(0,0,0))
for i,(name,f,(x0,x1,y0,y1),(fx,fy),hs) in enumerate(K):
    im=Image.open(U+f+"-image.jpg").convert("RGB")
    # trim 3px inside the art to kill border bleed
    x0+=3;x1-=2;y0+=3;y1-=3
    art=im.crop((x0,y0,x1,y1))
    aw,ah=art.size
    # full art
    full=art.resize((800,round(800*ah/aw)),Image.LANCZOS)
    full.save(f"{out}/{name}-full.jpg",quality=84,optimize=True,progressive=True)
    # face square
    fxx,fyy=fx-x0,fy-y0
    fh=int(hs*1.5); l=max(0,min(aw-2*fh,fxx-fh)); t=max(0,min(ah-2*fh,fyy-fh*1.02))
    face=art.crop((int(l),int(t),int(l+2*fh),int(t+2*fh))).resize((256,256),Image.LANCZOS)
    face.save(f"{out}/{name}-face.jpg",quality=86,optimize=True)
    # card 3:4 portrait: height = min(ah, ...) use ~ 0.82 of art height, top anchored near top of hair
    ch=int(min(ah, hs*5.6)); cw=int(ch*3/4)
    cl=max(0,min(aw-cw,fxx-cw/2)); ct=max(0,min(ah-ch,fyy-ch*0.34))
    card=art.crop((int(cl),int(ct),int(cl+cw),int(ct+ch))).resize((480,640),Image.LANCZOS)
    card.save(f"{out}/{name}-card.jpg",quality=84,optimize=True,progressive=True)
    sheet.paste(face.resize((200,200)),(i*200,0))
    sheet.paste(card.resize((200,267)),(i*200,210))
sheet.save(f"{out}/_sheet.jpg",quality=80)
print({n:os.path.getsize(f"{out}/{n}") for n in sorted(os.listdir(out))})
