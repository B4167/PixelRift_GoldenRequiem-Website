"""Build one offline HTML. Base64 exists only in ignored dist/ output."""
from pathlib import Path
import argparse, base64, hashlib, json, mimetypes, re, sys
from assets import ROOT, read_manifest, inside

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", default=str(ROOT / "dist/PixelRift_GoldenRequiem.html"))
    parser.add_argument("--with-private", action="store_true", help="Local use only: include available private originals")
    parser.add_argument("--force", action="store_true", help="Explicitly overwrite output")
    args = parser.parse_args()
    out = Path(args.output).resolve()
    if out.exists() and not args.force:
        parser.error("Output exists; choose another path or pass --force")
    if ROOT in out.parents and out.parent != ROOT / "dist":
        parser.error("Inside the project, generated HTML belongs directly in dist/")
    html, summary = build(read_manifest(), with_private=args.with_private)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(json.dumps({"output": str(out), "bytes": out.stat().st_size, **summary}, ensure_ascii=False))


def build(manifest, *, with_private=False, approved=None):
    if approved is not None and with_private:
        raise ValueError("Private files are forbidden in release archives")
    entries = manifest["entries"]
    embedded, by_file, private_count = {}, {}, 0
    paths = {}
    for ident, entry in entries.items():
        file = entry.get("file")
        if with_private and entry.get("localFile") and inside(entry["localFile"]).is_file():
            file = entry["localFile"]
            private_count += 1
        if not file:
            embedded[ident] = None
            continue
        # One data URI per unique file, even when many IDs use the same fallback.
        if file not in by_file:
            raw = inside(file).read_bytes()
            if approved is not None and hashlib.sha256(raw).hexdigest() != approved.get(file):
                raise ValueError("Unreviewed release resource: " + file)
            mime = mimetypes.guess_type(file)[0] or "application/octet-stream"
            by_file[file] = len(paths)
            paths[file] = "data:" + mime + ";base64," + base64.b64encode(raw).decode("ascii")
        embedded[ident] = by_file[file]
    values = list(paths.values())
    mapping = {ident: (None if idx is None else idx) for ident, idx in embedded.items()}
    bootstrap = "const __riftFiles=" + json.dumps(values, separators=(",", ":")) + ";window.RIFT_BUNDLE_ASSETS=Object.fromEntries(Object.entries(" + json.dumps(mapping, separators=(",", ":")) + ").map(([id,index])=>[id,index===null?null:__riftFiles[index]]));"
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    marker = "  <!-- LOCAL_ASSETS: optional registry is inserted here by tools/assets.py local. -->"
    if html.count(marker) != 1:
        raise ValueError("Missing or repeated local registry insertion point")
    html = html.replace(marker, "  <script>" + bootstrap + "</script>")

    def css(match):
        file = (ROOT / match[1]).resolve()
        if not file.is_relative_to(ROOT / "styles"):
            raise ValueError("Unexpected stylesheet path")
        text = file.read_text(encoding="utf-8")
        # Preserve local font/image URLs if CSS gains them later.
        def url(m):
            if approved is not None:
                raise ValueError("CSS URLs require a new release review")
            value = m[1].strip("\"\'")
            if value.startswith(("data:", "#")):
                return m[0]
            resource = (file.parent / value).resolve()
            if not resource.is_relative_to(ROOT / "assets"):
                raise ValueError("CSS resource must be inside assets/: " + value)
            mime = mimetypes.guess_type(str(resource))[0] or "application/octet-stream"
            return "url(\"data:" + mime + ";base64," + base64.b64encode(resource.read_bytes()).decode("ascii") + "\")"
        text = re.sub(r"url\(([^)]+)\)", url, text)
        return "<style>\n" + text + "\n</style>"

    def script(match):
        file = (ROOT / match[1]).resolve()
        if not (file.is_relative_to(ROOT / "src") or file in (ROOT / "assets/manifest.js", ROOT / "assets/loader.js")):
            raise ValueError("Unexpected script path")
        if approved is not None and file == ROOT / "assets/manifest.js":
            return "<script>const RIFT_ASSETS=" + json.dumps(manifest, separators=(",", ":")) + ";</script>"
        text = file.read_text(encoding="utf-8").replace("</script", r"<\/script")
        return "<script>\n" + text + "\n</script>"

    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)
    html = re.sub(r'<script src="([^"]+)"></script>', script, html)
    return html, {"uniqueFiles": len(paths), "privateOriginals": private_count, "localUseOnly": bool(private_count)}


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as exc:
        print("ERROR:", exc, file=sys.stderr)
        sys.exit(1)
