from pathlib import Path
import base64,json,zipfile,subprocess,io
from PIL import Image,ImageFont,ImageDraw
root=Path(__file__).resolve().parents[1]; src=Path('/mnt/data'); out=root/'assets'/'golden';out.mkdir(exist_ok=True)
def uri(p,m):return 'data:'+m+';base64,'+base64.b64encode(p.read_bytes()).decode()
files={'naples':'1679821872_papik-pro-p-dzhodzho-peizazh-2.png','rome':'1679821888_papik-pro-p-dzhodzho-peizazh-30.jpg','coast':'1679821890_papik-pro-p-dzhodzho-peizazh-33.jpg','stand':'1679821894_papik-pro-p-dzhodzho-peizazh-35.png','bridge':'Full_owl.webp','parkAnime':'images (2).jpg','venice':'images (3).jpg','oceanLoop':'Анимированный цикл_ сияющий океан у скал.gif','veniceLoop':'Анимированный ДжоДжо_ Венецианская прогулка.gif'}
images={}
for k,n in files.items():
 p=src/n
 if p.suffix=='.gif':
  q=out/(k+'.gif');q.write_bytes(p.read_bytes());m='image/gif'
 else:
  q=out/(k+'.webp');Image.open(p).convert('RGB').save(q,quality=91);m='image/webp'
 images[k]=uri(q,m)
with zipfile.ZipFile(src/'Audex_Font_1_0.zip') as z:
 font=ImageFont.truetype(io.BytesIO(z.read('TrueType (.ttf)/Audex-Italic.ttf')),110)
 im=Image.new('RGBA',(1050,160));d=ImageDraw.Draw(im);d.text((20,0),'GOLDEN REQUIEM',font=font,fill='#f9dc91',stroke_width=2,stroke_fill='#372243');box=im.getbbox();im=im.crop(box);q=out/'logo.png';im.save(q);images['logo']=uri(q,'image/png');(root/'licenses'/'Audex_OFL.txt').write_bytes(z.read('License.txt'))
audio={}; mapping={'cinematic':'dramatic-whoosh','notice':'new-notification-3-','ominous':'scary-transition','riser':'riser-wildfire','tension':'whoosh-dark-tension','levelup':'level-up-07','rare':'new-notification-036','select':'new-notification-040','legend':'new-notification-066','quest':'new-notification-07-','dash':'swoosh-07-','sweep':'swoosh-023'}
for k,pat in mapping.items():
 p=next(x for x in src.glob('*.mp3') if pat in x.name);q=out/(k+'.mp3');subprocess.run(['ffmpeg','-v','error','-y','-i',str(p),'-ar','32000','-ac','1','-b:a','64k',str(q)],check=True);audio[k]={'src':uri(q,'audio/mpeg'),'source':p.name}
q=out/'music.mp3';subprocess.run(['ffmpeg','-v','error','-y','-i',str(src/'Walk Like an Egyptian-The Bangles.m4a'),'-vn','-map','0:a:0','-ar','44100','-ac','2','-b:a','96k',str(q)],check=True)
# The user supplied track is not part of the freely licensed sound packs.
(root/'golden-media.js').write_text('const GOLDEN_MEDIA='+json.dumps({'images':images,'audio':audio,'music':uri(q,'audio/mpeg')},ensure_ascii=False,separators=(',',':'))+';\nObject.assign(RIFT_PACK.audio,GOLDEN_MEDIA.audio);\n',encoding='utf-8')
print('media',len(images),len(audio),q.stat().st_size)
