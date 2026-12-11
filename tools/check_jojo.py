"""Read-only local art and registration checks. Needs Pillow, not a game dependency."""
from PIL import Image
from assets import read_manifest, inside

entries = read_manifest()["entries"]
problems = []
for key, entry in entries.items():
    if not (key.startswith("visual.") and key.endswith(".body") and entry.get("meta", {}).get("combined")):
        continue
    local = entry.get("localFile")
    filename = local if local and inside(local).is_file() else entry.get("file")
    if not filename:
        print(key, "local artwork unavailable")
        continue
    with Image.open(inside(filename)) as image:
        alpha = image.convert("RGBA").getchannel("A")
        bbox = alpha.getbbox()
        print(key, image.size, bbox)
        if not bbox or alpha.getextrema() != (0, 255):
            problems.append(key + " alpha")
        for field, default in (("feetX", 0.5), ("feetY", 1)):
            if not 0 <= entry["meta"].get(field, default) <= 1:
                problems.append(key + " " + field)
for key, entry in entries.items():
    if entry["group"] == "arena":
        with Image.open(inside(entry["file"])) as image:
            if image.width < 1024 or image.height < 400:
                problems.append(key + " panorama size")
            image.verify()
if problems:
    raise SystemExit(", ".join(problems))
