"""Build the offline single-file edition. Requires only Python 3."""
from pathlib import Path
import re,sys
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'PixelRift_GoldenRequiem.html'
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>\n'+(root/m[1]).read_text(encoding='utf-8')+'\n</style>',html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/m[1]).read_text(encoding='utf-8').replace('</script','<\\/script')+'\n</script>',html)
out.write_text(html,encoding='utf-8')
print(out, out.stat().st_size, 'bytes')
