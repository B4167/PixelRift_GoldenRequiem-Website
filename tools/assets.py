"""Small file-asset registry tools. Python standard library only; no game server."""
from pathlib import Path
import argparse, hashlib, json, mimetypes, re, shutil, subprocess, sys

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "assets/manifest.js"

def read_manifest():
    text = MANIFEST.read_text(encoding="utf-8")
    return json.loads(text[text.index("{"):text.rindex("}") + 1])

def write_manifest(value):
    MANIFEST.write_text("// File manifest; no fetch or build is needed for file://. Paths are relative to index.html.\nconst RIFT_ASSETS = " + json.dumps(value, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

def inside(relative):
    path = (ROOT / relative).resolve()
    if not path.is_relative_to(ROOT) or not relative.startswith("assets/"):
        raise ValueError("Asset path must stay inside assets/: " + relative)
    return path

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def local_registry(manifest):
    selected = {ident: entry["localFile"] for ident, entry in manifest["entries"].items()
                if entry.get("localFile") and inside(entry["localFile"]).is_file()}
    local = ROOT / "assets/private"
    local.mkdir(parents=True, exist_ok=True)
    (local / "local.js").write_text("// Local file addresses only; ignored by Git.\nwindow.RIFT_LOCAL_ASSETS = " + json.dumps(selected, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    marker = "  <!-- LOCAL_ASSETS: optional registry is inserted here by tools/assets.py local. -->"
    if html.count(marker) != 1:
        raise ValueError("Local registry insertion marker missing or ambiguous")
    (ROOT / "index.local.html").write_text(html.replace(marker, '  <script src="assets/private/local.js"></script>'), encoding="utf-8")
    for ident, name in (("dio", "DIO"), ("jotaro", "Джотаро"), ("morioh", "Морио")):
        target = "index.local.html#morioh-training" if ident == "morioh" else f"index.local.html#{ident}-demo"
        (ROOT / f"{ident}.demo.html").write_text(
            '<!doctype html><html lang="ru"><meta charset="utf-8">'
            f'<meta http-equiv="refresh" content="0;url={target}">'
            f'<title>Тренировка {name}</title><a href="{target}">Открыть тренировку {name}</a></html>',
            encoding="utf-8",
        )
    print("Local entry: index.local.html; originals:", len(selected), "/", sum(bool(e.get("localFile")) for e in manifest["entries"].values()))

def verify(manifest):
    checked, private, issues = 0, 0, []
    for ident, entry in manifest["entries"].items():
        for field, hashfield in (("file", "sha256"), ("localFile", "localSha256")):
            relative = entry.get(field)
            if not relative:
                continue
            path = inside(relative)
            if field == "localFile" and not path.exists():
                continue  # Optional originals: clean clones are valid.
            if not path.is_file():
                issues.append(ident + ": missing " + relative)
                continue
            if entry.get(hashfield) and sha(path) != entry[hashfield]:
                issues.append(ident + ": hash mismatch " + relative)
            checked += 1
            private += field == "localFile"
    # Private originals must not be tracked in the current tree.
    tracked = subprocess.run(["git", "ls-files", "assets/private"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    if tracked:
        issues.append("Private files are tracked: " + tracked)
    print(json.dumps({"entries": len(manifest["entries"]), "checkedPaths": checked, "localOriginals": private, "issues": issues}, ensure_ascii=False, indent=2))
    return not issues

def restore_private(manifest, ref):
    """Restore only matching originals already in the local baseline history; no network."""
    report = json.loads((ROOT / "docs/ASSET_MIGRATION.json").read_text(encoding="utf-8"))
    sources = {row["id"]: row["original"] for row in report["records"]}
    count = 0
    for ident, entry in manifest["entries"].items():
        if not entry.get("localFile"):
            continue
        path = inside(entry["localFile"])
        if path.exists():
            if sha(path) != entry["localSha256"]:
                raise ValueError("Refusing to overwrite local replacement: " + str(path))
            continue
        raw = subprocess.run(["git", "show", ref + ":" + sources[ident]], cwd=ROOT, capture_output=True, check=True).stdout
        if hashlib.sha256(raw).hexdigest() != entry["localSha256"]:
            raise ValueError("Baseline hash mismatch: " + ident)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)
        count += 1
    print("Restored local-only files:", count)
    local_registry(manifest)

def add(manifest, args):
    if not re.fullmatch(r"[a-z0-9][a-z0-9._-]*", args.id):
        raise ValueError("Use a stable lowercase ID: e.g. character.jotaro")
    src = Path(args.source).resolve()
    if not src.is_file():
        raise ValueError("Source is not a file")
    ext = src.suffix.lower()
    if ext not in {".png", ".webp", ".jpg", ".jpeg", ".gif", ".svg", ".mp3", ".ogg", ".wav", ".woff", ".woff2", ".ttf", ".otf"}:
        raise ValueError("Unsupported asset extension")
    if not args.private and (not args.license or not args.author or not args.origin):
        raise ValueError("Public assets require --license, --author and --origin; otherwise use --private")
    entries = manifest["entries"]
    if args.id in entries and not args.replace:
        raise ValueError("ID already exists; use --replace explicitly")
    previous = entries.get(args.id, {})
    relative = "assets/" + ("private/" if args.private else "") + args.category + "/" + args.id.replace(".", "-") + ext
    dest = inside(relative)
    digest = sha(src)
    # Deduplicate content only within the same rights boundary.
    field, hashfield = ("localFile", "localSha256") if args.private else ("file", "sha256")
    duplicate = next((e[field] for e in entries.values() if e.get(hashfield) == digest and e.get(field)), None)
    if duplicate:
        relative = duplicate
    elif dest != src:
        if dest.exists() and sha(dest) != digest and not args.replace:
            raise ValueError("Destination exists; use --replace explicitly")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
    entry = {**previous, "group": args.group or previous.get("group", "extra"), "key": args.key or previous.get("key", args.id),
             "mime": mimetypes.guess_type(str(src))[0] or "application/octet-stream",
             "source": args.origin or "User supplied", "author": args.author or "Unverified", "license": args.license or "UNVERIFIED — local only"}
    if args.private:
        if previous.get("file"):
            # Keep the provenance of the distributed fallback when adding a local override.
            for key in ("mime", "source", "author", "license"):
                if key in previous:
                    entry[key] = previous[key]
        entry.update(localFile=relative, localSha256=digest,
                     localSource=args.origin or "User supplied",
                     localAuthor=args.author or "Unverified",
                     localLicense=args.license or "UNVERIFIED — local only")
        entry.setdefault("file", "assets/placeholders/silence.wav" if args.category in {"audio", "music"} else "assets/backgrounds/morioh.png")
    else:
        entry.update(file=relative, sha256=digest)
    entries[args.id] = entry
    write_manifest(manifest)
    if args.private:
        local_registry(manifest)
    print(args.id + " -> " + relative + " (" + digest + ")")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("verify", help="Verify paths and SHA-256 without changing files")
    sub.add_parser("local", help="Generate ignored local entry; absent originals use safe defaults")
    restore = sub.add_parser("restore-private", help="Restore private originals from existing local Git history")
    restore.add_argument("--ref", default="backup/v1.3-organized")
    add_parser = sub.add_parser("add", help="Register/copy a file; never transcode or embed Base64")
    add_parser.add_argument("source")
    add_parser.add_argument("--id", required=True)
    add_parser.add_argument("--category", required=True, choices=["characters", "stands", "portraits", "backgrounds", "vfx", "audio", "music", "fonts", "ui"])
    add_parser.add_argument("--group", choices=["vfx", "audio", "environment", "images", "music", "dio", "extra"])
    add_parser.add_argument("--key")
    add_parser.add_argument("--license")
    add_parser.add_argument("--author")
    add_parser.add_argument("--origin")
    add_parser.add_argument("--private", action="store_true")
    add_parser.add_argument("--replace", action="store_true")
    args = parser.parse_args()
    manifest = read_manifest()
    if args.command == "verify":
        return 0 if verify(manifest) else 1
    if args.command == "local":
        local_registry(manifest)
    elif args.command == "restore-private":
        restore_private(manifest, args.ref)
    else:
        add(manifest, args)
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        print("ERROR:", exc, file=sys.stderr)
        sys.exit(1)
