from PIL import Image, ImageDraw, ImageFilter
import math, os

ROOT = "android/app/src/main/res"
SIZES = {"mdpi":48, "hdpi":72, "xhdpi":96, "xxhdpi":144, "xxxhdpi":192}

def make_icon(size):
    im = Image.new("RGB", (size, size), "#07152e")
    px = im.load()
    for y in range(size):
        t = y / max(1, size-1)
        c1=(5,17,42); c2=(17,67,125)
        col=tuple(int(c1[i]*(1-t)+c2[i]*t) for i in range(3))
        for x in range(size): px[x,y]=col
    d=ImageDraw.Draw(im, "RGBA")
    # Digital sky connections
    pts=[(0.12,.18),(.32,.10),(.55,.16),(.78,.08),(.92,.24),(.18,.35),(.72,.34)]
    links=[(0,1),(1,2),(2,3),(3,4),(0,5),(5,2),(2,6),(6,4)]
    for a,b in links:
        x1,y1=pts[a];x2,y2=pts[b]
        d.line((x1*size,y1*size,x2*size,y2*size),fill=(60,190,255,130),width=max(1,size//80))
    for x,y in pts:
        r=max(1,size//38); d.ellipse((x*size-r,y*size-r,x*size+r,y*size+r),fill=(135,224,255,240))
    # Mountains behind Bamyan cliff
    d.polygon([(0,.67*size),(.18*size,.43*size),(.32*size,.62*size),(.48*size,.39*size),(.67*size,.64*size),(.84*size,.45*size),(size,.65*size),(size,size),(0,size)],fill=(28,58,93,255))
    # Golden sandstone cliff
    d.polygon([(0,.54*size),(.12*size,.47*size),(.22*size,.42*size),(.34*size,.30*size),(.51*size,.27*size),(.67*size,.32*size),(.82*size,.39*size),(size,.46*size),(size,.83*size),(0,.83*size)],fill=(190,116,47,255))
    # carved niches
    for cx,cy,rx,ry in [(.43,.55,.105,.22),(.75,.60,.075,.16)]:
        box=(int((cx-rx)*size),int((cy-ry)*size),int((cx+rx)*size),int((cy+ry)*size))
        d.ellipse(box,fill=(65,42,31,255),outline=(237,177,91,255),width=max(1,size//45))
        d.ellipse((box[0]+size//35,box[1]+size//35,box[2]-size//35,box[3]-size//35),fill=(25,34,47,255))
    # valley strip
    d.polygon([(0,.79*size),(.25*size,.74*size),(.5*size,.82*size),(.78*size,.75*size),(size,.79*size),(size,size),(0,size)],fill=(24,91,61,255))
    # gold digital/wifi mark in lower center
    cx=size*.5; cy=size*.88
    for rad in [size*.12,size*.085,size*.05]:
        d.arc((cx-rad,cy-rad,cx+rad,cy+rad),205,335,fill=(255,218,130,255),width=max(1,size//28))
    rr=max(1,size//32)
    d.ellipse((cx-rr,cy+size*.035-rr,cx+rr,cy+size*.035+rr),fill=(255,220,143,255))
    return im

for density, n in SIZES.items():
    folder=os.path.join(ROOT, "mipmap-"+density)
    os.makedirs(folder, exist_ok=True)
    icon=make_icon(n)
    icon.save(os.path.join(folder,"ic_launcher.png"), optimize=True)
    icon.save(os.path.join(folder,"ic_launcher_round.png"), optimize=True)
    # Adaptive icon foreground uses a safe central crop at double the legacy density.
    fg=make_icon(n*2)
    fg.save(os.path.join(folder,"ic_launcher_foreground.png"), optimize=True)
