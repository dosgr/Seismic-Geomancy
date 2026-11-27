"""Rebuild the original app graphics. Requires Pillow and Noto fonts."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
import json
root=Path(__file__).resolve().parents[1]
out=root/'public_html/assets'
art=root/'tools/art'
fonts=Path('/usr/share/fonts/truetype/noto')
source=Image.open(art/'basalt-original.png').convert('RGB')
ImageOps.fit(source,(1280,780),centering=(.63,.55)).save(out/'basalt.webp',quality=85,method=6)
copper='#edb688'
shapes=[[(50,25)],[(38,42),(62,42)],[(50,59)],[(38,76),(62,76)]]
rings='<circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="40" stroke-dasharray="1 2"/><path d="M50 0v10m0 80v10M0 50h10m80 0h10"/>'
dots=''.join(f'<circle cx="{x}" cy="{y}" r="3.1"/>' for row in shapes for x,y in row)
(out/'mark.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="{copper}" stroke-width=".65">{rings}</g><g fill="{copper}">{dots}</g></svg>')
def sigil(draw,cx,cy,size,color):
    s=size/100
    xy=lambda x,y:(cx+(x-50)*s,cy+(y-50)*s)
    for radius,width in [(45,1.4),(39,.6)]:
        a,b=xy(50-radius,50-radius); c,d=xy(50+radius,50+radius)
        draw.ellipse((a,b,c,d),outline=color,width=max(1,int(width*s)))
    for row in shapes:
        for x,y in row:
            a,b=xy(x-3.3,y-3.3); c,d=xy(x+3.3,y+3.3)
            draw.ellipse((a,b,c,d),fill=color)
favicon=Image.new('RGB',(192,192),'#112020')
sigil(ImageDraw.Draw(favicon),96,96,154,copper)
favicon.resize((180,180),Image.Resampling.LANCZOS).save(out/'apple-touch-icon.png')
favicon.save(out/'favicon.ico',sizes=[(16,16),(32,32),(48,48)])
for lang, lines,tag in [('el',['Σεισμική','Γεωμαντεία'],'Η Γη σχηματίζει τον χρησμό.'),('en',['Seismic','Geomancy'],'The Earth shapes the oracle.')]:
    image=ImageOps.fit(source,(1200,630),centering=(.63,.53))
    shade=Image.new('L',image.size)
    shade.putdata([int(240 - min(x/1000,1)*195) for _ in range(630) for x in range(1200)])
    image=Image.composite(Image.new('RGB',image.size,'#0d1818'),image,shade)
    d=ImageDraw.Draw(image)
    d.rectangle((25,25,1175,605),outline='#89654b',width=1)
    sigil(d,936,315,289,copper)
    serif=ImageFont.truetype(str(fonts/'NotoSerif-Regular.ttf'),74)
    sans=ImageFont.truetype(str(fonts/'NotoSans-Regular.ttf'),26)
    d.text((76,106),'DOS.gr',font=sans,fill=copper)
    for i,line in enumerate(lines):
        d.text((72,185+i*91),line,font=serif,fill='#f3e9d5')
    d.text((77,406),tag,font=sans,fill=copper)
    image.save(out/f'social-{lang}.jpg',quality=87,optimize=True)
src=json.loads((art/'ne_110m_land.geojson').read_text())
paths=[]
for feature in src['features']:
    g=feature['geometry']
    polygons=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    for poly in polygons:
        segments=[]
        for ring in poly:
            coords=' '.join(f'{(x+180)*2:.1f},{(90-y)*2:.1f}' for x,y,*_ in ring)
            segments.append('M'+coords+'Z')
        paths.append(f'<path d="{" ".join(segments)}"/>')
(out/'world.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360"><g fill="#293b38" stroke="#65726a" stroke-width=".55">' + ''.join(paths)+'</g></svg>')
