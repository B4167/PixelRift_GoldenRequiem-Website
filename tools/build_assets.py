from pathlib import Path
import zipfile,json,base64,io,subprocess,wave,struct,math,random
from PIL import Image,ImageDraw,ImageEnhance
# Optional legacy importer. Normal asset replacement needs no generator.
import argparse
parser=argparse.ArgumentParser(description='Import original packs to a separate staging directory (requires Pillow and ffmpeg).')
parser.add_argument('--source',type=Path,required=True)
parser.add_argument('--work',type=Path,required=True,help='Directory of pre-extracted forest/debug input PNGs')
parser.add_argument('--output',type=Path,required=True,help='Separate staging directory, never the project')
parser.add_argument('--force',action='store_true')
args=parser.parse_args();ROOT=args.source.resolve();WORK=args.work.resolve();OUT=args.output.resolve()
PROJECT=Path(__file__).resolve().parents[1]
if not ROOT.is_dir() or not WORK.is_dir():parser.error('Source/work directory not found')
if OUT==PROJECT or OUT in PROJECT.parents or OUT.is_relative_to(PROJECT/'assets'):parser.error('Refusing project/asset output')
if OUT.exists() and any(OUT.iterdir()) and not args.force:parser.error('Output exists; use --force explicitly')
if ROOT.is_relative_to(OUT) or WORK.is_relative_to(OUT):parser.error('Output must not contain input directories')
for d in ['assets/vfx','assets/audio','assets/environment','licenses','tools','tests']:(OUT/d).mkdir(parents=True,exist_ok=True)
clips={
 'punch':'impacts/punch-hit','critical':'impacts/crit-hit','block':'impacts/block-guard','shockwave':'impacts/shockwave-ring','death':'impacts/death-poof',
 'slash':'melee/quickdraw-slash','barrage':'melee/rapier-flurry','erasure':'shadow/void-rift','bomb':'explosions/cluster-bomb','explosion':'explosions/big-explosion',
 'heal':'holy/holy-heal','bloom':'nature/bloom-heal','shield':'holy/shield-bubble','aura':'status/power-up-aura','time':'arcane/time-stop',
 'gravity':'arcane/gravity-well','cleanse':'arcane/dispel','haste':'status/haste','silence':'status/silenced','stun':'status/stun-stars',
 'mark':'telegraphs/lock-on-reticle','vines':'nature/vine-snare','lightning':'lightning/arc-discharge','blink':'arcane/blink-dash',
 'summon':'arcane/portal-summon','life':'nature/sprout-burst','revive':'holy/resurrect','reveal':'ui/card-reveal-flash',
 'gem':'ui/gem-pickup','fusion':'ui/level-up','harvest':'ui/star-burst-pickup','leaves':'ambient/falling-leaves','dust':'ambient/dust-motes'
}
manifest={'version':1,'vfx':{},'audio':{},'environment':{}}
pack={'vfx':{},'audio':{},'environment':{}}
# Use paths, never embed images/audio in source JavaScript.
def embed(raw,mime):return None
with zipfile.ZipFile(ROOT/'pvfx-foundry-thirteen-spritesheets.zip') as z:
 for key,ident in clips.items():
  folder='effects/'+ident+'/lit/grid/'
  meta=json.loads(z.read(folder+'manifest.json'));raw=z.read(folder+'sprite-sheet.png')
  (OUT/'assets/vfx'/f'{key}.png').write_bytes(raw)
  (OUT/'assets/vfx'/f'{key}.manifest.json').write_bytes(z.read(folder+'manifest.json'))
  frames=[]
  for f in meta['frames']:
   r=f['sheet'];d=f['duration'];frames.append([r['x'],r['y'],r['width'],r['height'],d['numerator_ms']/d['denominator']])
  info={'id':ident,'size':meta['source_size'],'pivot':meta['pivot'],'loop':meta['loop_mode']!='none','frames':frames,'duration':sum(f[4] for f in frames)}
  pack['vfx'][key]={**info,'src':embed(raw,'image/png')}
  manifest['vfx'][key]={**info,'file':'assets/vfx/'+key+'.png','sourceArchive':'pvfx-foundry-thirteen-spritesheets.zip','sourcePath':folder}
 for f in ['LICENSE.txt','README.md','THIRD_PARTY_NOTICES.txt','FORMAT.md','IMPORTING.md']:(OUT/'licenses'/('PVFX_'+f)).write_bytes(z.read(f))
audio={
 'punch1':('400 Sounds Pack.zip','Combat and Gore/punch.wav'),
 'punch2':('400 Sounds Pack.zip','Combat and Gore/punch_2.wav'),
 'punch3':('400 Sounds Pack.zip','Combat and Gore/punch_3.wav'),
 'whoosh':('400 Sounds Pack.zip','Combat and Gore/swipe.wav'),
 'slash':('400 Sounds Pack.zip','Weapons/sword_slice.wav'),
 'block':('400 Sounds Pack.zip','Weapons/sword_clash_2.wav'),
 'heavy':('96 Extra SFX.zip','impact_heavy_dull.wav'),
 'stone':('96 Extra SFX.zip','stone_rumble.wav'),
 'page':('96 Extra SFX.zip','page_turn.wav'),
 'chest':('96 Extra SFX.zip','chest_open.wav'),
 'bird':('96 Extra SFX.zip','bird_tweet.wav'),
 'rustle':('96 Extra SFX.zip','leaves_rustle.wav'),
 'wind':('400 Sounds Pack.zip','Environment/ambient_wind.wav'),
 'time':('400 Sounds Pack.zip','Environment/clock_ticking.wav'),
 'erase':('400 Sounds Pack.zip','Other/record_scratch.wav'),
 'explode':('400 Sounds Pack.zip','Retro/explosion_large.wav'),
 'summon':('400 Sounds Pack.zip','Retro/power_up.wav'),
 'dispel':('400 Sounds Pack.zip','Retro/power_down.wav'),
 'heal':('400 Sounds Pack.zip','Musical Effects/music_box_chime_positive.wav'),
 'shield':('400 Sounds Pack.zip','Musical Effects/vibraphone_chime_quick.wav'),
 'win':('400 Sounds Pack.zip','Musical Effects/8_bit_level_complete.wav'),
 'lose':('400 Sounds Pack.zip','Musical Effects/8_bit_defeated.wav'),
 'capture':('400 Sounds Pack.zip','Musical Effects/music_box_positive_long.wav'),
 'fusion':('400 Sounds Pack.zip','Weapons/weapon_upgrade.wav'),
 'click':('400 Sounds Pack.zip','UI/select_2.wav'),
 'confirm':('400 Sounds Pack.zip','UI/synth_confirmation.wav'),
 'error':('400 Sounds Pack.zip','UI/synth_error.wav'),
 'start':('400 Sounds Pack.zip','Musical Effects/8_bit_level_start.wav'),
 'haste':('400 Sounds Pack.zip','Other/whoosh_2.wav'),
 'coin':('400 Sounds Pack.zip','Retro/coin.wav')
}
for key,(archive,src) in audio.items():
 with zipfile.ZipFile(ROOT/archive) as z: raw=z.read(src)
 temp=WORK/(key+'.wav');temp.write_bytes(raw)
 with wave.open(str(temp),'rb') as w:duration=w.getnframes()/w.getframerate()
 # Lossy mono copies keep the self-contained HTML small. Original paths remain recorded.
 file=OUT/'assets/audio'/f'{key}.mp3'
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(temp),'-map_metadata','-1','-ac','1','-ar','24000','-af','loudnorm=I=-23:TP=-3:LRA=7','-c:a','libmp3lame','-b:a','64k',str(file)],check=True)
 pack['audio'][key]={'src':embed(file.read_bytes(),'audio/mpeg'),'duration':duration}
 manifest['audio'][key]={'file':'assets/audio/'+key+'.mp3','sourceArchive':archive,'sourcePath':src,'duration':duration}
# Keep original terms; do not infer a licence for packs that did not contain one.
with zipfile.ZipFile(ROOT/'Legacy Fantasy - Debug Map.zip') as z:
 (OUT/'licenses/Anokolisa_Terms.txt').write_bytes(z.read('Legacy Fantasy - Debug Map/Terms.txt'))
# Pixel-scene composition uses only selected parts of the supplied environment sheets.
tiles=Image.open(WORK/'forest_Tiles.png').convert('RGBA');trees=Image.open(WORK/'forest_Tree-Assets.png').convert('RGBA');rocks=Image.open(WORK/'forest_Props-Rocks.png').convert('RGBA');sky=Image.open(WORK/'forest_Background.png').convert('RGBA');debug=Image.open(WORK/'debug_Tiles.png').convert('RGBA')
W,H=720,360
random.seed(43)
def paste(img,spr,xy,size=None):
 if size:spr=spr.resize(size,Image.Resampling.NEAREST)
 img.alpha_composite(spr,(int(xy[0]),int(xy[1])))
def tree(img,x,y,scale=1,tint=False):
 trunk=tiles.crop((160,0,192,160));canopy=tiles.crop((272,0,400,64))
 if tint:
  # Recolour supplied foliage to Morioh violet, preserving luminance/pixel structure.
  px=canopy.load()
  for yy in range(canopy.height):
   for xx in range(canopy.width):
    r,g,b,a=px[xx,yy]
    if a:px[xx,yy]=(min(255,int(g*.9+25)),min(255,int(g*.48+15)),min(255,int(g*1.03+30)),a)
 tw,th=int(23*scale),int(120*scale);cw,ch=int(150*scale),int(75*scale)
 paste(img,trunk,(x-tw//2,y-th),(tw,th))
 paste(img,canopy,(x-cw//2,y-th-25*scale),(cw,ch))
 paste(img,canopy,(x-cw//2+12*scale,y-th+5*scale),(int(cw*.84),int(ch*.8)))
# Park background: layered trees and original sky. Ground is at the lower quarter.
park=sky.resize((W,H),Image.Resampling.NEAREST);draw=ImageDraw.Draw(park)
draw.rectangle((0,160,W,H),fill='#36594a')
for x,y,s in [(-20,230,.9),(85,218,.7),(175,225,.85),(290,205,.7),(420,218,.75),(555,218,.9),(680,234,1)]:tree(park,x,y,s)
# Darker distant foliage keeps characters readable.
park=ImageEnhance.Color(park).enhance(.7).convert('RGBA')
draw=ImageDraw.Draw(park);draw.polygon([(0,264),(720,240),(720,360),(0,360)],fill='#746f60')
for y in range(270,H,16):
 for x in range(-10,W,30):
  xx=x+random.randrange(-4,5);draw.line((xx,y,xx+19,y),fill='#838272',width=1)
for x in [-35,720]:tree(park,x,300,1.48)
for x in range(-20,W,64):paste(park,tiles.crop((0,0,64,32)),(x,338))
for x in [18,653]:paste(park,rocks.crop((0,64,56,126)),(x,270),(54,60))
park.save(OUT/'assets/environment/park.png',optimize=True)
# City background: supplied sky, pixel architecture, supplied violet foliage.
city=sky.resize((W,H),Image.Resampling.NEAREST);d=ImageDraw.Draw(city)
city.alpha_composite(Image.new('RGBA',(W,H),(211,130,86,88)))
d=ImageDraw.Draw(city)
for i in range(14):
 x=i*58-20;y=90+random.randrange(0,40);d.rectangle((x,y,x+44,225),fill='#7f7285')
d.rectangle((0,205,W,H),fill='#938298')
for x,w,h,col,roof in [(-22,127,148,'#e1c5aa','#70526e'),(110,110,113,'#edd3af','#6b7b82'),(250,110,135,'#d7c6ba','#79566b'),(398,125,133,'#dec7a9','#577481'),(569,140,159,'#e7d2ad','#665579')]:
 bottom=229;top=bottom-h
 d.rectangle((x,top,x+w,bottom),fill=col);d.polygon([(x-7,top),(x+w//2,top-29),(x+w+7,top)],fill=roof)
 d.rectangle((x+3,top,x+8,bottom),fill='#a59391');d.rectangle((x+int(w*.68),bottom-42,x+int(w*.88),bottom),fill='#584856')
 for wy in range(top+15,bottom-25,43):
  for wx in range(x+17,x+w-15,28):
   d.rectangle((wx,wy,wx+16,wy+22),fill='#6493ab');d.line((wx+8,wy,wx+8,wy+22),fill='#abc2c5',width=2);d.line((wx,wy+12,wx+16,wy+12),fill='#b9cac8')
 d.line((x,top+int(h*.6),x+w,top+int(h*.6)),fill='#b99a89',width=4)
d.rectangle((108,170,221,185),fill='#46575e');d.rectangle((111,174,218,180),fill='#a0c9b0')
d.polygon([(0,242),(W,242),(W,H),(0,H)],fill='#71647c');d.rectangle((0,234,W,245),fill='#e5c4ba')
for x in range(-25,W,95):d.rectangle((x,291,x+46,295),fill='#d4bbc3')
for x in [18,380,701]:tree(city,x,242,.85,True)
for x in [100,546]:
 d.line((x,118,x,244),fill='#424052',width=4);d.rectangle((x-10,114,x+10,134),fill='#413b52');d.rectangle((x-7,117,x+7,130),fill='#f7d8a6');d.rectangle((x-8,241,x+8,246),fill='#413b52')
for x in range(-20,W,32):paste(city,tiles.crop((272,0,304,16)),(x,346))
city.save(OUT/'assets/environment/morioh.png',optimize=True)
# Training room: supplied debug tiles (clear separation from the story arenas).
training=Image.new('RGBA',(W,H),'#151c2d');d=ImageDraw.Draw(training)
for x in range(0,W,16):
 for y in range(0,H,16):
  d.line((x,0,x,H),fill='#202d3f');d.line((0,y,W,y),fill='#202d3f')
tile=debug.crop((0,0,16,16));tile=ImageEnhance.Color(tile).enhance(.3)
for x in range(0,W,32):
 for y in range(256,H,32):paste(training,tile,(x,y),(32,32))
d=ImageDraw.Draw(training);d.rectangle((0,251,W,255),fill='#7ad8bf');d.rectangle((0,348,W,352),fill='#d9ad6b')
training.save(OUT/'assets/environment/training.png',optimize=True)
for k in ['park','morioh','training']:
 f=OUT/'assets/environment'/f'{k}.png';pack['environment'][k]=embed(f.read_bytes(),'image/png');manifest['environment'][k]={'file':'assets/environment/'+k+'.png','derivedFrom':['Legacy-Fantasy - High Forest 2.0.zip'] if k!='training' else ['Legacy Fantasy - Debug Map.zip']}
(OUT/'assets/import-manifest.json').write_text(json.dumps(manifest,ensure_ascii=True,indent=2),encoding='utf-8')
print('Staged VFX:',len(clips),'Audio:',len(audio),'at',OUT,'— review rights and register via tools/assets.py add')
# Visual QA strip of representative clips. Display peak visible frame, not empty first frames.
contact=Image.new('RGB',(960,160*((len(clips)+5)//6)),'#171a29');d=ImageDraw.Draw(contact)
for i,k in enumerate(clips):
 m=pack['vfx'][k];sheet=Image.open(OUT/'assets/vfx'/f'{k}.png').convert('RGBA');cands=[]
 for f in m['frames']:
  x,y,w,h,dt=f;im=sheet.crop((x,y,x+w,y+h));cands.append((sum(im.getchannel('A').getdata()),im))
 im=max(cands,key=lambda x:x[0])[1];im.thumbnail((138,130),Image.Resampling.NEAREST);x=i%6*160;y=i//6*160;contact.paste(im,(x+(160-im.width)//2,y+22+(130-im.height)//2),im);d.text((x+8,y+5),k,fill='#dce6f6')
contact.save(WORK/'vfx_contact.png')
