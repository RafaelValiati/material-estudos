"""Rebuild the 60 offline sprite sheets. Requires Pillow, numpy and Noto Color Emoji."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
import json, hashlib, sys

root = Path(__file__).resolve().parents[1]
destination = root / 'public' / 'bichinhos'
destination.mkdir(parents=True, exist_ok=True)
font = ImageFont.truetype(sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf',109)
creatures = json.loads((root/'src/arenaLooks.json').read_text())['creatures']
# Five coats, ten palettes and five silhouettes per animal.
colors = np.array([[234,146,61],[116,184,231],[107,174,119],[198,136,219],[232,126,151],
                   [220,192,101],[141,154,184],[110,199,177],[212,119,94],[176,155,126]])/255
size=64
y,x=np.mgrid[:size,:size]/size
patterns=[0*x, np.cos(35*x+6*np.sin(5*y))>.38,
          (np.cos(29*x+4*np.sin(9*y))+np.sin(32*y))>1.05,
          np.abs(y-.53-.13*np.sin(5*x))<.095,(np.cos(24*(x+y)+2*np.sin(12*x))>.62)]
shapes=[(60,60,0),(60,48,-5),(48,60,5),(56,54,-12),(56,58,12)]
seen=set()
for species,(emoji,_) in enumerate(creatures):
    original=Image.new('RGBA',(150,145))
    ImageDraw.Draw(original).text((0,0),emoji,font=font,embedded_color=True)
    bbox=original.getbbox()
    if not bbox:raise ValueError(emoji)
    original=original.crop(bbox)
    sheet=Image.new('RGBA',(10*size,25*size))
    for form,(width,height,angle) in enumerate(shapes):
        scale=60/max(original.size)
        icon=original.resize((max(1,round(original.width*scale*width/60)),max(1,round(original.height*scale*height/60))),Image.Resampling.LANCZOS)
        icon=icon.rotate(angle,Image.Resampling.BICUBIC,expand=True)
        icon.thumbnail((62,62))
        canvas=Image.new('RGBA',(size,size))
        canvas.paste(icon,((size-icon.width)//2,(size-icon.height)//2))
        raw=np.array(canvas)
        rgb=raw[:,:,:3]/255
        lum=rgb@np.array([.299,.587,.114])
        shadow=np.clip((lum-.12)*7,0,1)
        highlights=np.clip((1-lum)*6,0,1)
        strength=(shadow*highlights*.81)[:,:,None]
        for pattern,mask in enumerate(patterns):
            for color,tint in enumerate(colors):
                shade=(.24+.82*lum)[:,:,None]*tint
                contrast=np.asarray(mask)[:,:,None]*strength
                pixels=np.clip((rgb*(1-strength)+shade*strength)*(1-.44*contrast)+.035*contrast,0,1)
                frame=raw.copy()
                frame[:,:,:3]=np.rint(pixels*255)
                frame[frame[:,:,3]==0]=0
                fingerprint=hashlib.sha256(frame.tobytes()).digest()
                if fingerprint in seen:raise ValueError((emoji,form,pattern,color))
                seen.add(fingerprint)
                sheet.paste(Image.fromarray(frame),(color*size,(form*5+pattern)*size))
    sheet.save(destination/f'{species}.webp',lossless=True,method=0)
assert len(seen)==15000
print(len(seen),'unique transparent sprites')
