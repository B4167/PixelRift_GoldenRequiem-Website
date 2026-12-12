"""Emit original textureless Effekseer probes. No dependency in the game."""
from pathlib import Path
import math
import subprocess
import argparse

parser = argparse.ArgumentParser()
parser.add_argument("out", type=Path)
parser.add_argument("--tool", type=Path, help="Effekseer 1.80.8 Tool/bin/Effekseer.exe")
args = parser.parse_args()
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=True)

def value(v):
    return "".join(f"<{k}>{v:.5f}</{k}>" for k in ("Center", "Min", "Max"))

def vector(x, y):
    return f"<X>{value(x)}</X><Y>{value(y)}</Y>"

def ray(i, angle, start, speed, size, rgb, length):
    x, y = math.cos(angle), math.sin(angle)
    r, g, b = rgb
    return f"""<Node>
    <CommonValues><Life>{value(24)}</Life></CommonValues>
    <LocationValues><Type>1</Type><PVA>
    <Location>{vector(start*x, start*y)}</Location>
    <Velocity>{vector(speed*x, speed*y)}</Velocity></PVA></LocationValues>
    <RotationValues><Type>1</Type><PVA><Rotation><Z>{value(math.degrees(angle))}</Z></Rotation></PVA></RotationValues>
    <ScalingValues><Type>1</Type><PVA>
    <Scale>{vector(length, size)}</Scale>
    <Velocity>{vector(-length/25, -size/25)}</Velocity></PVA></ScalingValues>
    <DrawingValues><Type>2</Type><Sprite><Billboard>2</Billboard>
    <ColorAll_Fixed><R>{r}</R><G>{g}</G><B>{b}</B></ColorAll_Fixed>
    </Sprite></DrawingValues>
    <Name>Ray {i}</Name><Children/></Node>"""

for key, count, color, radius, velocity in [
    ("hamon", 28, (255,181,38), .35, .14),
    ("void", 36, (189,103,251), 3.8, -.15),
    ("emerald", 11, (36,241,165), .05, .2),
]:
    nodes = []
    for i in range(count):
        theta = math.tau*i/count if key != "emerald" else (i-5)/10
        nodes.append(ray(i,theta,radius,velocity*(1-.09*(i%3)),.06+.04*(i%3),
                         color if i%4 else (255,242,196), .43+.17*(i%4)))
    xml = f"""<?xml version="1.0" encoding="utf-8"?>
<EffekseerProject><Root><Name>Root</Name><Children>{''.join(nodes)}</Children></Root>
<ToolVersion>1.50</ToolVersion><Version>3</Version><StartFrame>0</StartFrame>
<EndFrame>24</EndFrame><IsLoop>True</IsLoop></EffekseerProject>"""
    src = out / (key+".efkproj")
    src.write_text(xml, encoding="utf8")
    if args.tool:
        target = src.with_suffix(".efkefc")
        subprocess.run([args.tool.resolve(), "-cui", "-in", src, "-o", target],
                       cwd=args.tool.resolve().parent, check=True, timeout=15)
        if target.read_bytes()[:4] != b"EFKE":
            raise ValueError(f"{target}: missing EFKE header")
        print(target.name, target.stat().st_size)

